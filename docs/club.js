'use strict';
// Game Day is a separate player view. Never reuse a commissioner or sample snapshot.
window.cupDayLive=(()=>{
 let snap=null,view='home',rival,chart,sequence=0,timer,slide=0;
 const allowed=()=>!!(API&&key&&sealed?.receipt&&!excluded&&connected);
 const today=g=>dateText(kickoff(g),{month:'short',day:'numeric'})+' · '+timeText(g.time)+' ET';
 const title=g=>g.round==='First round'?'CFP · '+g.city.split(',')[0]:g.title;
 const pct=(x,n)=>esc(cupOdds.pct(x,n));
 const chance=(a,n)=>a&&n?pct(a[0]+a[1],n):'—';
 const label=e=>e.mine?'You':esc(poolLeague.name(e))+(e.name&&snap.rows.some(t=>e.num!==t.num&&t.name===e.name)?' #'+e.num:'');
 const btn=(cmd,text,cls='outline')=>`<button type="button" class="${cls}" data-club="${cmd}">${text}</button>`;
 const note=t=>`<p class="gd-note">${t}</p>`;
 function record(e,w){
  const seq=games.slice(1).filter(g=>e.picks[g.id]&&w[g.id]&&w[g.id]!=='VOID').map(g=>e.picks[g.id]===w[g.id]);
  const won=seq.filter(Boolean).length,last=seq.at(-1);
  let streak=0;
  for(let i=seq.length-1;i>=0&&seq[i]===last;i--)streak++;
  return {record:won+'–'+(seq.length-won),streak:streak?(last?'W':'L')+streak:'—',last};
 }
 function leave(){
  if(!snap&&!timer)return;
  window.cupPress?.stop();sequence++;snap=null;view='home';rival=chart=undefined;if(timer)stopTV();
 }
 function stopTV(){
  clearInterval(timer);timer=null;
  if($('#gd-screen')?.dataset.full==='yes'&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  $('#gd-screen')?.remove();
 }
 async function fetchDay(token,change){
  const payload={key:token,season:SEASON,action:change?'early':'day',...change};
  const res=await fetch(API+'_day',{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY},
   body:JSON.stringify({payload}),signal:AbortSignal.timeout(18000)});
  const data=await res.json();
  // During rollout an older pool can still show the verified player's record.
  if(!change&&res.status===404&&data.code==='PGRST202'){
   const p=await api('public',{key:token});
   if(!p.mine)throw Error('Reopen your active submitted card.');
   const locked=p.closed||p.time>=Date.parse(p.cutoff);
   const l=locked?await api('league',{key:token}):{field:p.mine.field,winners:p.winners,total:p.total,
    rows:[{mine:true,num:1,picks:sealed.picks,tie:sealed.tie}]};
   for(const e of l.rows){e.wins=l.forecast?.counts?.[e.num];if(e.mine)e.place=p.mine.rank}
   return {...l,locked,legacy:true,n:l.forecast?.n,details:p.details};
  }
  if(!res.ok||data.error||!data.rows?.some(e=>e.mine))throw Error(data.error||'Game Day is unavailable.');
  return data;
 }
 async function load(background=false,change){
  if(!allowed()||background&&(section!=='day'||busy||document.hidden||modal.open))return;
  const seq=++sequence,token=key,prior=section;
  try{
   const data=await fetchDay(token,change);
   if(token!==key||seq!==sequence||section!==prior||!allowed())return;
   if(background&&JSON.stringify(data)===JSON.stringify(snap))return;
   if(snap&&JSON.stringify(data.rows.map(e=>[e.num,e.name,e.picks]))!==JSON.stringify(snap.rows.map(e=>[e.num,e.name,e.picks])))rival=chart=undefined;
   const priorSnapshot=snap;
   snap=data;
   if(prior!=='day')go('day');
   else{
    paint();
    if(timer)showSlide();
    else if(!background)toast(change?'Sharing updated':'Game Day refreshed');
    if(!timer)window.cupPress?.celebrate(priorSnapshot,data,rows());
   }
  }catch(err){
   if(token!==key||seq!==sequence||section!==prior)return;
   if(section==='day')go('picks');
   if(background)toast('Reopen Game Day to refresh access.');else throw err;
  }
 }
 const rows=()=>poolLeague.rank(snap.rows,snap.winners,snap.total).map(e=>({...e,...record(e,snap.winners)}));
 const place=e=>e.place??(snap.field===snap.rows.length?e.rank:null);
 function movement(e){
  const delta=e.previous&&e.place?e.previous-e.place:0;
  return delta?`<span class="gd-shift ${delta>0?'up':'down'}">${delta>0?'▲':'▼'} ${Math.abs(delta)}</span>`:'';
 }
 function selector(list,num,id,name){
  return `<label class="gd-select">${name}<select id="${id}">${list.map(e=>`<option value="${e.num}" ${e.num===num?'selected':''}>${label(e)}</option>`).join('')}</select></label>`;
 }
 function trend(list,me){
  const e=list.find(r=>r.num===chart)||me,series=e.trend||[];
  const values=series.map(([,n,w])=>100*(w[0]+w[1])/n);
  const scale=Math.max(5,Math.ceil(Math.max(...values)/5)*5);
  const xy=values.map((v,i)=>[values.length===1?300:10+580*i/(values.length-1),128-v*118/scale]);
  const stamp=t=>esc(dateText(t,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))+' ET';
  return `<div class="gd-card"><div class="between"><h2>Cup chances</h2>${selector(list,e.num,'gd-chart','Track')}</div>
  ${series.length?`<div class="gd-plot"><small>${scale}%</small><svg viewBox="0 0 600 140" role="img" aria-label="Chance of first over the last ${series.length} forecasts">
  <defs><linearGradient id="fadeDay" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".28"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
  <path d="M10 10H590 M10 69H590 M10 128H590" stroke="currentColor" stroke-opacity=".18" stroke-dasharray="5 6"/>
  <polygon points="${xy[0][0]},128 ${xy.join(' ')} ${xy.at(-1)[0]},128" fill="url(#fadeDay)"/>
  <polyline points="${xy.join(' ')}" stroke="currentColor" stroke-width="4" fill="none" stroke-linejoin="round"/>
  ${xy.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i===xy.length-1?6:3}" fill="currentColor"><title>${stamp(series[i][0])} · ${chance(series[i][2],series[i][1])}</title></circle>`).join('')}</svg></div>
  <div class="between"><b>${series.length===1?'First forecast':chance(series[0][2],series[0][1])+' → '+chance(series.at(-1)[2],series.at(-1)[1])}</b><span>${stamp(series.at(-1)[0])}</span></div>
  <details><summary>Forecast history (${series.length})</summary>${[...series].reverse().map(([t,n,w])=>`<div class="between"><span>${stamp(t)}</span><b>${chance(w,n)}</b></div>`).join('')}</details>`:note('Waiting for the first forecast.')}
  ${note('Up to 100 updates, including field changes. First includes ties. A simulated 0% does not prove elimination.')}</div>`;
 }
 // A practical noise floor, including rare outcomes and small samples.
 function edge(pair){
  const rates=pair.map(([n,h])=>h/n);
  const noise=Math.sqrt(pair.reduce((v,[n,h])=>v+(h+1)*(n-h+1)/((n+2)**2*(n+3)),0));
  return Math.abs(rates[0]-rates[1])>Math.max(.001,2*noise)?Number(rates[1]>rates[0]):-1;
 }
 function rooting(){
  const matchups=Object.entries(snap.guide||{});
  const cards=matchups.map(([id,pair])=>{
   const g=games[id-1],teams=sides(g,snap.winners);
   const best=edge(pair);
   return `<div class="gd-match"><small>${esc(title(g))} · ${today(g)}</small><b class="gd-edge">${best<0?'No clear edge':'Root for '+esc(teams[best])}</b><div class="gd-pair">${pair.map(([n,h],i)=>`<div class="${best===i?'fav':''}">${esc(teams[i])}<b>${pct(h,n)}</b></div>`).join('')}</div></div>`;
  });
  const more=cards.length>2?'<details><summary>Show '+(cards.length-2)+' more games</summary>'+cards.slice(2).join('')+'</details>':'';
  return '<div class="gd-card"><h2>Who to root for</h2>'+(cards.length?note('Your Cup chances if each team wins. Close calls show no clear edge.')+cards.slice(0,2).join('')+more:note(snap.winners[48]?'Championship settled.':'Waiting for the next confirmed matchups and forecast.'))+'</div>';
 }
 function board(list){
  return `<div class="gd-table"><div><span>Rank</span><span>Player</span><span>Run</span><span>Pts</span><span>First</span></div>${list.map(e=>`<div class="${e.mine?'gd-you':''}"><b>${place(e)??'—'} ${movement(e)}</b><strong>${label(e)}</strong><span class="${e.last?'up':'down'}">${e.streak}</span><b>${e.points}</b><b>${chance(e.wins,snap.n)}</b></div>`).join('')}</div>`;
 }
 function compare(list,me){
  const others=list.filter(e=>!e.mine);
  const e=others.find(x=>x.num===rival)||others[0];
  if(!e)return note('No rivals are sharing yet. Check again when more players share or the pool closes.');
  const diffs=games.slice(1).filter(g=>e.picks[g.id]!==me.picks[g.id]);
  return `<div class="between"><h2>Head to head</h2>${selector(others,e.num,'gd-rival','Rival')}</div>
  <div class="gd-pair"><div>You<b>${me.points} pts</b></div><div>${label(e)}<b>${e.points} pts</b></div></div>
  ${note(diffs.length+' differences · '+diffs.filter(g=>!snap.winners[g.id]).length+' unsettled · Title totals '+me.tie+' vs '+e.tie)}
  ${window.cupPress?.duel?.(snap,me,e)||''}
  ${[false,true].map(done=>diffs.filter(g=>!!snap.winners[g.id]===done).map(g=>`<div class="gd-match"><small>${esc(title(g))} · ${esc(snap.winners[g.id]||today(g))}</small><div class="gd-pair">${[me,e].map(x=>`<div class="${x.picks[g.id]&&x.picks[g.id]===snap.winners[g.id]?'fav':''}">${esc(x.picks[g.id]||'No pick')}</div>`).join('')}</div></div>`).join('')).join('')}`;
 }
 function distribution(list,me){
  return `<h2>Pick distribution</h2>${note('Shares of visible picks only. Missed games are excluded. Your choice has a check mark.') }${games.slice(1).map(g=>{
   const votes=list.map(e=>e.picks[g.id]).filter(Boolean),teams=[...new Set([...sides(g,snap.winners).filter(Boolean),...votes])];
   if(!votes.length)return '';
   return `<div class="gd-match"><small>${esc(title(g))} · ${votes.length} picks · ${esc(snap.winners[g.id]||today(g))}</small>${teams.map(t=>{
    const hits=votes.filter(v=>v===t).length;
    return `<div class="gd-bar"><span>${esc(t)}${me.picks[g.id]===t?' ✓':''}</span><meter min="0" max="${votes.length}" value="${hits}"></meter><b>${pct(hits,votes.length)}</b></div>`;
   }).join('')}</div>`;
  }).join('')}`;
 }
 function sharing(){
  if(snap.legacy)return note('The commissioner needs to install the Game Day update in Supabase to enable forecasts, trends and early sharing.');
  if(snap.locked)return '';
  if(snap.mode==='private')return note('Your picks are private. To share early, change League pick sharing in My profile, then return here.');
  return `<div class="gd-consent">${note('Other submitted players '+(snap.early?'can now see':'will see')+' your picks, title total and forecast '+(snap.mode==='name'?'with your name':'under a number')+(snap.early?'. Turning off early sharing cannot recall copies.':' at lockout. You can share sooner below.'))}${btn('share',snap.early?'Stop early sharing':'Share my picks early')}</div>`;
 }
 function navigation(extra){
  const mainViews={home:'Overview',table:'Rankings',rivals:'Rivalries'};
  const tools={votes:['Pick splits','How the pool voted'],survival:['Survival','Your path to first'],analytics:['Matchups','Compare picks with the model'],herald:['Herald','Recaps and your roast'],cabinet:['Trophies','Badges and scorecard'],drama:['Drama','Cup Wrapped and Chaos'],replay:['Replay','Watch the standings change']};
  const groups=[['Explore the numbers',['votes','survival','analytics']],['Around the Cup',['herald','cabinet','drama','replay']]];
  const menu=groups.map(([heading,ids])=>{
   const links=ids.filter(id=>id==='votes'||Object.hasOwn(extra,id)).map(id=>{
    const [label,description]=tools[id];
    return `<button type="button" data-club="${id}" aria-pressed="${view===id}"><b>${label}</b><span>${description}</span></button>`;
   }).join('');
   return links?'<div><h3>'+heading+'</h3>'+links+'</div>':'';
  }).join('');
  return `<div class="gd-nav" role="group" aria-label="Game Day views">
   <div class="gd-tabs">${Object.entries(mainViews).map(([id,t])=>`<button data-club="${id}" aria-pressed="${view===id}">${t}</button>`).join('')}
   <button id="gd-more" data-club="more" aria-expanded="false" aria-controls="gd-library" class="${tools[view]?'selected':''}">More <span aria-hidden="true">⌄</span></button></div>
   <div class="gd-library" id="gd-library" hidden>${menu}</div>
   ${tools[view]?'<div class="gd-current">'+tools[view][0]+' · '+tools[view][1]+'</div>':''}
  </div>`;
 }
 function disclosure(){
  const visibility=snap.legacy?'Limited view':snap.mode==='private'?'Picks private':snap.early?'Sharing early':'Sharing at lockout';
  const counts=snap.rows.length+' of '+snap.field+' cards visible';
  return `<div class="gd-info">${snap.locked&&!snap.legacy?'<span>'+counts+'</span>':'<details id="gd-privacy"><summary>'+visibility+'</summary>'+sharing()+'</details>'}
  <details id="gd-method"><summary>${snap.n===1?'Final results':snap.n?'Forecast details':snap.legacy?'About this view':'Updating odds'}</summary>
  ${note(counts+'. '+(snap.n===50000?'50,000 simulations include every entry. Ties count as first. ':snap.n===1?'Final standings include any applicable tiebreaker. ':snap.legacy?'':'Waiting for the latest forecast. ')+'Checks for updates every minute. Records exclude automatic bonuses, missed picks and void games.')}</details></div>`;
 }
 function paint(){
  if(!allowed()||!snap)return go('picks');
  const list=rows(),me=list.find(e=>e.mine);
  const result=snap.n===1&&me.wins?(me.wins[0]?'Winner':me.wins[1]?'Shared first':'Outside first'):null;
  const stats=[['Rank',place(me)?'#'+place(me):'—'],['Points',me.points],['Record',me.record],['Streak',me.streak],['Points left',me.ceiling-me.points]];
  window.cupPress?.stop();
  const extra=window.cupPress?{herald:'Herald',cabinet:'Trophies',survival:'Survival',analytics:'Matchups',replay:'Replay',...(window.cupPress.clinches?{drama:'Drama'}:{})}:{};
  const expanded=$('#gd-more')?.getAttribute?.('aria-expanded')==='true';
  const openInfo=['gd-privacy','gd-method'].filter(id=>$('#'+id)?.open);
  main.innerHTML=`<section class="section gd"><div class="between"><h1>Game Day</h1><div class="flex">${btn('refresh','Refresh','txtlink')}${btn('tv','TV mode')}</div></div>
  <div class="gd-hero"><div><small>JAMES HEEMBROCK CUP · ${snap.field} ENTRIES</small><strong>${result||chance(me.wins,snap.n)}</strong>${result?'Final result':'Your chance of first'}</div>
  <div class="gd-stats">${stats.map(([k,v])=>`<div><b>${v}</b>${k}</div>`).join('')}</div></div>
  ${disclosure()}
  ${navigation(extra)}
  <div id="gd-view" tabindex="-1" aria-label="Game Day content" role="region">
  ${Object.hasOwn(extra,view)?window.cupPress.paint(view,snap,list):view==='home'?`<div class="gd-grid">${rooting()}${trend(list,me)}</div>`:`<div class="gd-card">${view==='rivals'?compare(list,me):view==='votes'?distribution(list,me):'<h2>Rankings</h2>'+board(list)+note('Arrows compare full-field places with the previous recorded result. Only visible cards appear here.')}</div>`}
  </div>${btn('backNav','↑ Back to Game Day menu','gd-return')}</section>`;
  if(expanded)menuOpen(true);
  for(const id of openInfo){const el=$('#'+id);if(el)el.open=true}
 }
 function menuOpen(open){
  const trigger=$('#gd-more'),panel=$('#gd-library');
  if(!trigger||!panel)return;
  panel.hidden=!open;trigger.setAttribute?.('aria-expanded',String(open));
 }
 document.addEventListener('keydown',e=>{
  if(section==='day'&&e.key==='Escape'&&$('#gd-library')?.hidden===false){
   menuOpen(false);$('#gd-more')?.focus();
  }
 });
 function showSlide(){
  const box=$('#gd-screen');if(!box||!snap)return;
  const list=rows(),slides=[];
  for(let i=0;i<list.length;i+=6)slides.push('<h2>Cup standings</h2>'+board(list.slice(i,i+6)));
  const finals=games.filter(g=>snap.winners[g.id]).slice(-5).reverse();
  if(finals.length)slides.push('<h2>Recent finals</h2>'+finals.map(g=>{
   const d=snap.details?.[g.id],w=snap.winners[g.id];
   return `<div class="gd-tvline"><span>${esc(title(g))}</span><b>${d?.winner===w?esc(d.a)+' '+esc(d.x)+' – '+esc(d.y)+' '+esc(d.b):esc(w)}</b></div>`;
  }).join(''));
  slide%=slides.length;
  box.querySelector('article').innerHTML=slides[slide]+note('Visible entries only · '+(slide+1)+' / '+slides.length);
 }
 function startTV(){
  const box=document.createElement('dialog');box.id='gd-screen';
  box.innerHTML=`<div class="between"><strong>HEEMBROCK CUP</strong>${btn('next','Next')}${btn('exit','Exit TV')}</div><article></article>`;
  document.body.append(box);
  if(!document.fullscreenElement&&document.fullscreenEnabled){
   box.dataset.full='yes';
   document.documentElement.requestFullscreen().catch(()=>{});
  }
  box.oncancel=()=>stopTV();box.showModal();slide=0;showSlide();
  timer=setInterval(()=>{slide++;showSlide()},11000);
 }
 function action(cmd){
  if(cmd==='open')return load();
  if(!allowed()||section!=='day'||!snap)return;
  if(['card','play','scrub','shuffle'].includes(cmd))return window.cupPress.action(cmd,snap,rows());
  if(cmd==='exit')return stopTV();
  if(cmd==='next'){slide++;return showSlide()}
  if(cmd==='tv')return startTV();
  if(cmd==='refresh')return load();
  if(cmd==='share')return load(false,{mode:snap.mode,enabled:!snap.early});
  if(cmd==='backNav'){
   $('.gd-nav').scrollIntoView({block:'start'});
   ($('.gd-tabs [aria-pressed="true"]')||$('#gd-more')).focus({preventScroll:true});
   return;
  }
  if(cmd==='more'){menuOpen($('#gd-library')?.hidden);return}
  menuOpen(false);
  view=cmd;paint();
  const target=$('.gd-tabs [aria-pressed="true"]')||$('#gd-more');
  target?.focus({preventScroll:true});
  const nav=$('.gd-nav');
  if(nav&&nav.getBoundingClientRect().top<0)nav.scrollIntoView({block:'start'});
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='pr-progress'&&section==='day'&&view==='replay')action('scrub');
 });
 document.addEventListener('change',e=>{
  if(section!=='day'||!snap)return;
  if(e.target.id==='gd-rival')rival=+e.target.value;
  else if(e.target.id==='gd-chart')chart=+e.target.value;
  else return;
  paint();$('#'+e.target.id)?.focus({preventScroll:true});
 });
 const update=()=>{if(section==='day')load(true)};
 setInterval(update,60000);
 document.addEventListener('visibilitychange',update);
 return {action,leave,allowed,paint,record,edge};
})();
