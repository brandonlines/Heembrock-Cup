'use strict';
// The server owns the saved revision. Local pending changes survive a reload.
// Only a card holder sees a draft. The public standings never request it.
let saving=null, saveTimer, saveIssue='', conflict=null, dirtyCount=0, savedStamp=null;
let contactVerified=false, reminders=false, mailState={}, checkingDraft=false;
const canSync=()=>!!(API&&key&&connected&&publicData.syncDrafts&&!sealed&&!excluded&&!closed());
const hasChanges=()=>count()>0||hasTie(card.tie);
const sameDraft=d=>JSON.stringify(card.picks)===JSON.stringify(d?.picks||{})&&(card.tie??null)===(d?.tie??null);
function resetCloud(){
 clearTimeout(saveTimer);conflict=null;saveIssue='';savedStamp=null;dirtyCount=0;
 contactVerified=false;reminders=false;mailState={};
}
function loadDraft(r,force=false){
 if(!Number.isInteger(r.revision)||r.entry||r.excluded||sealed)return;
 const d=r.draft;
 const pending=card.pending||(card.revision==null&&hasChanges());
 if(!force&&pending&&!sameDraft(d)){
  if(r.revision!==(card.revision??0)){
   conflict=r;clearTimeout(saveTimer);return;
  }
  card.revision=r.revision;card.pending=true;scheduleSave();return;
 }
 if(!force&&card.revision!=null&&r.revision<card.revision)return;
 card.picks=d?.picks||{};card.tie=d?.tie??null;card.revision=r.revision;
 card.pending=false;conflict=null;saveIssue='';savedStamp=d?.stamp||null;
 normalize();
}
function scheduleSave(){
 clearTimeout(saveTimer);
 if(canSync()&&!conflict)saveTimer=setTimeout(()=>saveChanges(),480);
}
function changedDraft(){
 if(API&&key&&!sealed){
  card.pending=true;dirtyCount++;saveIssue='';scheduleSave();
 }
 persist();
}
function syncMessage(){
 if(locked()||!key||!API)return '';
 if(conflict)return '<button class="txtlink" data-action="resolve">Two drafts · compare and choose</button>';
 if(saveIssue)return '<button class="txtlink" data-action="syncNow">Unsynced · retry save</button>';
 if(!canSync())return excluded?'Entry excluded':closed()?'Entries closed':!connected?'Offline · saved locally':!storageOK?'Keep this tab open':'Draft autosaves on this device';
 if(saving||card.pending)return 'Saving draft…';
 return savedStamp?'Synced · '+esc(dateText(savedStamp,{hour:'numeric',minute:'2-digit'}))+' ET':'Saves across devices';
}
function paintSync(){
 if(section!=='picks'||!key||sealed)return;
 const message=syncMessage();
 for(const id of ['#draftState','#smallState']){
  const el=$(id);if(el)el.innerHTML=message;
 }
}
async function saveChanges(){
 clearTimeout(saveTimer);
 if(saving)return saving;
 if(!canSync()||conflict||!card.pending)return;
 const privateKey=key;
 saving=(async()=>{
  while(privateKey===key&&canSync()&&card.pending&&!conflict){
   normalize();
   const generation=dirtyCount;
   try{
    const r=await api('draft',{key,picks:card.picks,tie:card.tie,revision:card.revision??0});
    if(privateKey!==key||sealed)return;
    if(r.entry||r.excluded){receive(r);render();if(modal.open)review();return}
    if(r.conflict&&!sameDraft(r.draft)){
     conflict=r;persist();toast('Another device saved changes. Compare drafts before submitting.');return;
    }
    if(!Number.isInteger(r.revision))throw Error('Cannot sync this card.');
    card.revision=r.revision;savedStamp=r.draft?.stamp;saveIssue='';
    card.pending=generation!==dirtyCount;persist();
   }catch(e){
    if(privateKey===key)saveIssue=e.message||'Unable to save.';
    return;
   }
  }
 })();
 paintSync();
 try{await saving}finally{saving=null;paintSync()}
}
async function flushDraft(){
 if(!API||!key||sealed||excluded||closed()||!publicData.syncDrafts)return true;
 if(saving)await saving;
 if(canSync()&&card.pending&&!conflict)await saveChanges();
 if(conflict){compareDrafts();return false}
 if(sealed){render();review();return false}
 if(card.pending||saveIssue)throw Error('This draft has not synced. Check the connection and retry before submitting.');
 return true;
}
function compareDrafts(){
 if(!conflict)return;
 const other=conflict.draft||{};
 const changes=games.filter(g=>card.picks[g.id]!==other.picks?.[g.id])
  .map(g=>[g.id+'. '+g.title,card.picks[g.id],other.picks?.[g.id]]);
 if(card.tie!==other.tie)changes.push(['Tiebreaker',card.tie,other.tie]);
 show('Which draft should we keep?',`<p>Another device saved this card${other.stamp?' on '+stampText(other.stamp):''}. Your choices differ below. Choosing a draft replaces the other version. Neither option submits your picks.</p>
 <div class="tablebox"><table><thead><tr><th>Game</th><th>Here</th><th>Saved</th></tr></thead><tbody>
 ${changes.map(fields=>'<tr>'+fields.map(x=>'<td>'+esc(x??'—')+'</td>').join('')+'</tr>').join('')}
 </tbody></table></div>
 <button class="solid wide space" data-action="takeRemote">Use saved draft</button>
 <button class="outline wide space" data-action="takeLocal">Keep this device’s draft</button>
 <button class="quiet wide" data-action="close">Decide later</button>`);
}
async function resolveDraft(local){
 if(!conflict)return;
 const remote=conflict;conflict=null;
 if(local){card.revision=remote.revision;changedDraft();await saveChanges()}
 else{loadDraft(remote,true);persist()}
 modal.close();render();if(conflict)compareDrafts();
}
async function refreshPrivate(){
 if(!canSync()||saving||checkingDraft||busy||modal.open||conflict||section!=='picks')return;
 if(card.pending)return saveChanges();
 const prevKey=key,version=card.revision;
 checkingDraft=true;
 try{
  const r=await api('me',{key});
  if(key!==prevKey||busy||modal.open||saving||card.pending||sealed||section!=='picks'||version!==card.revision)return;
  const update=r.entry||r.excluded||r.revision!==version;
  receive(r);if(update){render();toast(r.entry?'Submitted on another device.':'Card updated.')}
 }catch{ /* Local edits still use revision checks on the next save. */ }
 finally{checkingDraft=false}
}
async function refreshBoard(){
 if(!API||section!=='standings'||busy||modal.open||document.hidden)return;
 const active=key;
 try{
  const r=await api('public',{key});
  if(section==='standings'&&active===key&&!busy&&!modal.open){publicData=r;connected=true;offlineError=false;boardPage()}
 }catch{const el=$('#boardAge');if(el)el.textContent='Refresh failed · showing the last available scores'}
}
function liveUpdates(){
 window.addEventListener('online',()=>{if(!connected)sync();else refreshPrivate()});
 window.addEventListener('pagehide',()=>{if(card.pending)saveChanges()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(card.pending)saveChanges()}
  else{refreshPrivate();refreshBoard();refreshLeague(true)}
 });
 setInterval(()=>{if(!document.hidden){refreshPrivate();refreshBoard();refreshLeague(true)}},60000);
}
function mailNotice(kind){
 if(!publicData.mailEnabled||!contactVerified)return '';
 const state=mailState[kind];
 return ({pending:'Email queued for your verified address.',accepted:'Email accepted by the mail service. Check your inbox and spam folder.',failed:'Email failed. Save this copy and contact the commissioner.',cancelled:'Email cancelled. Save this copy.'})[state]||'';
}
function mailOption(checked){
 return `<label class="line space"><input type="checkbox" name="reminders" ${checked?'checked':''}>Remind me by email if I haven’t submitted with 24 hours left</label>`;
}
function scoreLine(g){
 const d=publicData.details?.[g.id];
 return d&&d.winner===publicData.winners[g.id] ? esc(d.a)+' '+d.x+' – '+d.y+' '+esc(d.b):esc(publicData.winners[g.id]);
}
function automationPanel(d){
 const a=d.automation;
 if(!a?.installed){
  const file=a?'automation':'setup';
  return `<div class="panel"><h2>Email &amp; automatic scores</h2><p class="space">${a?'Draft sync is available. Add the private mail and score jobs to activate automation.':'Use the latest database setup to enable draft sync first.'}</p><a class="minor" href="https://github.com/brandonlines/Heembrock-Cup/blob/main/supabase/${file}.sql" target="_blank" rel="noreferrer">Open ${file}.sql on GitHub</a></div>`;
 }
 const s=a.status||{},ready=s.keyReady;
 return `<div class="panel"><div class="between"><h2>Email &amp; automatic scores</h2><button class="txtlink" data-action="reloadAdmin">Refresh</button></div>
 <div class="deliveryStats">${[[a.pending,'Queued'],[a.accepted,'Accepted'],[a.failed,'Failed']].map(([n,label])=>'<div><b>'+n+'</b><span>'+label+'</span></div>').join('')}</div>
 <form id="automation">
 <label class="line space"><input type="checkbox" name="mail" ${a.mail?'checked':''} ${!ready&&!a.mail?'disabled':''}>Email private links, locked picks and requested reminders</label>
 <p class="space">${ready?'Resend key detected. Only verified contacts receive mail. Accepted means Resend accepted the email. Check delivery in Resend.':'Add heembrock_resend_key in Supabase Vault, wait one minute, then refresh.'}</p>
 ${s.mailCheck?'<small>Last worker check · '+stampText(s.mailCheck)+'</small>':''}
 ${d.access.enabled?`<label class="line space"><input type="checkbox" name="verify" ${d.access.verify?'checked':''}>Require email verification for new players with the current code</label><p>Test verification first. This keeps the current shared code.</p>`:''}
 <label class="line space"><input type="checkbox" name="scores" ${a.scores?'checked':''}>Import final scores from ESPN every 10 minutes during games</label>
 <p class="space">Only matching final results fill pending games. Manual changes take priority, including results you clear. Review missing finals under Game results.</p>
 ${s.scoreCheck?'<p class="space">'+(s.feedError?'Feed unavailable · review manually':'Last check')+' · '+stampText(s.scoreCheck)+'</p>':''}
 ${Object.keys(a.holds).length?'<p class="space">Manual games · '+Object.keys(a.holds).join(', ')+'</p>':''}
 <button class="solid space">Save automation settings</button></form></div>`;
}

