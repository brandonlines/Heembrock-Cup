'use strict';
// Derive stories only from the submitted player's authorized snapshot.
window.cupPress=(()=>{
 const bowls=games.slice(1),cfp=bowls.filter(g=>g.round);
 const played=(g,w)=>w[g.id]&&w[g.id]!=='VOID';
 const won=(e,g,w)=>!!e.picks[g.id]&&e.picks[g.id]===w[g.id];
 const game=g=>esc(g.round==='First round'?'CFP · '+g.city.split(',')[0]:g.title);
 const name=e=>e.mine?'You':esc(e.name||'Entry '+e.num)+(e.name?' · #'+e.num:'');
 const rate=([,n,[a,b]])=>100*(a+b)/n;
 const shift=e=>e.trend?.length>1?rate(e.trend.at(-1))-rate(e.trend.at(-2)):0;
 const pct=(v,n)=>esc(cupOdds.pct(v,n));
 const note=t=>'<p class="gd-note">'+t+'</p>';
 const box=(t,b)=>'<section class="gd-card"><h2>'+t+'</h2>'+b+'</section>';
 const line=(l,r)=>'<div class="pr-line"><span>'+l+'</span><b>'+r+'</b></div>';
 const detail=(t,b)=>'<details><summary>'+t+'</summary>'+b+'</details>';
 const button=(k,t)=>'<button class="outline" data-club="'+k+'">'+t+'</button>';
 const grid=(a,b)=>'<div class="gd-grid"><div>'+a+'</div><div>'+b+'</div></div>';
 const banner=(a,b,c)=>'<div class="pr-ticket"><small>'+a+'</small><h2>'+b+'</h2><p>'+c+'</p></div>';
 let robot,timer;
 // Maximize expected correct calls over the legal pregame brackets.
 function hal(){
  if(robot)return robot;
  const {paths}=cupOdds.branches({}),mass={};let prev=0,high=-1,picks;
  for(const path of paths){
   for(const [id,team] of Object.entries(path.scores)){
    const k=id+'/'+team;mass[k]=(mass[k]||0)+path.mass-prev;
   }
   prev=path.mass;
  }
  for(const {scores} of paths){
   const expected=Object.entries(scores).reduce((v,[i,t])=>v+mass[i+'/'+t],0);
   if(expected>high){picks={...scores};high=expected}
  }
  cupModel.fixed.forEach((id,j)=>picks[id]=games[id-1].sides[Number(cupModel.p[j]<500000)]);
  return robot={num:0,name:'HAL Heembrock 9000',picks,tie:0};
 }
 function decode(bits,w){
  const chosen={...w};if(!bits)return chosen;
  cupModel.fixed.forEach((i,j)=>{if(!chosen[i])chosen[i]=games[i-1].sides[bits[j]==='1'?0:1]});
  for(const g of cfp)if(!chosen[g.id]){
   const offset=72+(g.id<=10?0:g.id<=41?12:g.id<=47?24:36);
   chosen[g.id]=sides(g,chosen).find(t=>bits[offset+cupModel.teams.indexOf(t)]==='1');
  }
  return chosen;
 }
 function culture(list,w){
  const votes=bowls.map(g=>{
   const players=list.filter(e=>e.picks[g.id]),counts=new Map();
   for(const e of players){const t=e.picks[g.id];counts.set(t,(counts.get(t)||0)+1)}
   return {g,n:players.length,counts,top:Math.max(0,...counts.values()),hits:counts.get(w[g.id])||0};
  });
  return list.map(e=>{
   const picked=votes.filter(x=>x.n>1&&e.picks[x.g.id]&&2*x.top>x.n);
   const same=picked.filter(x=>x.counts.get(e.picks[x.g.id])===x.top).length;
   const rare=votes.filter(x=>x.n>1&&won(e,x.g,w));
   const common=bowls.filter(g=>e.picks[g.id]);
   const model=common.filter(g=>e.picks[g.id]===hal().picks[g.id]).length;
   const style=model/common.length>=.75?'The favourite backer':model/common.length<.5?'The upset hunter':'The free thinker';
   let hit=0,miss=0,h=0,m=0;
   for(const g of common.filter(g=>played(g,w))){
    if(won(e,g,w)){hit=Math.max(hit,++h);m=0}else{miss=Math.max(miss,++m);h=0}
   }
   return {...e,count:picked.length,agreement:same/picked.length,style,hit,miss,
    lone:rare.filter(x=>x.hits===1),diamond:rare.find(x=>10*x.hits<x.n)};
  });
 }
 function awards(s,list,e,clock=Date.now()){
  const trend=e.trend||[],final=s.n===1;
  let jump=false,king=false,start;
  for(let i=0;i<trend.length;i++){
   const t=trend[i],when=Date.parse(t[0]);
   if(t[3]===1)start??=when;else start=null;
   const end=trend[i+1]?Date.parse(trend[i+1][0]):final?when:clock;
   if(start!=null&&end-start>=5*86400000)king=true;
   if(trend.slice(0,i).some(v=>when-Date.parse(v[0])<=86400000&&rate(t)-rate(v)>=15))jump=true;
  }
  const champ=e.picks[48],lost=cfp.some(g=>played(g,s.winners)&&sides(g,s.winners).includes(champ)&&s.winners[g.id]!==champ);
  const titles=(s.honours?.titles||0)+Number(final&&e.place===1);
  return [
   ['🔮','The Oracle','10 correct picks in a row',e.hit>=10],
   ['🐑','The Sheep','Highest visible majority agreement across 10+ decisions',e.count>=10&&!list.some(x=>x.count>=10&&x.agreement>e.agreement)],
   ['🐺','Lone Wolf','Only correct visible pick among two or more votes',e.lone.length>0],
   ['🧊','Ice Age','Five misses in a row',e.miss>=5],
   ['💎','Diamond Hands','Correct with under 10% of visible votes',!!e.diamond],
   ['🚀','To the Moon','Gain 15 percentage points within 24 hours',jump],
   ['💀','Bracket Funeral','Your champion is out',lost],
   ['👑','King of the Hill','Hold first for 120 hours of recorded history',king],
   ['🪦','Dead Man Walking','No path to first after lockout',s.locked&&e.best>1&&!final],
   ['🐐','The GOAT','Two titles across verified final seasons',titles>=2],
   ['🤡','Administrative Malpractice','Commissioner in last place at the finish',!!s.honours?.commissioner&&final&&s.field>1&&s.lab?.last===1&&e.place>1]
  ];
 }
 function roast(s,list,me){
  const calls=bowls.filter(g=>played(g,s.winners)&&me.picks[g.id]);
  if(!calls.length)return 'Your picks are sealed. Your reputation is still in the original packaging. Come back after your first result.';
  const g=calls.at(-1),right=won(me,g,s.winners),team=esc(me.picks[g.id]);
  const votes=list.filter(e=>e.picks[g.id]),same=votes.filter(e=>e.picks[g.id]===me.picks[g.id]).length;
  let run=0;
  for(const x of calls.slice().reverse()){
   if(won(me,x,s.winners)!==right)break;
   run++;
  }
  const lead='<small>'+game(g)+' · You picked '+team+'</small>';
  if(votes.length>1&&same===1)return lead+(right?
   'You were the only one of '+votes.length+' visible pickers who backed '+team+'. Please keep your victory speech under three hours.':
   'You had '+team+' all to yourself among '+votes.length+' visible picks. Even the group chat can’t take the blame for this one.');
  if(run>=3)return lead+(right?run+' straight correct calls. The committee has reluctantly agreed to start calling it research.':
   run+' straight misses. Have you tried turning the spreadsheet upside down?');
  if(votes.length>1&&same===votes.length)return lead+(right?
   'You and all the other visible pickers saw that coming. Your exclusive sources appear to include everybody.':
   'All '+same+' visible picks went for '+team+'. At least the floor of the bandwagon gave out evenly.');
  return lead+(right?team+' came through. We’ll let you pretend you watched the film.':
   'You picked '+team+'. '+esc(s.winners[g.id])+' apparently missed the memo.');
 }

 // Use only the public response. Do not pull in a roster, private card or invitation link.
 function bulletin({winners:w,details={},board=[],time,closed,cutoff,total},edition='week'){
  const date=ms=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'short',day:'numeric'}).format(ms);
  const when=ms=>date(ms)+' at '+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'}).format(ms)+' ET';
  const day=ms=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(ms);
  const start=edition==='season'?'':day(time-(edition==='today'?0:6)*86400000);
  const title=edition==='today'?'Daily report':edition==='season'?'Season recap':'Week in review';
  const finals=games.filter(g=>played(g,w)),recent=finals.filter(g=>g.day>=start&&g.day<=day(time));
  const next=games.filter(g=>!w[g.id]&&kickoff(g)>time).slice(0,3);
  const label=g=>g.round==='First round'?g.title+' · '+g.city:g.title;
  const heading='Heembrock Cup | '+title+' | '+date(time);
  const scores=new Map();
  for(const g of recent){
   const d=details[g.id],teams=sides(g,w);
   if(!d||d.winner!==w[g.id]||![d.x,d.y].every(Number.isInteger)||d.x===d.y||
      d.a===d.b||!teams.includes(d.a)||!teams.includes(d.b)||(d.x>d.y?d.a:d.b)!==d.winner)continue;
   scores.set(g,{margin:Math.abs(d.x-d.y),score:Math.max(d.x,d.y)+'–'+Math.min(d.x,d.y)});
  }
  const close=[...scores].sort((a,b)=>a[1].margin-b[1].margin)[0];
  const lead=close&&close[1].margin<=8?
   w[close[0].id]+' took the '+label(close[0])+' by '+close[1].margin+(close[1].margin===1?' point.':' points.')+' The couch cushions have filed a complaint.':
   ['The remote is still the most valuable piece of equipment in the house.','All claims of “I knew it” will be checked against sealed cards.','The committee has declined to award partial credit for good intentions.'][finals.length%3];
  const lines=['Hello, Cup crew!', '',finals.length+' of '+games.length+' games final. '+(w[48]&&w[48]!=='VOID'?
    w[48]+' won the championship.'+(hasTie(total)?' Combined score '+total+'.':''):
    lead)];
  if(!closed&&Date.parse(cutoff)>time)lines.push('Submit your picks by '+when(Date.parse(cutoff))+'.');
  if(board.length){
   const high=Math.max(...board.map(e=>e.points)),top=board.filter(e=>e.points===high);
   lines.push('', 'PUBLIC STANDINGS', 'Highest publicly listed score · '+high+' pts'+(top.length>1?' ('+top.length+' entries)':'')+'.');
  }
  lines.push('', 'RESULTS · '+(start&&start!==day(time)?date(time-6*86400000)+' – ':'')+(start?'':'Season through ')+date(time)+' ET');
  for(const g of recent)lines.push('• '+label(g)+' — '+w[g.id]+(scores.has(g)?' '+scores.get(g).score:'')+(g.id===1?' (automatic bonus)':''));
  if(!recent.length)lines.push('No finals for this stretch yet.');
  if(next.length){
   lines.push('', 'UP NEXT');
   for(const g of next)lines.push('• '+when(kickoff(g))+' · '+label(g)+' · '+sides(g,w).map(t=>t||'TBD').join(' vs. '));
  }
  lines.push('', 'Standings and Game Day · https://www.heembrock-cup.ca/', 'Use your own private link to reopen your card.', '', 'The Commissioner');
  return {heading,body:lines.join('\n')};
 }
 function herald(s,list,me){
  const w=s.winners,finals=bowls.filter(g=>played(g,w)),dates=[...new Set(finals.map(g=>g.day))].reverse();
  const latest=finals.at(-1),date=g=>dateText(kickoff(g),{month:'short',day:'numeric'});
  function recap(d){
   return finals.filter(g=>g.day===d).map(g=>{
    const voters=list.filter(e=>e.picks[g.id]),right=voters.filter(e=>won(e,g,w)),detail=s.details?.[g.id];
    const score=detail?.winner===w[g.id]?' · '+esc(detail.x)+'–'+esc(detail.y):'';
    const call=right.length===1&&voters.length>1?'Lone Wolf · '+name(right[0])+' called it.':
     !right.length&&voters.length?'A clean sweep for the wrong side.':voters.length>1&&right.length===voters.length?'Everyone saw it coming.':'';
    return '<article><small>'+game(g)+score+'</small><h3>'+esc(w[g.id])+' wins'+(won(me,g,w)?' · ✓':'')+'</h3>'+call+note(voters.length?right.length+' of '+voters.length+' visible picks correct.':'No eligible visible picks.')+'</article>';
   }).join('');
  }
  const swings=list.filter(e=>Math.abs(shift(e))>=.05).sort((a,b)=>Math.abs(shift(b))-Math.abs(shift(a)));
  const star=swings[0],swing=star?shift(star):0;
  const title=Math.abs(swing)>=1?name(star)+(swing>0?' on the rise':' on the ropes'):latest?esc(w[latest.id])+' wins the '+game(latest):'The field takes shape';
  const blurb=Math.abs(swing)>=1?'Cup chances '+(swing>0?'climbed ':'fell ')+Math.abs(swing).toFixed(1)+' percentage points in the latest forecast.':finals.length+' of 47 pickable games decided. '+s.field+' entries in the race.';
  return '<div class="pr-paper"><small>THE BOWL SEASON EDITION · '+(latest?date(latest):'PREVIEW')+'</small><div>The Heembrock Herald</div><h2>'+title+'</h2><p>'+blurb+'</p></div>'+
   grid(box('Daily recap',latest?recap(dates[0])+dates.slice(1).map(d=>detail(date(finals.find(g=>g.day===d)),recap(d))).join(''):note('Waiting for the first final.')),
    box('The Heembrock Roast',detail('Roast my card',roast(s,list,me))+note('Your latest graded pick in schedule order. Visible picks only.'))+
    box('Biggest movers',swings.slice(0,5).map(e=>line(name(e),(shift(e)>0?'+':'')+shift(e).toFixed(1)+' pp')).join('')+note('Percentage point changes between the latest two forecasts. New entries can move the odds.'))+
    box('Lone Wolves',list.filter(e=>e.lone.length).map(e=>line(name(e),e.lone.map(x=>esc(w[x.g.id])).join(', '))).join('')||note('No solo calls yet.'))+
    box('Picking personalities',list.map(e=>line(name(e),e.style)).join('')+note('Favourite backers match at least 75% of HAL’s picks. Upset hunters match under half.')));
 }
 function cabinet(s,list,me){
  const all=awards(s,list,me),n=all.filter(a=>a[3]).length;
  return banner('Your player profile',me.style,n+' of 11 badges · Best run '+me.hit+' · '+me.lone.length+' solo calls<br>'+button('card','Preview scorecard'))+'<div id="pr-preview" hidden></div>'+
   note('Saves an anonymous graphic on this device. No private link or rival picks.')+
   '<div class="pr-awards">'+all.sort((a,b)=>Number(b[3])-Number(a[3])).map(([icon,t,desc,on])=>'<div class="'+(on?'earned':'')+'"><span>'+icon+'</span><small>'+(on?'EARNED':'LOCKED')+'</small><h3>'+t+'</h3><p>'+desc+'</p></div>').join('')+'</div>'+
   note('Badges reflect current results and sharing. Historical titles and commissioner status require a confirmed link. Time-based badges use available forecast history.');
 }
 function tieGuide(s,me,rival){
  if(s.winners[48]==='VOID')return 'Title game void. Equal points stay tied.';
  const a=me.tie,b=rival.tie;
  if(a===b)return 'Same title prediction. Equal points stay tied.';
  if(hasTie(s.total)){
   const d=Math.abs(a-s.total)-Math.abs(b-s.total);
   return 'Title total '+s.total+' · '+(d===0?'Equally close.':d<0?'You win on equal points.':'Your rival wins on equal points.');
  }
  const mid=(a+b)/2,low=Math.ceil(mid)-1,high=Math.floor(mid)+1;
  return 'If points tie, you win with '+(a<b?low+' or fewer':high+' or more')+
   ' combined championship points. Your rival wins with '+(a<b?high+' or more':low+' or fewer')+'.'+
   (Number.isInteger(mid)?' Exactly '+mid+' keeps you tied.':'');
 }
 function duel(s,me,rival){
  if(!hasTie(me.tie)||!hasTie(rival.tie))return note('Waiting for both title predictions.');
  const {n,counts}=cupOdds.simulate({rows:[me,rival],field:2,winners:s.winners,total:s.total});
  const [ahead,tied]=counts[me.num],behind=counts[rival.num][0];
  const outcomes=[['You ahead',ahead],['Tied',tied],['Rival ahead',behind]];
  const bar=outcomes.map(([,v],i)=>'<span style="width:'+100*v/n+'%;background:'+['#087354','#dfb444','#536686'][i]+'"></span>').join('');
  return '<div class="gd-match"><small>'+(n===1?'Final head to head':'Head to head · 50,000 simulations')+'</small>'+
   '<div aria-hidden="true" style="display:flex;height:10px;border-radius:10px;overflow:hidden;margin:12px 0">'+bar+'</div>'+
   '<div style="display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap">'+
   outcomes.map(([label,v])=>'<span>'+label+' <b>'+pct(v,n)+'</b></span>').join('')+'</div>'+
   note(tieGuide(s,me,rival))+
   (n===1?'':note('These estimates compare just your two cards after the tiebreaker. A simulated 0% can still be possible.'))+'</div>';
 }
 function scorecard(s,list,me){
  const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=1000;
  const ctx=canvas.getContext('2d'),gold='#ffcd64';
  function text(t,x,y,size,color='#f9fff5'){ctx.fillStyle=color;ctx.font='bold '+size+'px system-ui';ctx.fillText(t,x,y,1050)}
  const fill=ctx.createLinearGradient(0,0,1200,1000);fill.addColorStop(0,'#082822');fill.addColorStop(1,'#105544');
  ctx.fillStyle=fill;ctx.fillRect(0,0,1200,1000);ctx.strokeStyle=gold;ctx.lineWidth=4;ctx.strokeRect(32,32,1136,936);
  text('JAMES HEEMBROCK CUP    /    2026–27',80,130,42,gold);
  text(me.style,80,270,90);text((me.place?'#'+me.place:'Rank pending')+'   ·   '+me.points+' PTS',80,455,116);
  text(me.record+' record    /    '+me.hit+' best streak',80,560,52);
  text(me.wins?cupOdds.pct(me.wins[0]+me.wins[1],s.n)+' chance of first':'Forecast pending',80,660,48,gold);
  const earned=awards(s,list,me).filter(a=>a[3]);
  text(earned.length+(earned.length===1?' badge earned':' badges earned'),80,805,45);
  text(earned.map(a=>a[1]).slice(0,3).join('   ·   ')||'Bowl season is underway',80,885,38);
  return canvas.toDataURL('image/png');
 }
 function status(e,final){
  if(final)return e.place===1?'Winner':'Finished';
  if(e.best===1||e.wins?.some(Boolean))return 'Alive';
  return e.best>1?'Eliminated':'Unverified';
 }
 function survival(s,list,me){
  const a=s.lab,n=s.n,final=n===1;
  const intro=banner('Full field · '+s.field+' cards',status(me,final),s.locked?'Official results fixed · ties count as first':'Provisional while more cards can enter');
  const board=box('Survival tracker',list.map(e=>line(name(e),status(e,final))).join('')+note('A 0% forecast alone never means elimination. Unverified means the exact search is pending or too many missed games are still unsettled.'));
  if(!a||!n)return intro+note(!s.edition?'The commissioner needs the updated game-day.sql for full-field finishes.':'Waiting for the full-field calculation. This page refreshes every minute.')+board;
  const foe=list.find(e=>e.num===a.nemesis?.[0]);
  const stats='<div class="pr-stats">'+[
   ['First incl. ties',pct(a.firsts,n)],['Top three',pct(a.podium,n)],['Last incl. ties',pct(a.last,n)],
   ['Expected rank',a.avgRank],['Expected points',a.avgPts],['Possible rank',a.best?'#'+a.best+' – #'+a.worst:'Pending']
  ].map(([l,x])=>'<div><small>'+l+'</small><strong>'+x+'</strong></div>').join('')+'</div>';
  const hist=box('Where you finish',Object.entries(a.hist).map(([k,v])=>'<div class="gd-bar"><span>Place '+k+'</span><meter min="0" max="'+n+'" value="'+v+'"></meter><b>'+pct(v,n)+'</b></div>').join('')+note(final?'Final standings with tiebreak applied.':'50,000 simulated finishes. Possible ranks separately check legal playoff paths and tiebreaks, assuming remaining games are played.'));
  const path=decode(a.route,s.winners);
  const route=a.route&&!final?box('Championship path',detail('One path to first',note('These results together secure at least a tie. Other paths may work.')+bowls.filter(g=>!s.winners[g.id]).map(g=>line(game(g),esc(path[g.id]))).join('')+(s.winners[48]!=='VOID'?line('Championship total',s.total??me.tie):''))):'';
  const nemesis=box('Nemesis',a.nemesis?line(foe?name(foe):'Private rival',pct(a.nemesis[1],n))+note('Most often the only player ahead of you. Share of all finishes, including those where you tied for second.'):note('No single rival stood between you and first in the sampled finishes.'));
  const missed=bowls.filter(g=>played(g,s.winners)&&me.picks[g.id]&&!won(me,g,s.winners));
  const eligible=missed.filter(g=>!g.round||(sides(g,{...s.winners,...me.picks}).includes(s.winners[g.id])&&!cfp.some(x=>x.sides.includes(g.id)&&me.picks[x.id]===me.picks[g.id])));
  const regret=box('Regret calculator',!missed.length?note('No missed calls yet.'):line('Actual card',pct(a.firsts,n))+line('One extra point',pct(a.extra,n))+note('Every isolated correction is worth one point, including a missed Tuesday bonus. All other picks and results stay fixed.')+
    detail(eligible.length+' single changes tied for biggest impact',eligible.map(g=>line(game(g),esc(me.picks[g.id])+' → '+esc(s.winners[g.id]))).join('')||note('No isolated edits are possible.'))+
    (missed.length>eligible.length?note('Excluded '+(missed.length-eligible.length)+' playoff misses that require a different bracket.'):''));
  return intro+stats+grid(hist+route+nemesis,board+regret);
 }
 function chaos(list,s){
  const start=poolLeague.rank(list,s.winners,s.total),rows=[];
  for(const g of bowls){
   if(s.winners[g.id])continue;
   const teams=sides(g,s.winners);if(!teams.every(Boolean))continue;
   for(const t of teams){
    const after=poolLeague.rank(list,{...s.winners,[g.id]:t},s.total);
    const delta=after.map(e=>Math.abs(start.find(x=>x.num===e.num).rank-e.rank));
    rows.push({t,g,shift:delta.reduce((a,b)=>a+b,0),moved:delta.filter(Boolean).length});
   }
  }
  return rows.sort((a,b)=>b.shift-a.shift).filter(a=>a.shift).slice(0,4);
 }
 function analytics(s,list,me){
  const dna=list.filter(e=>!e.mine).map(e=>{
   const overlap=bowls.filter(g=>e.picks[g.id]&&me.picks[g.id]);
   return {e,n:overlap.length,hits:overlap.filter(g=>e.picks[g.id]===me.picks[g.id]).length};
  }).filter(x=>x.n).sort((a,b)=>b.hits/b.n-a.hits/a.n);
  const matchups=box('Picking DNA',dna.length?dna.map((x,i)=>line(name(x.e)+(i===0?' · Closest':i===dna.length-1?' · Furthest':''),x.hits+'/'+x.n+' alike')).join('')+note('Agreement on games both players picked.'):note('Waiting for another shared card.'));
  const changes=chaos(list,s);
  const meter=box('Chaos meter',changes.map(({g,t,shift,moved})=>line(esc(t)+' wins · '+game(g),shift+' places / '+moved+' players')).join('')+note(changes.length?'Total absolute rank changes among visible cards if that result alone is added now.':'No single known matchup moves the visible order yet.'));
  const bot=hal(),common=bowls.filter(g=>me.picks[g.id]);
  const score=(e,other)=>bowls.filter(g=>other.picks[g.id]&&played(g,s.winners)&&won(e,g,s.winners)).length;
  const duel=box('You vs. HAL Heembrock 9000','<div class="gd-pair"><div>You<b>'+score(me,me)+' right</b></div><div>HAL<b>'+score(bot,me)+' right</b></div></div>'+
   note('Only games you both picked. HAL uses the December 12 model and a legal playoff bracket chosen for expected points. It has no official entry.')+
   detail('Compare visible cards',list.map(e=>line(name(e),score(e,e)+' vs HAL '+score(bot,e))).join(''))+
   detail('See HAL’s picks',common.filter(g=>s.locked||s.winners[g.id]).map(g=>line(game(g),esc(bot.picks[g.id])+(bot.picks[g.id]===me.picks[g.id]?' ✓':''))).join('')+(!s.locked?note('Future model picks appear after pool lockout.'):'')));
  return grid(duel+meter,matchups);
 }
 function stop(){if(timer)clearInterval(timer);timer=null}
 function replay(s,list,count){
  const results=bowls.filter(g=>s.winners[g.id]);
  const ranked=i=>poolLeague.rank(list,{...(s.winners[1]?{1:s.winners[1]}:{}),...Object.fromEntries(results.slice(0,i).map(g=>[g.id,s.winners[g.id]]))},i&&results[i-1].id===48?s.total:null);
  const current=ranked(count),prev=ranked(Math.max(0,count-1)),g=results[count-1];
  const headline=g?game(g)+' · '+esc(s.winners[g.id]):'Opening bonuses';
  return '<h3>'+headline+'</h3>'+current.map(e=>{
   const delta=prev.find(p=>p.num===e.num).rank-e.rank;
   return '<div class="pr-racer" style="--jump:'+delta*46+'px"><b>#'+e.rank+'</b><span>'+name(e)+'</span><em>'+(delta>0?'▲ '+delta:delta<0?'▼ '+(-delta):'')+'</em><b>'+e.points+' pts</b></div>';
  }).join('');
 }
 function replayPanel(s,list){
  const n=bowls.filter(g=>s.winners[g.id]).length;
  return box('Season replay',note('Results in kickoff order using today’s visible field. Guaranteed bonuses start on the board.')+
   '<div class="pr-controls">'+button('play','Play')+'<input aria-label="Replay progress" id="pr-progress" type="range" min="0" max="'+n+'" value="0"><output id="pr-count">0 / '+n+'</output></div><div id="pr-race">'+replay(s,list,0)+'</div>');
 }
 function step(s,list,play){
  const input=$('#pr-progress'),b=$('[data-club="play"]');if(!input)return;
  function pause(){stop();b.textContent='Play'}
  function draw(){
   if(!input.isConnected)return pause();
   $('#pr-race').innerHTML=replay(s,list,+input.value);
   $('#pr-count').textContent=input.value+' / '+input.max;
   if(input.value===input.max)pause();
  }
  if(!play){pause();return draw()}
  if(timer)return pause();
  if(+input.max===0)return;
  if(input.value===input.max)input.value=0;
  b.textContent='Pause';draw();
  timer=setInterval(()=>{input.value=+input.value+1;draw()},1800);
 }
 // Compare each forecast with the high and low reached before it.
 function swings(e){
  let high=-Infinity,low=Infinity,fall=0,rise=0,drop,gain;
  for(const t of e.trend||[]){
   if(!(t[1]>0)||!Array.isArray(t[2]))continue;
   const p=rate(t);
   if(!Number.isFinite(p))continue;
   if(high-p>fall){fall=high-p;drop=[high,p]}
   if(p-low>rise){rise=p-low;gain=[low,p]}
   high=Math.max(p,high);low=Math.min(p,low);
  }
  return {e,fall,rise,drop,gain};
 }
 function roller(items,up){
  const k=up?'rise':'fall',points=up?'gain':'drop';
  const leaders=items.filter(x=>x[k]>=.05).sort((a,b)=>b[k]-a[k]).slice(0,5);
  return box(up?'Biggest comebacks':'Heartbreak Index',
   note(up?'Biggest climb from a previous low in Cup chances.':'Biggest drop from a previous high in Cup chances.')+
   (leaders.map(x=>line(name(x.e)+'<small>'+x[points].map(v=>v.toFixed(1)+'%').join(' → ')+'</small>',
    (up?'+':'−')+x[k].toFixed(1)+' pp')).join('')||note('No qualifying movement recorded yet.')));
 }
 // Pick the most disruptive of 64 coin-flip finishes, preserving every official result.
 function shuffle(s,list,random=Math.random){
  const pending=bowls.filter(g=>!s.winners[g.id]);
  if(!pending.length)return null;
  const current=new Map(poolLeague.rank(list,s.winners,s.total).map(e=>[e.num,e.rank]));
  let best;
  for(let i=0;i<64;i++){
   const w={...s.winners};
   for(const g of pending)w[g.id]=sides(g,w)[Number(random()>=.5)];
   const total=w[48]==='VOID'?null:s.total??(20+Math.floor(random()*71));
   const rows=poolLeague.rank(list,w,total).map(e=>({...e,from:current.get(e.num)}));
   const movement=rows.reduce((n,e)=>n+Math.abs(e.rank-e.from),0);
   if(!best||movement>best.movement)best={w,rows,total,movement};
  }
  return best;
 }
 function twist(s,list){
  const result=shuffle(s,list);
  if(!result)return note('All pickable games are settled.');
  const {w,rows,total,movement}=result;
  return '<h3>What if '+esc(w[48])+' wins it all?</h3>'+
   note('Hypothetical · '+movement+' total places moved · Title total '+total)+
   rows.map(e=>line(name(e)+(e.mine?' ★':''),'#'+e.from+' → #'+e.rank+' · '+e.points+' pts')).join('')+
   detail('See hypothetical winners',bowls.filter(g=>!s.winners[g.id]).map(g=>line(game(g),esc(w[g.id]))).join(''));
 }

 // A guarantee must survive every legal finish. On equal points a rival
 // with a distinct guess can win by hitting their number exactly.
 function clinches(s,list,me){
  const left=bowls.filter(g=>!s.winners[g.id]);
  if(!s.locked||list.length!==s.field||left.length>8||!list.every(e=>hasTie(e.tie)))return null;
  const w={...s.winners},cases=[];
  function visit(i){
   if(i<left.length){
    const g=left[i];
    for(const t of sides(g,w)){
     if(!t)continue;
     w[g.id]=t;visit(i+1);
    }
    delete w[g.id];return;
   }
   const ranked=poolLeague.rank(list,w,s.total),self=ranked.find(e=>e.mine);
   const safe=self.rank===1&&(hasTie(s.total)||w[48]==='VOID'||
    !ranked.some(e=>e.points===self.points&&e.tie!==me.tie));
   cases.push({safe,w:{...w}});
  }
  visit(0);
  if(!cases.length)return null;
  const triggers=[];
  for(const g of left){
   const teams=sides(g,s.winners);
   if(!teams.every(Boolean))continue;
   for(const team of teams){
    const subset=cases.filter(x=>x.w[g.id]===team);
    if(subset.length&&subset.every(x=>x.safe))triggers.push({g,team});
   }
  }
  return {certain:cases.every(x=>x.safe),triggers};
 }
 function clinchPanel(s,list,me){
  const title='How you clinch';
  if(!s.locked)return box(title,note('Clinching checks unlock when entries close. New cards can still change the race.'));
  if(s.n===1)return box(title,note(me.place===1?'You finished in first place, including ties.':'The Cup is decided.'));
  if(status(me,false)==='Eliminated')return box(title,note('Your best possible finish is #'+me.best+'.'));
  const proof=clinches(s,list,me);
  if(s.lab?.worst===1||proof?.certain)return box(title,'<h3>At least a share of first is yours.</h3>'+note('Every remaining outcome preserves first place, including ties.'));
  const scenarios=proof?(proof.triggers.length?note('Any one of these results guarantees at least a share of first, regardless of the other games and title total.')+
   proof.triggers.map(x=>line(game(x.g),esc(x.team)+' wins')).join(''):note('No single confirmed matchup can guarantee you first yet.')):
   note('Single-game guarantees require eight or fewer games left and every card visible.');
  const w=decode(s.lab?.route,s.winners);
  const path=s.lab?.route?detail('One full-field finish that gets you first',note('All of these outcomes together secure at least a tie for first.')+
   bowls.filter(g=>!s.winners[g.id]).map(g=>line(game(g),esc(w[g.id]))).join('')+
   (s.winners[48]==='VOID'?'':line('Championship total',s.total??me.tie))):note('No verified winning path available yet.');
  return box(title,scenarios+path);
 }
 function drama(s,list,me){
  const history=list.map(swings),final=s.n===1;
  const out=list.filter(e=>final?e.place>1:status(e,false)==='Eliminated');
  const graded=bowls.filter(g=>played(g,s.winners)&&me.picks[g.id]);
  const hits=graded.filter(g=>won(me,g,s.winners)).length;
  const wrap='<div class="pr-wrap"><small>Cup Wrapped · '+(final?'Final edition':'Season so far')+'</small><h2>'+me.style+'</h2>'+
   '<strong>'+hits+' / '+graded.length+'</strong><p>Correct graded picks · '+me.points+' points</p>'+
   line('Longest winning streak',me.hit)+line('Solo wins among visible picks',me.lone.length)+
   line('Trophies earned',awards(s,list,me).filter(a=>a[3]).length+' / 11')+
   (me.lone.length?line('Latest solo win',esc(s.winners[me.lone.at(-1).g.id])):'')+button('cabinet','Open your scorecard')+'</div>';
  const lab=box('Chaos Button',bowls.some(g=>!s.winners[g.id])?
   note('See the biggest standings shake-up in 64 coin-flip finishes among visible cards. Unknown title totals range from 20 to 90. Official results stay fixed.')+
   button('shuffle','Unleash chaos')+'<div id="pr-shuffle" aria-live="polite"></div>':note('No games left to shuffle.'));
  const yard=box('The graveyard',note('A simulated 0% never earns a headstone. Only verified finishes outside first among visible players appear here.')+
   (s.locked?out.map(e=>line(name(e),final?'Finished #'+e.place:'Best possible #'+e.best)).join('')||note('No confirmed eliminations yet.'):note('Opens at lockout.')));
  return wrap+grid(clinchPanel(s,list,me)+lab,yard+roller(history,false)+roller(history,true))+
   note('Swings use up to 100 recorded forecasts. pp means percentage points. Entries and corrections can move the odds. Guarantees assume remaining games are played and current results stand.');
 }
 function paint(view,s,rows){
  stop();
  const list=culture(rows,s.winners),me=list.find(e=>e.mine);
  const content={herald,cabinet,survival,analytics,drama,replay:replayPanel}[view](s,list,me);
  return '<div class="pr-content">'+content+note('Stories, comparisons, votes and replay use visible entries only. Full-field forecasts include private cards.')+'</div>';
 }
 function celebrate(prev,s,rows){
  if(!prev||!s.n||!rows.length)return;
  const old=culture(prev.rows,prev.winners),now=culture(rows,s.winners),mine=now.find(e=>e.mine),before=old.find(e=>e.mine);
  if(!before)return;
  const had=awards(prev,old,before),earned=awards(s,now,mine).filter((a,i)=>a[3]&&!had[i][3]);
  const message=earned.length?'Badge earned · '+earned.map(a=>a[1]).join(', '):before.place>1&&mine.place===1?'You took first place!':'';
  if(message){toast(message);$('.gd-hero')?.classList.add('pr-celebrate')}
 }
 function action(cmd,s,rows){
  if(cmd==='shuffle'){
   const el=$('#pr-shuffle');
   if(el)el.innerHTML=twist(s,rows);
   return;
  }
  if(cmd==='card'){
   const panel=document.getElementById('pr-preview'),button=document.querySelector('[data-club="card"]');
   if(!panel||!button)return;
   if(panel.hidden){
    const list=culture(rows,s.winners),img=document.createElement('img'),a=document.createElement('a');
    img.src=scorecard(s,list,list.find(e=>e.mine));
    img.alt='Your Heembrock Cup scorecard';
    img.style.cssText='display:block;width:100%;max-width:600px;margin:12px auto;border-radius:12px';
    a.href=img.src;a.download='Heembrock-Cup-scorecard.png';a.textContent='Download PNG';
    const help=document.createElement('p');
    help.textContent='On a phone, you can also press and hold the image to save it.';
    panel.className='gd-card';panel.replaceChildren(img,a,help);
   }else panel.replaceChildren();
   panel.hidden=!panel.hidden;
   button.textContent=panel.hidden?'Preview scorecard':'Hide scorecard';
   button.setAttribute('aria-expanded',String(!panel.hidden));
  }else step(s,rows,cmd==='play');
 }
 return {swings,shuffle,clinches,roast,bulletin,duel,tieGuide,paint,stop,action,celebrate,hal,decode,culture,awards,chaos,replay,status};
})();
