'use strict';
// Pure scoring and bracket routines. Input rows contain only accepted picks:
// missing picks were closed at submission. No participant timestamps needed.
const poolLeague=(()=>{
 const name=e=>e.name||'Entry '+e.num;
 const get=(e,i)=>e.picks[i];
 const earns=(e,g,winner)=>points(g,0,get(e,g.id),winner);
 const totalFor=(scores,total)=>scores[48]==='VOID'||!hasTie(total)?null:total;
 function rank(rows,scores,total){
  total=totalFor(scores,total);
  const possible={}, list=rows.map(e=>({...e,points:0,ceiling:0,gap:total==null?null:Math.abs(e.tie-total)}));
  for(const g of games){
   const decided=scores[g.id];
   // A surviving team's later pick can score against any opponent.
   possible[g.id]=decided?[decided]:g.sides.flatMap(x=>typeof x==='number'?possible[x]:[x]);
   for(const e of list){
    const credit=earns(e,g,decided);
    e.points+=credit;
    e.ceiling+=credit+Number(!decided&&g.id!==1&&possible[g.id].includes(get(e,g.id)));
   }
  }
  list.sort((a,b)=>b.points-a.points||a.gap-b.gap||a.num-b.num);
  list.forEach((e,i)=>{
   const prev=list[i-1];
   e.rank=i&&e.points===prev.points&&e.gap===prev.gap?prev.rank:i+1;
  });
  return list;
 }
 // For an independent unresolved bowl, choosing the tracked entry's team
 // weakly improves its margin over every rival simultaneously. Enumerate the
 // remaining branches (missed kickoffs and CFP) with legal feeders only.
 // If total is unknown, matching the entrant's guess minimizes its gap.
 function path(rows,num,chosen,total,limit=50000){
  const target=rows.findIndex(e=>e.num===num);
  if(target<0)return null;
  const me=rows[target], resolved={...chosen}, undecided=[];
  const tie=chosen[48]==='VOID'?null:(hasTie(total)?total:me.tie);
  const diffs=rows.map(e=>tie==null?0:Math.abs(e.tie-tie));
  const values=rows.map(()=>0);
  for(const g of games){
   const i=g.id;
   if(i===1)continue;
   if(!chosen[i]&&!g.round&&get(me,i))resolved[i]=get(me,i);
   if(!resolved[i]){
    if(!g.round&&rows.every(e=>!get(e,i)))resolved[i]=g.sides[0];
    else{undecided.push(g);continue}
   }
   if(resolved[i]!=='VOID')rows.forEach((e,j)=>{if(get(e,i)===resolved[i])values[j]++});
  }
  // The three bonus floors are identical for the entire field, including
  // when a bonus game is void. Score each branch using just the extra points.
  let best=null, visited=0, truncated=false;
  function search(depth){
   if(best?.alone)return;
   if(depth===undecided.length){
    if(++visited>limit){truncated=true;return}
    let shared=false;
    for(let j=0;j<values.length;j++){
     if(j===target)continue;
     if(values[j]>values[target]||values[j]===values[target]&&diffs[j]<diffs[target])return;
     if(values[j]===values[target]&&diffs[j]===diffs[target])shared=true;
    }
    if(!best||!shared)best={alone:!shared,winners:{...resolved},total:tie};
    return;
   }
   const g=undecided[depth],i=g.id,opts=sides(g,resolved);
   if(opts[1]===get(me,i))opts.reverse();
   for(const t of opts){
    resolved[i]=t;
    for(let j=0;j<rows.length;j++)if(get(rows[j],i)===t)values[j]++;
    search(depth+1);
    for(let j=0;j<rows.length;j++)if(get(rows[j],i)===t)values[j]--;
    if(truncated||best?.alone)break;
   }
   delete resolved[i];
  }
  search(0);
  return {best,truncated};
 }
 function demo(){
  const rows=['Quinn','Sam','Avery','Reese','Taylor','Casey'].map((name,j)=>{
   let seed=27+j*109;
   const picks={};
   for(const g of games.slice(1)){
    seed=(1664525*seed+1013904223)>>>0;
    picks[g.id]=sides(g,picks)[seed>>>31];
   }
   return {num:j+1,name,mine:j===0,tie:[54,48,57,50,62,45][j],picks};
  });
  const winners={};
  for(const g of games.slice(1,29))winners[g.id]=rows[(g.id*5)%6].picks[g.id];
  return {field:rows.length,rows,winners,total:null};
 }
 return {name,rank,path,demo,earns};
})();