// An opaque archive ID represents an explicit commissioner match. Initials
// alone are never identity evidence, even when they appear once in a season.
function careerRows(all,includeProvisional=false){
 const players=new Map();
 for(const [year,season] of Object.entries(all)){
  if(!season.final&&!includeProvisional)continue;
  let place=0,prev;
  season.rows.forEach(([name,points,ref],i)=>{
   if(points!==prev)place=i+1;prev=points;
   const id=ref||year+'-'+i;
   const row=players.get(id)||{name,points:0,best:0,titles:0,years:[],places:[]};
   row.points+=points;row.best=Math.max(row.best,points);
   if(season.final&&place===1)row.titles++;
   row.years.push(year+(season.final?'':'*'));row.places.push(place);players.set(id,row);
  });
 }
 const list=[...players.values()].sort((a,b)=>b.points-a.points||b.titles-a.titles||b.best-a.best);
 let prev='',rank;
 list.forEach((r,i)=>{
  const score=[r.points,r.titles,r.best].join('/');
  if(score!==prev)rank=i+1;prev=score;r.rank=rank;
  r.average=(r.points/r.years.length).toFixed(1);
 });
 return list;
}
let includeProvisional=false;
function careerPanel(all){
 const list=careerRows(all,includeProvisional);
 return `<div class="panel"><div class="between"><h2>All-time rankings</h2><span class="status neutral">${includeProvisional?'Includes provisional':'Final seasons'}</span></div>
 <p class="space">Ranked by total points, then titles and highest season score. Repeated initials stay separate unless the commissioner confirms a match. Only final seasons award titles.</p>
 <label class="line space"><input id="provisional" type="checkbox" ${includeProvisional?'checked':''}>Include unfinished seasons marked *</label>
 <div class="tablebox"><table class="careers"><thead><tr><th aria-label="Place">#</th><th>Player</th><th>Titles</th><th>Best</th><th>Avg.</th><th>Points</th></tr></thead>
 <tbody>${list.map(r=>`<tr class="${r.rank===1?'leader':''}"><td>${r.rank}</td><td><b>${esc(r.name)}</b><small>${r.years.join(' · ')}</small></td><td>${r.titles}</td><td>${r.best}</td><td>${r.average}</td><td>${r.points}</td></tr>`).join('')}</tbody></table></div>
 ${list.length?'':'<p class="space">No completed seasons yet.</p>'}</div>`;
}
function seasonStats(rows){
 if(!rows?.length)return '';
 return '<div class="deliveryStats">'+[[rows.length,'Players'],[rows[0].points,'High score'],[(rows.reduce((n,r)=>n+r.points,0)/rows.length).toFixed(1),'Average']].map(([x,l])=>'<div><b>'+x+'</b><span>'+l+'</span></div>').join('')+'</div>';
}