// Private view state lives only here, separate from the draft and the
// commissioner's results form. Nothing is persisted or published.
let league=null, leagueMode='private';
function sharingForm(current){
 if(!publicData.leagueAvailable)return '';
 return `<label class="field">League pick sharing
 <select id="leagueMode" name="leagueMode" required>
 ${[['','Choose how to share…'],['number','Picks under an entry number'],['name','Picks with my display name'],['private','Keep my picks private']].map(([v,l])=>`<option value="${v}" ${!v?'disabled':''} ${current===v?'selected':''}>${l}</option>`).join('')}
 </select></label>
 <p class="space">After entries close, players who submitted can see shared picks, title totals and win chances. Numbers hide your name, but others may recognize your picks. The commissioner sees all submitted cards. Change sharing later in My profile.</p>`;
}
function leagueAccess(panel,source){
 return `data-league="${panel}" data-source="${source}"`;
}
function leagueButtons(source,active=''){
 return `<div class="tabs league-tabs">${source==='admin'?'<button data-action="admin">Dashboard</button>':'<button data-page="standings" '+(!active?'class="on" aria-current="page"':'')+'>Standings</button>'}
 ${['sheet','odds','whatif'].map((p,i)=>`<button ${leagueAccess(p,source)} ${p===active?'class="on" aria-current="page"':''}>${['Master sheet','Win chances','Scenarios'][i]}</button>`).join('')}</div>`;
}
function leagueIntro(){
 const available=API&&publicData.leagueAvailable&&sealed&&!excluded&&closed();
 return leagueButtons('player')+(available?'':`<div class="league-help">
 <span>Open your submitted card after entries close to see your win chance, compare shared picks and try scenarios.</span>
 <button class="txtlink" ${leagueAccess('sheet','demo')}>Try a sample league ${icon('right',14)}</button></div>`);
}
function leagueAdmin(d){
 return `<div class="panel league-admin"><div class="between"><h2>League picks</h2><span class="tag">Commissioner only</span></div>
 <p class="space">See all active submissions as they arrive. Scenarios never change results. As a player, consider sealing your own card before looking.</p>
 <div class="flex space"><button class="solid" ${leagueAccess('sheet','admin')}>Master sheet</button><button class="outline" ${leagueAccess('odds','admin')}>Win chances</button><button class="outline" ${leagueAccess('whatif','admin')}>Scenarios</button></div>
 ${d.forecast!==undefined?'<p class="space muted">Players see shared cards only, after entries close.</p>':'<p class="space muted">To enable full-field player forecasts, run the latest <a href="https://github.com/brandonlines/Heembrock-Cup/blob/main/supabase/setup.sql" target="_blank" rel="noreferrer">setup.sql</a> in Supabase.</p>'}</div>`;
}
function leagueAdminData(d){
 const active=d.entries.filter(e=>!e.excluded);
 const rows=active.map((e,i)=>({
  num:i+1,name:e.profile?.name||e.label,mine:e.label===myLabel,
  tie:e.tie,picks:e.picks,sharing:e.leagueMode||'private'
 }));
 const forecast=d.forecast===undefined?undefined:{...d.forecast,counts:
  Object.fromEntries(active.map((e,i)=>[i+1,d.forecast.counts?.[e.id]]))};
 return {field:rows.length,rows,winners:d.settings.winners,total:d.settings.total,forecast};
}
async function openLeague(panel,source){
 if(league&&league.source===source&&section==='league'){
  league.panel=panel;render();window.scrollTo(0,0);return;
 }
 const prior=section;
 let data;
 if(source==='admin'){
  if(!adminKey||!adminData)throw Error('Sign in as commissioner.');
  const token=adminKey;
  const snapshot=await api('manage',{key:token});
  if(token!==adminKey||section!==prior)return;
  data=leagueAdminData(snapshot);
 }else if(source==='demo')data=poolLeague.demo();
 else{
  source='player';
  if(!API||!key||!sealed||excluded||!publicData.leagueAvailable||!closed()){
   const info=!sealed?'Players need a submitted card. Open your private link to return to your entry.':
     !publicData.leagueAvailable?'The commissioner needs to enable the league update in Supabase.':
     excluded?'This card is excluded.':'Shared picks unlock when entries close on '+cutoffText()+'.';
   return show('League picks',`<p>${info}</p><p class="space">Only submitted players can see the league. You can explore the tools now with fictional entries.</p>
    <button class="solid wide space" ${leagueAccess(panel,'demo')}>Try a sample league</button>
    ${API&&!key?'<button class="quiet wide" data-action="link">Open a private card</button>':''}`);
  }
  const token=key;
  data=await api('league',{key});
  if(token!==key||section!==prior)return;
 }
 league={...data,source,panel,focus:data.rows.find(e=>e.mine)?.num||data.rows[0]?.num,
  trial:{},guess:null,scope:'all'};
 go('league');
}
async function refreshLeague(background=false){
 const prev=league;
 if(!prev||section!=='league'||prev.source==='demo')return;
 if(background&&(busy||modal.open||document.hidden))return;
 const admin=prev.source==='admin',token=admin?adminKey:key;
 const sequence=prev.sequence=(prev.sequence||0)+1;
 try{
  const r=await api(admin?'manage':'league',{key:token});
  if(league!==prev||prev.sequence!==sequence||section!=='league'||token!==(admin?adminKey:key))return;
  const data=admin?leagueAdminData(r):r;
  const same=JSON.stringify(data.rows)===JSON.stringify(prev.rows);
  const updated=JSON.stringify(data.winners)!==JSON.stringify(prev.winners)||data.total!==prev.total;
  if(!updated&&same&&data.field===prev.field){
   if(JSON.stringify(data.forecast)!==JSON.stringify(prev.forecast)){
    prev.forecast=data.forecast;
    if(prev.panel==='odds')render();
   }else if(!background)toast('Up to date');
   return;
  }
  if(!same)prev.focus=data.rows.find(e=>e.mine)?.num||data.rows[0]?.num;
  Object.assign(prev,data,{localOdds:null});
  resetTrial();render();toast('League updated. Scenarios reset.');
 }catch(e){
  if(league!==prev||prev.sequence!==sequence)return;
  if(admin)logout();else go('standings');
  toast('League access could not be refreshed. Reopen the sheet.');
 }
}
function resetTrial(){league.trial={};league.guess=null}
function trialWinners(){return {...league.winners,...league.trial}}
function trialTotal(){return league.total??league.guess}
function rowName(e){
 const n=poolLeague.name(e),dup=league.rows.some(r=>r.num!==e.num&&poolLeague.name(r)===n);
 return n+(dup?' #'+e.num:'')+(e.mine?' · You':'');
}
function leaguePage(){
 const l=league;
 if(!l||l.source==='admin'&&!adminKey)return go('standings');
 const demo=l.source==='demo',admin=l.source==='admin',sheet=l.panel==='sheet',odds=l.panel==='odds';
 const actual=poolLeague.rank(l.rows,l.winners,l.total),partial=l.field>l.rows.length;
 const hidden=l.field-l.rows.length;
 const mode=admin?'Commissioner view':demo?'Fictional sample':'Players only';
 main.innerHTML=`<section class="section league">
 <div class="between"><h1>${sheet?'Master sheet':odds?'Win chances':'Scenarios'}</h1>${demo?'<button class="outline" data-page="standings">Exit sample</button>':'<button class="outline" data-action="leagueRefresh">Refresh</button>'}</div>
 <p class="league-caption"><span class="status ${demo?'neutral':''}">${mode}</span> ${l.rows.length} of ${l.field} entries shown · ${Object.keys(l.winners).filter(i=>i!=='1').length} of 47 picks settled${demo?'':' · Updates every minute'}</p>
 ${leagueButtons(l.source,l.panel)}
 ${demo?'<div class="league-note">Sample entries and results only. This example never changes your picks or the live pool.</div>':''}
 ${partial&&odds?'<div class="league-note">The forecast includes every active entry. Private rivals affect your chances and stay hidden in the table.</div>':''}
 ${partial&&!odds?'<div class="league-note warn"><b>Partial league.</b> '+hidden+(hidden===1?' private entry is':' private entries are')+' hidden. Ranks and paths below cover the displayed entries only. Check Standings for your actual place.</div>':''}
 ${admin?'<div class="league-note">Includes private submissions. Keep this view and its exports private. New entries can change the standings.</div>':''}
 ${actual.length?`<div class="league-controls">
 <label>Track player<select id="leagueFocus">${l.rows.map(e=>`<option value="${e.num}" ${e.num===l.focus?'selected':''}>${esc(rowName(e))}</option>`).join('')}</select></label>
 ${sheet?`<label>Games<select id="leagueScope">${[['all','All 48 games'],['cfp','Playoff only'],['open','Undecided games'],['split','Different picks']].map(([v,t])=>`<option value="${v}" ${l.scope===v?'selected':''}>${t}</option>`).join('')}</select></label>
 ${admin?'<button class="outline" data-action="leagueCSV">'+icon('file',16)+' Picks CSV</button>':''}`:odds?'':'<button class="outline" data-action="resetTrial">Reset scenario</button>'}
 </div>${sheet?masterSheet(actual):odds?winPage(actual):scenarioPage(actual)}`:`<div class="panel empty"><h2>No submitted cards yet</h2><p>Active entries appear when the server accepts them.</p><button class="outline space" ${leagueAccess(l.panel,'demo')}>Try a sample league</button></div>`}
 </section>`;
}
function gameTitle(g){return g.round==='First round'?g.title+' · '+g.city.split(',')[0]:g.title}
function sheetRows(actual){
 return [actual.find(r=>r.num===league.focus),...actual.filter(r=>r.num!==league.focus)];
}
function masterSheet(actual){
 const list=sheetRows(actual),l=league;
 const included=games.filter(g=>l.scope==='cfp'?g.round:l.scope==='open'?g.id>1&&!l.winners[g.id]:
  l.scope==='split'?new Set(actual.map(r=>r.picks[g.id]||'')).size>1:true);
 const cell=(g,e)=>{
  const pick=e.picks[g.id],w=l.winners[g.id],floor=g.id<=3;
  if(w==='VOID')return '<td class="cell-muted">Void</td>';
  if(!pick)return '<td class="cell-muted">'+(floor?'+1 bonus':'Missed')+'</td>';
  const hit=w===pick, label=w?(hit?'✓ +'+poolLeague.earns(e,g,w):'× '+(floor?'+1':'0')):(floor?'+1 base':'');
  return `<td class="${w?hit?'cell-right':'cell-wrong':''}">${esc(pick)}${label?'<small>'+label+'</small>':''}</td>`;
 };
 return `<div class="sheet-key"><span><b>✓</b> Correct</span><span><b>×</b> Incorrect</span><span>Scroll across for more entries. Tracked player first.</span></div>
 <div class="league-scroll" tabindex="0" role="region" aria-label="All submitted picks by game"><table class="league-table"><thead><tr>
 <th scope="col">Game<small>Official result</small></th>
 ${list.map(e=>`<th scope="col">${esc(rowName(e))}<small>#${e.rank} · ${e.points} pts</small>${l.source==='admin'?'<small>'+({private:'Private picks',name:'Name shared',number:'Number only'}[e.sharing])+'</small>':''}</th>`).join('')}</tr></thead>
 <tbody>${included.map(g=>`<tr><th scope="row">${g.id}. ${esc(gameTitle(g))}<small>${esc(l.winners[g.id]|| (g.id===1?'Automatic bonus':dateText(kickoff(g),{month:'short',day:'numeric'})+' · Pending'))}</small></th>
 ${list.map(e=>cell(g,e)).join('')}</tr>`).join('')}
 ${!included.length?'<tr><td colspan="'+(1+list.length)+'">No games match this filter.</td></tr>':''}
 <tr><th scope="row">Title total<small>${l.total??'Tiebreaker'}</small></th>${list.map(e=>'<td>'+e.tie+'</td>').join('')}</tr>
 </tbody></table></div>`;
}
function leagueCSV(){
 if(!league||league.source!=='admin'||!adminKey)return;
 const list=sheetRows(poolLeague.rank(league.rows,league.winners,league.total));
 download([['Game','Date ET','Official result',...list.map(rowName)],['Points','','',...list.map(r=>r.points)],
  ...games.map(g=>[g.id+' '+gameTitle(g),g.day,league.winners[g.id],...list.map(e=>e.picks[g.id]||(g.id<=3?'Bonus':'Missed'))]),
  ['Title total','',league.total,...list.map(e=>e.tie)]],'Heembrock-Cup-private-master');
}

function scenarioPage(actual){
 const l=league,scores=trialWinners(),total=trialTotal();
 const ranking=poolLeague.rank(l.rows,scores,total),me=ranking.find(e=>e.num===l.focus);
 const path=poolLeague.path(l.rows,l.focus,scores,total);
 const partial=l.field>l.rows.length;
 const open=games.slice(1).filter(g=>!l.winners[g.id]);
 const remaining=open.filter(g=>!scores[g.id]).length;
 const pending=remaining>0||(!hasTie(total)&&scores[48]!=='VOID');
 const alone=partial&&l.rows.length===1;
 const status=alone?'No visible rivals':path.best?.alone?(pending?'Can win outright':'Wins outright'):
  path.best?(pending?'Can share first':'Shares first'):
  path.truncated?'More results needed':pending?'No path to first':'Finished outside first';
 const outcome=g=>{
  const teams=sides(g,scores),pick=me.picks[g.id];
  return `<div class="trial-game">
   <div class="trial-title"><b>${g.id}. ${esc(gameTitle(g))}</b><span>${dateText(kickoff(g),{month:'short',day:'numeric'})}</span></div>
   <div class="trial-teams">${teams.map((team,k)=>`<button data-trial="${g.id}" data-team="${k}" aria-pressed="${!!team&&l.trial[g.id]===team}" ${teams.every(Boolean)?'':'disabled'}>${team?esc(team):'Winner of #'+g.sides[k]}${team&&team===pick?'<span aria-label="Tracked pick">★</span>':''}</button>`).join('')}</div>
   ${!teams.every(Boolean)?'<small>Choose earlier playoff winners first.</small>':pick&&!teams.includes(pick)?'<small>Tracked pick eliminated · '+esc(pick)+'</small>':''}
  </div>`;
 };
 return `<div class="scenario-grid">
 <aside class="trial-summary">
 <div class="path-card">
 <div class="trial-title"><b>${esc(rowName(me))}</b><span>${partial?'Displayed entries only':'All active entries'}</span></div>
 <h2 aria-live="polite">${status}</h2>
 <div class="trial-stat"><div><b>#${me.rank}</b>Scenario rank</div><div><b>${me.points}</b>Points</div><div><b>${me.ceiling}</b>Max points</div></div>
 ${!alone&&path.best&&pending?'<button class="solid wide" data-action="winningPath">Show '+(path.best.alone?'winning':'first-place tie')+' path</button>':''}
 <p>${alone?'You can try results to see your points. No other player has shared a card.':path.truncated?'Search limit reached. Choose more results to narrow the possibilities.':pending?'Assumes remaining games are played.'+(!hasTie(total)&&scores[48]!=='VOID'?' A path may use the tracked player’s exact title total.':''):'All outcomes are set.'} ${partial&&!alone?'Hidden cards can change who wins.':''}</p>
 </div>
 <div class="projection">
 <h3>Projected standings</h3>
 <div class="project-scroll" tabindex="0" role="region" aria-label="Projected standings"><table>
 <thead><tr><th>Player</th><th>Now</th><th>Trial</th><th>Pts</th><th>Max</th><th>Gap</th></tr></thead>
 <tbody>${ranking.map(e=>`<tr class="${e.num===me.num?'tracked':''}"><td>${esc(rowName(e))}</td><td>#${actual.find(a=>a.num===e.num).rank}</td><td><b>#${e.rank}</b></td><td>${e.points}</td><td>${e.ceiling}</td><td>${e.gap??'–'}</td></tr>`).join('')}</tbody>
 </table></div>
 <p>Now and Trial show rank. Gap is the distance from the title total. Equal gaps share a place on equal points.</p>
 </div>
 </aside>
 <div class="trial-list">
 <h2>Pick the results</h2>
 <p>${remaining} undecided · ${Object.keys(l.trial).length} simulated. Official results stay fixed. Select a winner again to undo. ★ marks the tracked player’s pick.</p>
 ${l.winners[48]==='VOID'?'<p>Title game void. No tiebreaker.</p>':hasTie(l.total)?'<p>Official title total · '+l.total+'</p>':
 `<form id="trialTie"><label class="field">Championship total (optional)<input id="leagueTotal" name="trialPoints" type="number" min="0" max="300" step="1" inputmode="numeric" placeholder="Combined points" value="${l.guess??''}"></label><button class="outline">Apply</button></form>`}
 <div class="trial-progress"><b>#${me.rank} · ${me.points} pts</b><span>${status}${partial&&!alone?' · visible only':''}</span><button class="txtlink" data-action="resetTrial">Reset</button></div>
 ${open.map(outcome).join('')||'<p class="space">All games have official results.</p>'}
 </div></div>`;
}
function repaintLeague(selector){
 render();
 if(selector)main.querySelector(selector)?.focus({preventScroll:true});
}
function chooseTrial(id,k){
 if(!league||league.panel!=='whatif'||league.winners[id]||id<=1||!games[id-1])return;
 const opts=sides(games[id-1],trialWinners()),t=opts[k];
 if(!t||!opts.every(Boolean))return;
 const merged=cleanPicks({...trialWinners(),[id]:league.trial[id]===t?'':t},true);
 league.trial=Object.fromEntries(Object.entries(merged).filter(([i])=>!league.winners[i]));
 repaintLeague('[data-trial="'+id+'"][data-team="'+k+'"]');
}
function showWinningPath(){
 if(!league||league.panel!=='whatif')return;
 const {best}=poolLeague.path(league.rows,league.focus,trialWinners(),trialTotal());
 if(!best)return;
 league.trial=Object.fromEntries(Object.entries(best.winners).filter(([i])=>!league.winners[i]));
 if(!hasTie(league.total))league.guess=best.total;
 repaintLeague();
 toast('One possible finish applied. Reset to return to official results.');
}
