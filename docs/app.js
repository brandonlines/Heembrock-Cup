'use strict';
// Shared registration uses the public RPC and, if enabled, Supabase email OTP.
const API = SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY
 ? SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/rpc/heembrock' : '';
const invalidConfig = !!(SUPABASE_URL||SUPABASE_PUBLISHABLE_KEY)&&(
 !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(SUPABASE_URL) ||
 !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(SUPABASE_PUBLISHABLE_KEY));
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const symbols={
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
 lock:'M6 10h12a2 2 0 0 1 2 2v8H4v-8a2 2 0 0 1 2-2Zm1 0V7a5 5 0 0 1 10 0v3m-5 4v2',
 calendar:'M3 6h18v15H3zM7 3v5m10-5v5M3 11h18M7 15h1m3 0h1m3 0h1M7 18h1m3 0h1',
 down:'m6 9 6 6 6-6',right:'M5 12h14m-6-6 6 6-6 6',check:'m4 12 5 5L20 6',close:'M6 6l12 12M18 6 6 18',
 cup:'M6 4h12v4q0 7-6 8-6-1-6-8V4Zm0 2H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v4m-4 1h8',
 ball:'M3 21Q0 1 21 3q2 20-18 18Zm6-6 6-6m-7 4 3 3m-1-5 3 3m-1-5 3 3M4 12l8 8m0-16 8 8',
 target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-4 0a5 5 0 1 1-10 0 5 5 0 1 1 10 0Zm-5 0h.01',
 cloud:'M6 17a5 5 0 1 1 0-10 7 7 0 0 1 13 3 4 4 0 1 1 0 8M8 16l3 3 5-6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 pin:'M19 10q0 5-7 12-7-7-7-12a7 7 0 1 1 14 0Zm-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
 list:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
 file:'M5 3h9l5 5v13H5ZM14 3v6h5M8 13h8M8 17h5'
};
function icon(k,n=18){return `<svg width="${n}" height="${n}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="${k==='check'?3:1.85}" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${symbols[k]}"/></svg>`}
function lettering(){
 const letters={
 B:'M0 0H41L51 10V31L44 38L52 46V70L42 80H0ZM17 15V31H34V15ZM17 46V65H35V46Z',
 O:'M10 0H44L54 10V70L44 80H10L0 70V10ZM18 16V64H36V16Z',
 W:'M0 0H18L24 51L33 8H48L57 51L63 0H81L67 80H48L40 43L32 80H13Z',
 L:'M0 0H18V64H46V80H0Z',P:'M0 0H42L52 10V42L42 52H18V80H0ZM18 16V36H34V16Z',
 I:'M0 0H27V13H22V67H27V80H0V67H5V13H0Z',
 C:'M10 0H43L53 10V30H35V16H18V64H35V50H53V70L43 80H10L0 70V10Z',
 K:'M0 0H18V31L36 0H56L32 39L57 80H36L18 48V80H0Z',
 "'":'M0 0H16V15L6 26H0L5 15H0Z',
 E:'M0 0H48V16H18V31H44V47H18V64H48V80H0Z',
 M:'M0 0H20L33 33L46 0H66V80H49V33L36 62H30L17 33V80H0Z'
 };
 let x=0;
 const p=[..."BOWL PICK'EM"].map((c,i)=>{let s=c===' '?'':`<path transform="translate(${x})" d="${letters[c]}"/>`;x+=[52,54,81,46,15,52,27,53,57,16,48,66][i]+6;return s}).join('');
 return `<svg viewBox="0 0 ${x+8} 83" role="img" aria-label="Bowl Pick’em"><g fill-rule="evenodd" transform="translate(11 1) skewX(-8)" fill="#fff7dc">${p}</g></svg>`;
}
// Original team monograms in school colours, in schedule order.
const colors=`SC 782438 ffffff
PV 49246d f5bf45
KS 202121 f7c947
TU 1246a2 fcc747
NT 007a48 ffffff
UB 2057bf ffffff
FS c5283e ffffff
SA 102c50 ed3043
UC 0e2744 ffffff
FA 12365b ed243c
A 9c1835 ffffff
C 222222 ef2939
IU 931d25 ffffff
Y 173c75 ffffff
I 151818 ffc638
T f97b0a ffffff
BS 174393 f78538
TX bb570a ffffff
TT 1b1c1a e8323b
U 136541 ff803c
A 232421 fddd43
MT 1c569c ffffff
W 49312c eabb43
TX 692034 e9c486
M c82f3c ffffff
UD 135295 f6c642
UT 123566 ffd05b
GS 183352 ffffff
AS 892047 ffcd53
W 432372 e0bf77
JS c32a42 ffffff
UL b81d35 ffffff
UT 122b56 f87b36
AF 22559e ffffff
S 9a1c2b ffffff
OS 1f2222 f87738
LU 183359 f44452
NM b9263a ffffff
W 52331c ffc431
T 157754 ffffff
LV ca243a ffffff
SD 201e20 ff384b
V 1d3453 f68138
N 552a85 ffffff
P 124a9a ffc945
JM 47277a e7c87b
NC 75acda 132947
I e35a29 092746
M 17704d ffffff
CM 76263c f2c548
M 881936 ffc54a
CF 262526 e0b868
VT 762335 ff8035
A 2f2c24 f4d89f
D 103ca1 ffffff
A 152e53 ef3244
EC 512771 f0c454
SC 782433 ffffff
C ef6123 ffffff
OS ff7627 141414
UH c51d32 ffffff
O 0c5942 f9ec38
L c22135 ffffff
AU 182e51 f77948
PS 213958 ffffff
K 22489c ffffff
U c8243a ffffff
F 1257b1 ff8233
N d12b37 ffffff
SM c8243a ffffff
LA 4384b5 ffd64e
SC 962331 ffc347
M 173455 f7565e
B 105139 ffd151
M 242527 ffc54a
ND b69752 0b2d52
G c32133 ffffff
WF 211f1c e7ce95
OU a02032 ffffff
W c91d38 ffffff
M 1751a2 ffffff
LT 19469a ffffff
O 14513d ffffff
ND 116045 f9dc3b
IS a91f36 ffd043
LS 522581 f7ca47`.split('\n');
const names=games.flatMap(g=>g.sides).filter(t=>typeof t==='string');
const kits=new Map(names.map((n,i)=>[n,colors[i].split(' ')]));
const ranks=new Map(games.flatMap(g=>g.sides.map((t,i)=>[t,g.ranks[i]])));
function helmet(team){
 const [letters,c,s]=kits.get(team);
 return `<svg class="helmet" viewBox="0 0 64 52" aria-hidden="true"><path fill="#1e302e" d="m7 33 6 8 23 5 6-15 11-2-9-9-30 2Z"/>
 <path fill="#${c}" stroke="#0003" d="M9 39Q-1 32 4 18Q9 2 27 2Q47 1 53 21L53 25 40 26 37 36 38 45 29 46 22 38Z"/>
 <path fill="#${s}" d="M25 2Q45 2 51 20L46 20Q42 5 25 2Z"/>
 <path fill="#fff" opacity=".19" d="M6 21Q11 0 35 5Q17 4 6 21Z"/>
 <text x="22" y="29" fill="#${s}" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="${letters.length>1?15:22}" stroke="#${s}" stroke-width=".45">${letters}</text>
 <circle cx="30" cy="35" r="3.5" fill="#15211b" stroke="white" stroke-width="1"/>
 <g stroke="#4c5555" stroke-width="2.6" stroke-linecap="round" fill="none" stroke-linejoin="round"><path d="M40 25 56 30 59 45 52 49 36 41 37 34 59 37M48 29 49 47M38 40 58 43"/></g><rect fill="#e2e3db" x="35" y="30" width="5" height="8" rx="2"/></svg>`;
}
const modal=$('#modal'),main=$('#main');
let section='picks',filter='all',publicData={board:[],winners:{},cutoff:DEADLINE,archive:{}},offset=0,connected=false,offlineError=false,adminKey='',adminData=null,activeYear=2024,scoreDraft={},totalDraft=null;
let key=new URLSearchParams(location.hash.slice(1)).get('invite')||'';
let storageID=key?'checking':'practice';
const storageKey=()=>SEASON+':'+storageID+':'+API;
let storageOK=true,excluded=false,myLabel='';
const blank=()=>({name:'',email:'',visible:false});
function load(){
 let d={};
 try{d=JSON.parse(localStorage.getItem(storageKey())||'{}')||{}}catch{storageOK=false}
 return {profile:{...blank(),...d.profile},picks:d.picks||{},tie:hasTie(d.tie)?d.tie:null,local:d.local||null,revision:Number.isInteger(d.revision)?d.revision:null,pending:d.pending===true};
}
let card=load(),sealed=null,busy=false;
const locked=()=>!!sealed||(!API&&!!card.local);
const now=()=>API?Date.now()+offset:Math.min(Date.now(),Date.parse(DEADLINE)-60000);
const submittedAt=()=>sealed?.stamp?Date.parse(sealed.stamp):card.local?Date.parse(card.local):now();
const available=()=>games.filter(g=>openGame(g,submittedAt()));
const closed=()=>!!API&&(publicData.closed||now()>=Date.parse(publicData.cutoff));
const resolvedPicks=()=>({...Object.fromEntries(games.filter(g=>!openGame(g,submittedAt())).map(g=>[g.id,publicData.winners[g.id]])),...card.picks});
const hasBonus=g=>g.id<=3;
const creditLabel=g=>hasBonus(g)?(publicData.winners[g.id]==='VOID'?'Voided':'+1 bonus'):'Kickoff passed';
function normalize(){
 if(locked())return;
 card.picks=eligibleDraft(card.picks,now(),publicData.winners);
}
function conditions(){
 return available().length+'|'+closed();
}
const canPick=()=>!locked()&&!closed()&&!excluded;
const count=()=>Object.keys(card.picks).length;
const missing=()=>available().filter(g=>!card.picks[g.id]);
const complete=()=>missing().length===0&&hasTie(card.tie)&&!!card.picks[48];
const archive=()=>({...ARCHIVE,...publicData.archive});
const dateText=(d,opts={})=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',...opts}).format(new Date(d));
const dateLong=day=>dateText(day+'T12:00:00-05:00',{weekday:'long',month:'long',day:'numeric'});
const timeText=t=>((+t.slice(0,2)%12)||12)+t.slice(2)+(+t.slice(0,2)<12?' AM':' PM');
const cutoffText=()=>dateText(publicData.cutoff,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' ET';
const stampText=t=>dateText(t,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})+' ET';
function persist(){
 try{localStorage.setItem(storageKey(),JSON.stringify(API&&key?{...card,profile:blank()}:card));storageOK=true}catch{storageOK=false}
}
function toast(text){
 const box=$('#toast');box.textContent=text;box.hidden=false;
 clearTimeout(toast.timer);toast.timer=setTimeout(()=>box.hidden=true,4000);
}
function show(title,html){
 modal.innerHTML=`<div class="between modalhead"><h2 id="heading">${title}</h2><button class="close" data-action="close" aria-label="Close">${icon('close')}</button></div><div class="body">${html}<div class="alert" role="alert"></div></div>`;
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
function fail(err){
 const box=(modal.open?modal:main).querySelector('.alert');
 if(box){box.textContent=err.message||err;box.scrollIntoView({block:'nearest'})}else toast(err.message||err);
}
async function api(action,data={},token){
 if(invalidConfig||!API)throw Error('Check the Supabase project URL and publishable key.');
 const res=await fetch(API,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
  headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,...(token?{Authorization:'Bearer '+token}:{})},
  keepalive:action==='draft',body:JSON.stringify({payload:{...data,season:SEASON,action}}),signal:AbortSignal.timeout(18000)});
 const r=await res.json();
 if(!res.ok||!r||r.error)throw Error(r?.error||'The pool is unavailable. Ask the commissioner to verify setup.');
 if(action==='public')offset=r.time-Date.now();
 return r;
}
function receive(r){
 myLabel=r.label||'';excluded=!!r.excluded;leagueMode=r.leagueMode||'private';
 contactVerified=!!r.verified;reminders=!!r.reminders;mailState=r.mail||{};
 if(r.entry){sealed=r.entry;card={profile:blank(),picks:sealed.picks,tie:sealed.tie};conflict=null;clearTimeout(saveTimer)}
 else loadDraft(r);
 if('profile' in r)card.profile=r.profile||blank();
 persist();
}
async function sync(){
 if(invalidConfig){offlineError=true;render();return}
 if(!API)return;
 try{
  publicData=await api('public',{key});offset=publicData.time-Date.now();connected=true;offlineError=false;
  if(key){if(saving)await saving;receive(await api('me',{key}))}
 }catch(e){connected=false;offlineError=true;toast(e.message)}
 render();
}
function go(page){
 if(page!=='league')league=null;
 section=page;modal.close();render();window.scrollTo(0,0)}
const viewKey='heembrock:simple';
let simple=false,stepId=null;
try{simple=localStorage.getItem(viewKey)==='yes'}catch{}
if(new URLSearchParams(location.search).get('simple')==='1'){
 simple=true;
 try{localStorage.setItem(viewKey,'yes')}catch{}
}
function simpleSheet(){
 const warn=offlineError?'<div class="callout warn">Could not check your card. <button class="txtlink" data-action="retry">Try again</button></div>':'';
 const mine=publicData.mine;
 const top=excluded?'<div class="callout warn">Your entry is excluded. Please contact the commissioner.</div>':warn;
 const join=API&&!key?`<div class="easy-join">${!closed()?'<button class="solid" data-action="join">Join with a code</button>':''}<button class="outline" data-action="link">Open my private link</button></div>`:'';
 const list=available(),left=missing();
 const write=html=>main.innerHTML='<section class="easy-page">'+top+html+'</section>';
 if(API&&key&&!connected&&!locked())return write(offlineError?'':'<h1>Opening your card…</h1>');
 if(locked()||!canPick()){
  const status=sealed?'Picks submitted':locked()?'Practice card saved':excluded?'Entry excluded':'Entries closed';
  const scores=games.filter(g=>publicData.winners[g.id]);
  const remaining=games.filter(g=>!publicData.winners[g.id]);
  const group=(title,items)=>items.length?`<h2 id="${title==='Results'?'easyResults':'easyUpcoming'}" tabindex="-1">${title}</h2>${items.map(g=>{
   const w=publicData.winners[g.id],pick=card.picks[g.id];
   const earned=points(g,submittedAt(),pick,w);
   return `<article class="easy-result"><p>${esc(dateText(kickoff(g),{month:'short',day:'numeric'}))} · ${esc(g.title)}${g.round==='First round'?' · '+esc(g.city):''}</p>
    <b>${g.id===1?'Automatic bonus':pick?'You picked '+esc(pick):'No pick'}</b>
    <div>${w?(w==='VOID'?'Game voided':esc(w)+' won')+(sealed?' · '+earned+' point'+(earned===1?'':'s'):''):timeText(g.time)+' ET'}</div></article>`;
  }).join('')}`:'';
  return write(`<h1>${status}</h1>${sealed?'<p>Your picks are locked. You’re all set.</p>':''}${join}
   ${mine?'<h2>Place '+mine.rank+' of '+mine.field+' · '+mine.points+' points</h2>':''}
   <div class="easy-join">${locked()?'<button class="outline" data-action="review">View receipt</button>':''}<button class="solid" data-page="standings">See standings</button></div>
   ${(key||locked())&&scores.length&&remaining.length?'<button class="txtlink" data-action="easyResults">Jump to results ↓</button>':''}
   ${key||locked()?(hasTie(card.tie)?'<p>Championship total · '+card.tie+' points</p>':'')+group('Games to come',remaining)+group('Results',scores.reverse()):'<p>Already entered? Use your private link to open your picks.</p>'}`);
 }
 const current=list.find(g=>g.id===stepId)||left[0]||list.at(-1);
 stepId=current?.id;
 const n=list.indexOf(current),pick=current&&card.picks[current.id];
 const title=left.length?'Pick a winner':!hasTie(card.tie)?'One last question':'Ready to review';
 const next=left.length?(pick?'next':'skip'):hasTie(card.tie)?'review':'tie';
 const follow=left.length?(pick?'Next game':'Skip for now'):hasTie(card.tie)?'Review picks':'Enter total points';
 write(`<div class="easy-top"><h1>${title}</h1><strong>${count()} of ${list.length} picked</strong></div>
 <progress max="${list.length||1}" value="${count()}" aria-label="Picks made"></progress>
 <p>${API?'Submit by '+esc(cutoffText()):'Practice only. No picks will be sent.'}</p>
 ${join}
 ${API&&!key?'<p>Join before submitting. You can start picking now.</p>':''}
 ${!left.length?'<p>'+(hasTie(card.tie)?'Check your picks before submitting.':'Guess the total points both teams will score in the championship.')+'</p>':''}
 ${current?`<div class="easy-game"><p>${esc(dateLong(current.day))}</p>${matchup(current)}
 <div class="easy-choice" role="status">${pick?'Your pick · '+esc(pick):'Tap a team to pick it.'}</div></div>`:''}
 <div class="easy-join">${n>0?'<button class="outline" data-jump="'+list[n-1].id+'">Previous</button>':''}
 <button class="${pick||!left.length?'solid':'outline'}" data-action="${next}">${follow}</button></div>
 <p id="draftState" role="status">${syncMessage()||(!storageOK?'Keep this tab open.':'')}</p>
 ${left.length?'<button class="txtlink" data-action="review">Review all picks</button>':''}`);
}
function render(){
 document.documentElement?.classList.toggle('simple',simple);
 const change=$('#viewMode');
 change.textContent=simple?'Full view':'Simple view';
 change.setAttribute?.('aria-label',simple?'Full view':'Simple view');
 $('#viewHelp').textContent=simple?'Show all games and features':'Larger text · One game at a time';
 $('#viewBar').hidden=section==='admin';

 if(section!=='day')window.cupDayLive?.leave();
 normalize();
 $('nav').innerHTML=Object.entries(simple?{picks:'My picks',standings:'Standings',rules:'Rules'}:{picks:'Pick sheet',...(window.cupDayLive?.allowed()?{day:'Game Day'}:{}),standings:'Standings',history:'History',rules:'Rules'}).map(([id,label])=>`<button ${id==='day'?'data-club="open"':'data-page="'+id+'"'} ${(id===section||section==='league'&&id==='standings'&&league?.source!=='admin')?'class="on" aria-current="page"':''}>${label}</button>`).join('');
 $('#profile').innerHTML=icon('user',17)+'<span>'+esc(API&&!key?'Join pool':simple?'Profile':card.profile.name||'My profile')+'</span>';
 $('#profile').classList.toggle('join-cta',!!API&&!key);
 $('#mode').textContent=API?(connected?'Online pool':offlineError?'Check connection':'Connecting…'):'Preview mode';
 $('#mobile').innerHTML='';
 if(section==='picks')sheet();
 if(section==='history')historyPage();
 if(section==='rules')rulesPage();
 if(section==='standings')boardPage();
 if(section==='league')leaguePage();
 if(section==='day')window.cupDayLive.paint();
 if(section==='admin')adminPage();
 else if(adminKey&&adminData)main.insertAdjacentHTML('afterbegin',`<div class="admin-strip"><span>${icon('cup',16)} Commissioner signed in</span><div class="flex"><button class="txtlink" data-action="admin">Manage pool</button><button data-action="logout">Sign out</button></div></div>`);
}
function sheet(){
 if(simple)return simpleSheet();
 const badge=locked()?(sealed?'Entry submitted':'Preview card saved'):closed()?'Entries closed':('Picks lock '+cutoffText());
 main.innerHTML=`<section class="hero"><div class="heroText"><div class="kicker">2026–27 College Football</div><h1>${lettering()}</h1><p>48 games. Straight-up picks. Early bonuses.</p><div class="deadline">${icon('lock',16)}${badge}${!API?'<span class="previewTag">Preview</span>':''}</div></div></section>
 ${offlineError?'<div class="callout warn under">Could not verify this card. Check your invitation and connection. <button data-action="retry">Retry</button></div>':''}
 ${excluded?'<div class="callout warn under">This card has been excluded from the pool. Contact the commissioner. You can still view your receipt or delete your profile.</div>':''}
 <div class="layout"><section><div class="toolbar"><div id="filters" class="tabs"></div>
 <label class="jump">${icon('calendar',17)}<span>Jump to date</span>${icon('down',14)}
 <select aria-label="Jump to date" id="day"><option value="">Jump to date</option>${[...new Set(games.map(g=>g.day))].map(d=>`<option value="${d}">${dateLong(d)}</option>`).join('')}<option value="tie">Tiebreaker</option></select></label></div>
 <div id="games"></div></section><aside><div class="panel" id="progress"></div>
 ${!API?`<div class="callout"><b>Preview mode</b><p>Try the full pick sheet on this device. Online entries are off. <button class="txtlink" data-action="setup">How to go live</button></p></div>`:!key?`<div class="callout"><b>Playing in the Cup?</b><p>${closed()?'Open your private card to view your receipt.':publicData.access?.enabled?'Enter the shared code to get your own card.':'You can start your picks here and join when registration opens.'}</p>${closed()?'':'<button class="minor" data-action="join">Join pool '+icon('right',15)+'</button>'}<button class="minor wide" data-action="link">Open a private card</button></div>`:''}
 </aside></div>`;
 refreshList();
}
function progress(){
 const n=count(),pending=available(),total=pending.length,b=pending.filter(g=>!g.round&&card.picks[g.id]).length;
 const bowl=pending.filter(g=>!g.round).length;
 const percent=total?Math.round(n/total*100):0;
 const title=locked()?(sealed?'Submitted':'Saved locally'):closed()?'Closed':'Draft';
 const action=locked()?(sealed?'View receipt':'View saved card'):'Review picks';
 const bar=`<div class="track" role="progressbar" aria-label="Picks completed" aria-valuenow="${n}" aria-valuemin="0" aria-valuemax="${total}"><div style="width:${percent}%"></div></div>`;
 $('#progress').innerHTML=`<div class="between"><h2>Your entry</h2><span class="status ${locked()?'':'neutral'}">${title}</span></div>
 <div class="nums"><strong>${n}</strong> / ${total} picked <em>${percent}%</em></div>${bar}
 <div class="sep"></div>
 ${[['ball','Bowl games',b+' / '+bowl,'bowls'],['cup','CFP games',(n-b)+' / '+(total-bowl),'playoff'],['target','Tiebreaker',hasTie(card.tie)?card.tie+' pts':'Add total','tie'],['user','Profile',card.profile.name?'Edit':API&&!key?'Join pool':'Optional','profile']].map(([sym,name,state,act])=>`<button class="task" data-action="${act}"><span class="line">${icon(sym,18)}${name}</span><b class="row">${state}${['Add total','Optional'].includes(state)?icon('right',15):''}</b></button>`).join('')}
 <button class="solid cta wide" data-action="review">${action} ${icon('right',19)}</button>
 <div class="note">${icon(locked()?'lock':'cloud',16)}${sealed?'Sealed by the commissioner’s server':API&&key?'<span id="draftState" role="status">'+syncMessage()+'</span>':!storageOK?'Storage unavailable. Keep this tab open.':locked()?'Saved on this device only':'Draft autosaves on this device'}</div>`;
 $('#mobile').innerHTML=`<div style="flex:1"><b>${n} / ${total}</b> <span class="muted">${locked()?title:'picked'}</span>${bar}<span id="smallState">${syncMessage()}</span></div><button class="solid" data-action="review">${action}${icon('right',16)}</button>`;
}
function matchup(g){
 const resolved=resolvedPicks(),options=sides(g,resolved),blocked=options.includes(null),need=g.sides.find(x=>typeof x==='number'&&!resolved[x]);
 const eligible=openGame(g,submittedAt());
 const result=publicData.winners[g.id];
 const earned=points(g,submittedAt(),card.picks[g.id],result);
 const bonus=hasBonus(g)&&result!=='VOID';
 const status=bonus?(g.id===1?'1 bonus point':eligible?'Up to 2 points':'1 bonus point'):!eligible?'Closed':'';
 const explanation=bonus?(g.id===1?'Every on-time entry earns one point. No pick needed.':eligible?'One point guaranteed. A correct pick submitted before kickoff earns two.':'Your on-time entry earns one point. The extra point closed at kickoff.'):'';

 const opts=options.map((team,j)=>{
  const t=team||'Winner of game '+g.sides[j],chosen=!!team&&card.picks[g.id]===team;

  return `<button class="team ${!eligible?'past':''} ${!team?'tbd':''} ${chosen?'chosen':''}" aria-pressed="${chosen}" data-pick="${g.id}" data-side="${j}" ${blocked||!canPick()||!eligible?'disabled':''}>${team?helmet(team):icon('lock',17)}<span>${ranks.get(t)?'<small>#'+ranks.get(t)+'</small>':''}${esc(t)}</span>${team&&eligible?`<span class="radio">${chosen?icon('check',14):''}</span>`:''}</button>`;
 });
 return `<article class="game" id="g${g.id}" aria-label="Game ${g.id}, ${esc(g.title)}"><div class="between"><div class="gtitle">${icon('cup',17)}${esc(g.title)}${status?`<span class="${bonus?'tag':'status neutral'}">${status}</span>`:''}${g.round?`<span class="cfp">${g.round==='First round'?'CFP':g.round}</span>`:''}</div>
 <div class="gmeta">${timeText(g.time)} ET<i></i>${esc(g.tv||'TV TBD')}<i></i>${esc(g.city)}</div></div><div class="match">${opts.join('<span class="vs">VS</span>')}</div>
 ${explanation?`<div class="bonus-note">${icon('target',15)}<span>${explanation}</span></div>`:''}
 ${blocked&&eligible?`<button class="minor"  data-jump="${need}">Pick game ${need} first ${icon('right',15)}</button>`:''}
 ${publicData.winners[g.id]?`<div class="muted space">${publicData.winners[g.id]==='VOID'?'Game voided':(publicData.details?.[g.id]?'Final · ':'Winner · ')+scoreLine(g)}${sealed?' · '+earned+' pt'+(earned===1?'':'s'):''}</div>`:''}</article>`;
}
function refreshList(){
 if(simple)return simpleSheet();
 const remaining=games.filter(g=>!publicData.winners[g.id]);
 if((sealed&&filter==='left')||(!sealed&&filter==='remaining'))filter='all';
 const list=filter==='remaining'?remaining:games.filter(g=>filter==='all'||(filter==='playoff'&&g.round)||(filter==='left'&&openGame(g,submittedAt())&&!card.picks[g.id]));
 $('#filters').innerHTML=[['all','All games',48],sealed?['remaining','Remaining',remaining.length]:['left','Unpicked',missing().length],['playoff','CFP',11]].map(([f,label,n])=>`<button data-filter="${f}" aria-pressed="${f===filter}" class="${f===filter?'on':''}">${label}<b>${n}</b></button>`).join('');
 let last='';
 $('#games').innerHTML=list.map(g=>{
  const n=list.filter(x=>x.day===g.day).length;
  const heading=last!==g.day?`<div class="date" id="day${g.day}"><h2>${dateLong(g.day)}</h2><span>${n} game${n>1?'s':''}</span></div>`:'';
  last=g.day;return heading+matchup(g);
 }).join('')+(!list.length?sealed?'<div class="empty space"><h3>All games settled</h3><button class="txtlink" data-filter="all">See all results</button></div>':'<div class="empty space"><h3>All available games picked</h3><button class="txtlink" data-action="review">Review your entry</button></div>':'')+`<div class="panel under" id="tie"><h3>Championship tiebreaker</h3><p class="space">Predict the combined final score of both teams, including overtime. Closest wins.</p><button class="outline space" data-action="tie">${hasTie(card.tie)?card.tie+' points'+(canPick()?' · Edit':''):'Add total points'}</button><button class="solid wide space" data-action="review">${locked()?'View card':'Review picks'} ${icon('right',17)}</button></div>`;
 progress();
 window.cupDay?.sheet();
}
function jump(id){
 if(simple&&/^g[0-9]+$/.test(id))stepId=Number(id.slice(1));
 modal.close();filter='all';if(section!=='picks'){section='picks';render()}else refreshList();
 const el=$('#'+id);window.cupDay?.reveal(el);el?.scrollIntoView({block:'center'});el?.querySelector('button:not([disabled])')?.focus({preventScroll:true});
}
function pick(id,j){
 if(!canPick())return;
 const g=games[id-1],opts=sides(g,resolvedPicks()),t=opts[j];if(!openGame(g,now())||!t||opts.includes(null))return;
 if(simple&&card.picks[id]===t)return;
 const previous=count(),wasPicked=!!card.picks[id],removed=card.picks[id]===t,el=$('#g'+id),top=el.getBoundingClientRect().top;
 card.picks=eligibleDraft({...card.picks,[id]:removed?null:t},now(),publicData.winners);changedDraft();refreshList();
 const reset=previous+(removed?-1:wasPicked?0:1)-count();
 if(reset>0&&g.round&&!removed)toast('Playoff path changed. Check your remaining picks.');
 if(removed&&reset>0)toast('Dependent playoff picks cleared.');
 const updated=$('#g'+id);
 if(updated){window.scrollBy(0,updated.getBoundingClientRect().top-top);updated.querySelectorAll('.team')[j].focus({preventScroll:true})}
}

// The public link never includes a private card fragment or query parameters.
function poolURL(){return location.origin+location.pathname}
function formatCode(code){return code.match(/.{4}/g).join('-')}
function privateLink(){
 return `<label class="field">Your private return link<textarea id="secretLink" readonly rows="3">${esc(poolURL()+'#invite='+key)}</textarea></label>
 <button class="outline wide space" data-action="copy">Copy my private link</button>`;
}
function rememberLink(){
 show('Save your private link',`<div class="callout"><b>${esc(card.profile.name||myLabel)}</b><p>${esc(myLabel)} · ${sealed?'Submitted':'Draft'}</p></div>
 <p class="space">Bookmark this page or save the link below. Anyone with it can access your card. Keep it private and use the main pool link for other players.</p>
 ${privateLink()}<p class="space">${publicData.syncDrafts?'Wait for Synced before switching devices. Open this link to continue your draft or view a locked receipt.':'Draft picks stay in this browser. Your submitted card and receipt are available on any device with this link.'} ${mailNotice('link')}</p>
 <button class="solid wide space" data-action="${complete()||sealed?'review':'close'}">${sealed?'View receipt':complete()?'Review picks':'Go to my picks'} ${icon('right',16)}</button>`);
}
function joinForm(code=''){
 if(key)return profileForm();
 if(!connected)return show('Join the Cup','<p>Connect to the pool to join. Your draft stays on this device.</p><button class="solid wide space" data-action="retryJoin">Try again</button>');
 if(!publicData.access?.enabled||closed())return show('Join the Cup',`<p>${closed()?'Entries are closed.':'The commissioner hasn’t opened shared registration yet. You can start your picks now. Your draft stays in this browser.'}</p>
 <button class="solid wide space" data-action="link">Open a private card</button><button class="quiet wide" data-action="retryJoin">Check again</button>`);
 const verify=publicData.access.verify;
 show('Join the Cup',`<p>Use the shared code from your commissioner. Each player gets a separate card. Family members can use the same email with different names.</p>
 <form id="join">
 <label class="field">Shared access code<input name="code" placeholder="XXXX-XXXX-XXXX-XXXX" autocapitalize="characters" autocomplete="off" spellcheck="false" required maxlength="40" value="${esc(code)}"></label>
 <label class="field">Display name<input name="name" maxlength="36" required autocomplete="nickname" placeholder="First name or nickname"></label>
 <label class="field">Email<input name="email" type="email" maxlength="160" autocomplete="email" placeholder="you@example.com" required></label>
 <label class="line space"><input type="checkbox" name="visible">Show my display name and score in public standings</label>
 <p class="space">Your name and email are visible to the commissioner. You can edit or delete your profile later.${verify?' Supabase will email you a verification code.':''}</p>
 ${verify&&publicData.mailEnabled?'<p class="space">We’ll email a private link when you join and a copy of your picks when you submit. Anyone with this inbox can open your card.</p>'+mailOption(false):''}
 <button class="solid wide space">${verify?'Send verification code':'Create my card'} ${icon('right',16)}</button></form>
 <button class="quiet wide" data-action="link">Already joined? Open my private card</button>`);
}
const emailSubject='Your James Heembrock Cup verification code';
const templateSource='https://github.com/brandonlines/Heembrock-Cup/blob/main/docs/verification-email.html';
const templateFile=(document.currentScript?.src||'app.js').replace(/app\.js(?:\?.*)?$/,'verification-email.html');
function emailSetup(){
 if(!adminKey||!adminData||section!=='admin')return;
 const ref=SUPABASE_URL.match(/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/)?.[1];
 const dashboard='https://supabase.com/dashboard/project/'+(ref||'_')+'/auth/';
 const link=(path,label)=>`<a href="${dashboard+path}" target="_blank" rel="noreferrer">${label}</a>`;
 show('Email setup &amp; test',`
 <p>Check delivery before requiring verification. This test leaves the shared code, your card and the player list unchanged.</p>
 <details><summary>1. Connect a sender</summary>
 <p>In ${link('smtp','Supabase SMTP settings')}, enable custom SMTP. Enter the sender name James Heembrock Cup and the mailbox, host, port and credentials from your sender. Save the settings. Keep the password in Supabase.</p>
 <p>Using <a href="https://resend.com/domains" target="_blank" rel="noreferrer">Resend</a>? Verify a subdomain you control through DNS. The GitHub Pages URL can stay as it is. Use <b>smtp.resend.com</b>, port <b>465</b>, username <b>resend</b> and a domain-restricted sending key as the SMTP password.</p>
 <p>In ${link('providers','Sign In / Providers')}, enable Email, new sign-ups and Confirm email. Check the hourly quota under ${link('rate-limits','Rate Limits')}.</p></details>
 <details><summary>2. Set both email templates</summary>
 <p>In ${link('templates','Email Templates')}, update <b>Confirm sign up</b> and <b>Magic link or OTP</b>. Use the same subject and HTML for each, then save both.</p>
 <label class="field">Subject<input readonly value="${emailSubject}"></label>
 <button class="outline space" data-action="copyEmail">Copy email HTML</button>
 <p>Or open the <a href="${templateSource}" target="_blank" rel="noreferrer">template on GitHub</a> and select Copy raw file.</p></details>
 <form id="testDelivery"><label class="field">3. Your test email<input required type="email" name="email" maxlength="160" autocomplete="off" placeholder="An address outside the Supabase team"></label>
 <p class="space">Use an inbox you control. Sending a code can create a Supabase Auth user. No Cup entry will be created.</p>
 <button class="solid wide space">Send test code ${icon('right',16)}</button></form>`);
}
async function copyEmail(button){
 if(!adminKey||!adminData)return;
 try{
  const r=await fetch(templateFile,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
  const html=await r.text();
  if(!r.ok||!html.includes('{{ .Token }}'))throw Error();
  await navigator.clipboard.writeText(html);
  button.textContent='Email HTML copied';
 }catch{throw Error('Open the template on GitHub and use Copy raw file.')}
}
function authMessage(path,status,code){
 if(code==='email_address_not_authorized')return 'Supabase is restricting delivery to the project team. Ask the commissioner to check custom SMTP.';
 if(code==='email_address_invalid')return 'Check the email address and try again with a working inbox.';
 if(code==='email_provider_disabled'||code==='signup_disabled')return 'Email sign-ups are disabled. Ask the commissioner to check the Supabase email provider and new sign-ups.';
 if(status===429||['over_email_send_rate_limit','over_request_rate_limit'].includes(code))return 'Too many requests. Check for a recent message, then wait before trying again. The commissioner can check the Supabase email rate limit.';
 if(code==='otp_expired'||path==='verify'&&status<500)return 'That code is invalid or expired. Use the most recent email or request a new code.';
 return 'The email service is unavailable. Ask the commissioner to check SMTP settings and Supabase Auth logs.';
}
async function emailAuth(path,body){
 if(invalidConfig||!API)throw Error('Check the Supabase project URL and publishable key.');
 let r;
 try{
  r=await fetch(SUPABASE_URL.replace(/\/$/,'')+'/auth/v1/'+path,{
   method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
   headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},
   body:JSON.stringify(body),signal:AbortSignal.timeout(18000)});
 }catch{throw Error('Could not reach the email service. Check your connection and inbox before trying again.')}
 const result=await r.json().catch(()=>null);
 if(!r.ok)throw Error(authMessage(path,r.status,result?.code));
 return result;
}
async function requestEmailCode(details){
 const testing=details.test===true;
 if(testing&&(!adminKey||!adminData||section!=='admin'))throw Error('Sign in as commissioner to test delivery.');
 const email=testing?details.email:details.profile.email;
 await emailAuth('otp',{email,create_user:true});
 show('Check your email',`<p>Enter the one-time code sent to <b>${esc(email)}</b>. Use the newest message and check your spam folder if needed.</p>
 <form id="verify"><label class="field">Verification code<input name="otp" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></label>
 <button class="solid wide space">${testing?'Verify test code':details.contact?'Verify my email':'Verify and create my card'}</button></form>
 <p class="space">If you need a new code, wait at least a minute before requesting another.</p>
 <div class="flex"><button class="quiet" data-action="resendEmail">Resend code</button><button class="quiet" data-action="${testing?'emailSetup':details.contact?'profile':'join'}">Start over</button></div>`);
 $('#verify').registration=details;
}
async function verifyEmailCode(details,token){
 const testing=details.test===true;
 if(testing&&(!adminKey||!adminData||section!=='admin'))throw Error('Sign in as commissioner to test delivery.');
 const email=testing?details.email:details.profile.email;
 const session=await emailAuth('verify',{email,token:token.trim(),type:'email'});
 if(!session?.access_token||session.user?.email?.toLowerCase()!==email||!session.user.email_confirmed_at)
  throw Error('The email address could not be verified. Start over and check the address.');
 // Never persist Auth tokens. Only registration or a contact verification uses the access token.
 if(details.contact){
  if(!key||email!==card.profile.email.toLowerCase())throw Error('Reopen your saved profile and confirm the address.');
  receive(await api('verifyContact',{key},session.access_token));render();profileForm();toast('Email verified');return;
 }
 if(!testing)return finishJoin(details,session.access_token);
 show('Email test passed',`<p>Supabase verified <b>${esc(email)}</b>. No Cup entry or registration setting changed.</p>
 <p class="space">If this was a new address, run the test again in a minute with the same inbox to check the returning-player template.</p>
 <p class="space">When ready, select Require email verification when creating a shared code. If you’ve shared a code already, run <a href="https://github.com/brandonlines/Heembrock-Cup/blob/main/supabase/enable-email-verification.sql" target="_blank" rel="noreferrer">this SQL update</a> in Supabase to keep it. Replacing a code invalidates the old one.</p>
 <button class="solid wide space" data-action="close">Back to Commissioner</button>
 <button class="quiet wide" data-action="emailSetup">Test another delivery</button>`);
}
async function register(f){
 if(key)throw Error('You already have a card open.');
 const details={code:f.code.trim(),reminders:!!f.reminders,profile:{name:f.name.trim(),email:f.email.trim().toLowerCase(),visible:!!f.visible}};
 if(!details.profile.name||!details.code)throw Error('Enter the shared code and a display name.');
 if(!publicData.access?.verify)return finishJoin(details);
 const check=await api('checkCode',{code:details.code});
 if(!check.verify)throw Error('Registration settings changed. Reload the pool and try again.');
 return requestEmailCode(details);
}
async function finishJoin(details,token){
 const r=await api('join',details,token);
 if(!r.invite)throw Error('The pool could not create a card. Contact the commissioner.');
 await openCard(r.invite,r,true);
 if(card.pending)await saveChanges();
 rememberLink();
}
async function openCard(next,r,newCard=false){
 const carry=!key?card:null,oldKey=storageKey();
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(next));
 storageID=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
 resetCloud();key=next;connected=true;
 history.replaceState(null,'',poolURL()+'#invite='+key);
 card=load();sealed=null;
 if(carry&&!r.entry&&!r.revision&&!count()&&!hasTie(card.tie)){
  card.picks={...carry.picks};card.tie=carry.tie;card.pending=hasChanges();
  receive(r);
  if(storageOK)try{localStorage.removeItem(oldKey)}catch{}
 }else receive(r);
 connected=true;offlineError=false;publicData.mine=null;
 filter='all';go('picks');
 if(!newCard&&(locked()||complete()))review();
}
function profileForm(){
 if(API&&!key)return joinForm();
 show('My profile',`<form id="identity"><p>${API?'The commissioner can see your saved name and email. Public listing is optional.':'This practice profile stays on this device.'}</p>
 <label class="field">Display name<input name="name" maxlength="36" required autocomplete="nickname" placeholder="First name or nickname" value="${esc(card.profile.name)}"></label>
 <label class="field">Email (optional)<input name="email" type="email" maxlength="160" autocomplete="email" placeholder="For pool updates" value="${esc(card.profile.email)}"></label>
 <label class="line space"><input type="checkbox" name="visible" ${card.profile.visible?'checked':''}>Show my display name and score in public standings</label>
 <p class="space">Leave this off to stay off the public board. Historical tables use initials only.</p>
 ${sealed?sharingForm(leagueMode):''}
 ${API&&key&&publicData.mailEnabled&&contactVerified&&!sealed?mailOption(reminders):''}
 ${API&&key&&publicData.mailEnabled?'<p class="space">'+(contactVerified?'Verified email. Changing the address revokes emailed links. Save your new link if prompted, then verify the new address.':'Save and verify your email to receive a private link and a copy of your submitted picks. Anyone with access to this inbox can open the card.')+'</p>':''}
 <button class="solid wide space" ${excluded?'disabled':''}>Save profile</button></form>
 ${API&&key&&card.profile.email&&!excluded&&publicData.mailEnabled&&!contactVerified?'<button class="outline wide space" data-action="verifyContact">Verify saved email</button>':''}
 ${API&&key?`<div class="callout space"><b>${esc(myLabel||'My card')}</b><p>Keep a copy of your link to reopen this card.</p>
 <button class="minor" data-action="remember">Save my private link ${icon('right',15)}</button></div>
 <button class="quiet wide" data-action="switch">Switch player</button>`:''}
 ${card.profile.name?'<button class="quiet wide" style="color:#9c2e15" data-action="deletePrompt">Delete profile</button>':''}`);
}
function tieForm(){
 show('Championship tiebreaker',`<p>How many points will both teams score in the national championship, including overtime? A 31–24 finish totals 55.</p>
 <form id="tiebreak"><label class="field">Combined points<input autofocus type="number" min="0" max="300" step="1" name="points" inputmode="numeric" placeholder="e.g. 55" value="${card.tie??''}" required ${!canPick()?'disabled':''}></label>
 ${canPick()?'<button class="solid wide space">Save tiebreaker</button>':''}</form>`);
}
function linkForm(){
 show('Open a private card',`<p>Paste the private link you saved when joining, or your individual invitation. Anyone with the link can access your card.</p>
 <form id="linkform"><label class="field">Private link<input name="link" type="text" required autocomplete="off" spellcheck="false"></label>
 <button class="solid wide space">Open my card</button></form>`);
}
function review(){
 if(conflict&&!sealed)return compareDrafts();
 normalize();const left=missing(),done=locked(),preview=!API;
 let top=sealed?`<div class="callout"><b>Entry submitted</b><p>${stampText(sealed.stamp)}<br>Receipt ${esc(sealed.receipt)}</p><p>${mailNotice('receipt')}</p></div>`:done?'<div class="callout warn"><b>Practice card only</b><p>This card is saved on this device. No entry was sent to the pool.</p></div>':`<p>${count()} of ${available().length} picks made. ${left.length?'Select an unfinished game to go to it.':'Check your picks below.'}</p>`;
 const primary=left.length?'next':!hasTie(card.tie)?'tie':API&&!key?'join':'confirm';
 const labels={profile:'Set up profile',next:'Next unpicked game',tie:'Add tiebreaker',join:'Join pool',confirm:preview?'Save practice card':'Continue to submit'};
 show(sealed?'Entry receipt':done?'My practice card':'Review picks',`${top}
 ${!simple&&window.cupDayLive?.allowed()?'<button class="solid wide space" data-club="open">Open Game Day</button>':''}
 <button class="reviewRow space" data-action="profile"><span>Player</span><b>${esc(card.profile.name||'Guest · Private')}</b></button>
 <button class="reviewRow" data-action="tie"><span>Title game total</span><b>${hasTie(card.tie)?card.tie+' points':'Add tiebreaker'}</b></button>
 ${games.map(g=>`<button ${done||!openGame(g,submittedAt())?'disabled':''} class="reviewRow" data-jump="${g.id}"><span>${g.id}. ${esc(g.title)}${g.round==='First round'?' · '+esc(g.city.split(',')[0]):''}</span><b style="${card.picks[g.id]?'':'color:#a4520a'}">${esc(card.picks[g.id]||(openGame(g,submittedAt())?'Pick winner':creditLabel(g)))}</b></button>`).join('')}
 <div class="stickybar">
 ${done?'':preview?'<div class="muted">Preview only. Download your picks to share manually.</div>':''}
 ${!done?`<button class="solid wide" data-action="${primary}" ${closed()||excluded?'disabled':''}>${excluded?'Card excluded':closed()?'Entries closed':labels[primary]} ${icon('right',16)}</button>`:''}
 <div class="flex"><button class="quiet" data-action="download">Download CSV</button>
 ${done&&preview?'<button class="quiet" data-action="reset">New practice card</button>':''}</div></div>`);
}
function confirmCard(){
 if(!complete()||locked()||closed())return review();
 show(API?'Submit your entry?':'Save a practice card?',`<div class="callout"><b>${esc(card.profile.name||'Guest')} · ${count()} picks</b><p>Champion · ${esc(card.picks[48])}<br>Tiebreaker · ${card.tie} points</p></div>
 <p class="space">${API?'Your picks and tiebreaker become final as soon as the server accepts them. You cannot edit or resubmit.':'Online collection is off. This will lock a practice copy in this browser only. You can download the CSV and send it to your commissioner yourself.'}</p>
 ${API?sharingForm(''):''}
 <button class="solid wide space" data-action="seal">${icon('lock',16)}${API?'Submit and lock picks':'Save on this device'}</button><button class="quiet wide" data-action="review">Back to review</button>`);
}
async function seal(){
 const sharing=modal.querySelector('#leagueMode');
 if(sharing&&!sharing.value){sharing.reportValidity();return}
 const pickedMode=sharing?.value||'private';
 const before=count();normalize();
 if(before!==count()){render();review();return}
 if(!complete()||locked()||closed())return review();
 if(API){
  if(!connected||!key||excluded)throw Error('Open your active private card and review again.');
  if(!await flushDraft())return;
  if(locked()||!complete()||closed())return review();
  let r;
  try{r=await api('submit',{key,picks:card.picks,tie:card.tie,revision:card.revision??0,leagueMode:pickedMode})}
  catch(e){
   try{
    const current=await api('me',{key});
    if(current.entry){receive(current);render();review();return}
    if(current.revision!==card.revision&&current.draft){conflict=current;compareDrafts();return}
   }catch{}
   throw e;
  }
  if(!r.entry)throw Error('Receipt unavailable. Reopen your link to check the entry.');
  receive(r);
 }else{card.local=new Date(now()).toISOString();persist()}
 render();review();
}
function csvCell(v){
 let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replaceAll('"','""')+'"';
}
function download(rows,file){
 const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8;'}));
 const a=document.createElement('a');a.href=url;a.download=file+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function cardCSV(){
 download([['Season','Player','Status','Receipt','Saved UTC','Tiebreaker','Game','Date ET','Time ET','Bowl','Team 1','Team 2','Pick'],...games.map(g=>[SEASON,card.profile.name,sealed?'Submitted':card.local?'Practice':'Draft',sealed?.receipt,sealed?.stamp||card.local,card.tie,g.id,g.day,timeText(g.time),g.title,...sides(g,card.picks),card.picks[g.id]])],'Heembrock-Cup-'+(sealed?'receipt':card.local?'practice':'draft'));
}
function privateCSV(){
 download([['Display name or card ID','Private email','Stamp UTC','Receipt','Title game total','Current points','Saturday points','Tuesday 5:30 points','Tuesday 9:00 points',...games.map(g=>g.id+' '+g.title)],...adminData.entries.filter(e=>!e.excluded).map(e=>[e.profile?.name||e.label,e.profile?.email||'',e.stamp,e.receipt,e.tie,e.points,...games.slice(0,3).map(g=>points(g,Date.parse(e.stamp),e.picks[g.id],adminData.settings.winners[g.id])),...games.map(g=>e.picks[g.id])])],'Heembrock-Cup-private-entries');
}
function table(data,showGap=false){
 return `<div class="tablebox"><table><thead><tr><th>Place</th><th>Player</th>${showGap?'<th>Points off</th>':''}<th>Points</th></tr></thead><tbody>${data.map(r=>`<tr class="${r.rank===1?'leader':''}"><td>${r.rank}</td><td>${esc(r.name)}</td>${showGap?'<td>'+r.gap+'</td>':''}<td>${r.points}</td></tr>`).join('')}</tbody></table></div>`;
}
function boardPage(){
 const {board,winners,total}=publicData,n=Object.values(winners).filter(t=>t!=='VOID').length;
 main.innerHTML=`<section class="section"><div class="between"><h1>Standings</h1>${API?'<button class="outline" data-action="retry">Refresh</button>':''}</div>
 <p>2026–27 season &nbsp; / &nbsp; ${n} games scored</p>
 ${API?'<p class="muted space" id="boardAge">Updates every minute · '+(publicData.autoScores?'ESPN finals and commissioner updates':'Commissioner results')+'</p>':''}<p class="muted space">Only players who opt in are listed. Places include private entries.</p>
 ${simple?'':leagueIntro()}
 ${!simple&&API&&sealed&&!excluded&&publicData.leagueAvailable?`<p class="space">Your league picks · ${({private:'Private',name:'Shared with your name',number:'Shared under a number'})[leagueMode]} · <button class="txtlink" data-action="profile">Change sharing</button></p>`:''}
 ${publicData.mine?`<div class="callout space"><b>Your place · ${publicData.mine.rank} of ${publicData.mine.field}</b><p>${publicData.mine.points} points${publicData.mine.gap===null?'':' · '+publicData.mine.gap+' away from the final total'} · ${card.profile.visible?'Listed publicly':'Off the public board'}</p>${simple?'':myWinChance(publicData.mine.forecast)}</div>`:''}
 <div class="panel">${!API||!board.length?`<div class="empty">${icon('cup',34)}<h3>${API?(offlineError?'Standings unavailable':'No public entries yet'):'No live standings in preview'}</h3><p>${API?'Players who opt in will appear here after submitting.':'See who led the field in past seasons.'}</p><button class="outline space" data-page="history">View Cup history</button></div>`:`<div class="between"><h2>${board.length} ${board.length===1?'entry':'entries'}</h2><span class="status">${n?'Scoring':'Awaiting results'}</span></div>${table(board,hasTie(total))}`}</div>
 ${!simple&&Object.keys(winners).length?`<div class="panel"><h2>Game results</h2>${games.filter(g=>winners[g.id]).map(g=>`<div class="reviewRow"><span>${g.id}. ${esc(g.title)}</span><b>${scoreLine(g)}</b></div>`).join('')}</div>`:''}</section>`;
 if(!simple)window.cupDay?.board();
}
function historyPage(){
 const all=archive(),season=all[activeYear],cfp=['Ohio State','Alabama','Clemson','Alabama','Clemson','LSU','Alabama','Georgia','Georgia','Michigan','Ohio State','Indiana'];
 let prev,place;
 const data=season?.rows.map(([name,points],i)=>{if(points!==prev)place=i+1;prev=points;return {name,points,rank:place}});
 main.innerHTML=`<section class="section"><h1>Cup history</h1><p>James Heembrock Cup standings by season</p>
 <div class="tabs">${[...Object.keys(all).reverse(),'Career','CFP'].map(y=>`<button data-year="${y}" class="${String(activeYear)===y?'on':''}">${y==='CFP'?'CFP champions':y==='Career'?'All-time':y}</button>`).join('')}</div>
 ${activeYear==='Career'?careerPanel(all):data?`<div class="panel"><div class="between"><h2>${activeYear} Cup standings</h2><span class="${season.final?'status':'tag'}">${season.final?'Final':'Provisional'}</span></div><p class="space">${data.length} entries${season.final?'':(+activeYear===2024&&!publicData.archive?.[2024]?' · Update 5 excludes the national championship result.':' · Results are incomplete.')}</p>${seasonStats(data)}${table(data)}</div>`:`<div class="panel"><h2>College Football Playoff champions</h2><p class="space">National titles by football season</p>${cfp.map((name,i)=>`<div class="reviewRow"><span>${2014+i}</span><b>${name}</b></div>`).reverse().join('')}</div>`}</section>`;
}

function rulesPage(){
 const rules=[
 ['How do I enter?',`Pick the winner of every game still open. The Celebration Bowl awards an automatic bonus. Tap a selected team again to clear it. ${publicData.syncDrafts?'Join before switching devices and wait for Synced.':'Draft picks stay in this browser.'} Add a tiebreaker, then review your card. ${API?'Choose Join pool and use the shared code, or open your private card. Save your private link for later. Only an entry with a server receipt counts.':'Preview mode only saves a practice card on this device. A CSV download does not submit your entry.'}`],
 ['When do picks lock?',`The final deadline is ${cutoffText()}. A game closes at its own kickoff, even if you saved a draft earlier. A submitted card is final immediately. The commissioner can close entries early or change the deadline for everyone. Already submitted cards stay sealed. All game times use Eastern time.`],
 ['When does Game Day open?', 'Once your submission is confirmed, open Game Day from your private card. Rank and forecasts include private entries. Comparisons show only visible entries. Sharing before lockout is optional and separate from public standings.'],
 ['What are my chances of winning?', 'After entries close, open your submitted card and choose Standings → Win chances. The model runs 50,000 finishes against every active submission, including private ones. First includes shared wins after the tiebreaker. It updates when a result is recorded or the active field changes. Private rivals stay hidden.'],
 ['Can I compare picks and try different winners?', 'Go to Standings to try a fictional league. After entries close, open your submitted card and choose Master sheet or Scenarios. Pick hypothetical winners or choose a path to first. The projection only compares visible cards. Private cards still count in official standings. Scenarios stay in this view and never change your picks or official scores.'],
 ['How does the playoff work?','Pick the four first-round winners to fill the quarterfinals. The Rose and Peach winners meet in the Orange Bowl. The Cotton and Fiesta winners meet in the Sugar Bowl. Pick the two semifinal winners and your national champion before submitting. Changing an earlier pick clears later picks that are no longer possible.'],
 ['How do I score?', 'The Saturday Celebration Bowl awards one point to every on-time entry. Each Tuesday game guarantees one point to on-time entries and pays two for a correct pick submitted before its own kickoff. All other games, including the 11 playoff games, pay one point for a correct pick submitted before kickoff. Later entries receive no points for missed regular games. There are no spreads or confidence weights. A later playoff pick still scores if that team wins the corresponding game against a different opponent. Voided games earn no points.'],
 ['What breaks a tie?', 'The closest prediction of the championship’s combined points, including overtime, wins the tie. Over and under count equally. Exact ties share the same place.'],
 ['Who can see my entry?', 'When you join with a code, your name and email go to the commissioner. A different player can use the same email with a different name. The commissioner sees submitted picks immediately. If you opt in to league sharing, other submitted players can see your picks, title prediction and win chance after entries close. You can also choose to share early with submitted players in Game Day. You can share under a number or display name. Turning off sharing stops future access, but cannot recall copies. To appear on the public board, opt in under My profile. You can edit, opt out or delete your profile even after submitting. Deletion removes the active profile, leaving a private numbered card for scoring. A fingerprint of the original sign-up prevents duplicate registration. Deleting a profile does not delete earlier exports, backups or a Supabase verification account. Keep your link private. Anyone with it can access your card and change your profile.'],
 ['How do I return to my card?', (publicData.syncDrafts?'Joined players can reopen their synced draft on another device using their private card link. Wait for Synced before leaving. If drafts conflict, compare the two copies and choose one. ':'')+'Guest picks stay in this browser. Only a receipt confirms submission. Keep the link private. The commissioner can replace lost links.'+(publicData.mailEnabled?' Verified players receive a return link and a receipt with their picks. Deadline reminders are optional. Anyone sharing the mailbox can access those cards.':'')],
 ['Where do the games and results come from?', (publicData.autoScores?'The Cup checks ESPN for matching finals. The commissioner can correct or void results. ':'The commissioner supplies the schedule and posts winners. ')+'The Cup archive uses the available initials, so different players may have the same initials. College football national champions are listed separately.']
 ];
 main.innerHTML=`<section class="section"><h1>Pool rules</h1><p>2026–27 James Heembrock Cup</p><div class="panel">${rules.map(([q,a],i)=>`<details ${i<3?'open':''}><summary>${q}</summary><p>${a}</p></details>`).join('')}<div class="flex space"><a href="https://collegefootballplayoff.com/sports/2026/8/9/bracket" target="_blank" rel="noreferrer">CFP bracket</a> <a href="https://bowlseason.com/sports/bowl/schedule/" target="_blank" rel="noreferrer">Bowl schedule</a></div></div><button class="solid space" data-page="picks">Go to pick sheet</button></section>`;
}
function setup(){
 if(API)return show('Online pool',`<p>${connected?'You are connected to the live pool. Save your private card link to return on another device.':'The connection could not be verified. Check your invitation or contact the commissioner.'}</p><button class="solid wide space" data-action="profile">${key?'My profile':'Join pool'}</button><button class="quiet wide" data-action="link">Open a private card</button>`);
 show('Preview mode',`<p>You can make picks, save a practice card and download a CSV. This page is not connected to a shared entry database.</p><div class="callout space"><b>For the commissioner</b><p>Follow the project README to connect Supabase. Run the SQL setup and enter the public project settings in docs/config.js. Invitations, locked submissions, score updates and CSV export become available once connected.</p></div><button class="solid wide space" data-action="close">Back to the Cup</button>`);
}
let adminTimer;
function logout(){
 clearTimeout(adminTimer);
 adminKey='';adminData=null;pendingArchive=null;scoreDraft={};totalDraft=null;
 if(section==='admin'||league?.source==='admin')go('picks');else render();
}
function keepAdmin(){
 clearTimeout(adminTimer);
 if(adminKey&&adminData)adminTimer=setTimeout(()=>{
  logout();toast('Commissioner session ended. Your card is unchanged.');
 },15*60*1000);
}
function adminLogin(){
 if(!API)return setup();
 if(adminKey&&adminData)return manage();
 show('Commissioner',`<p>Manage the pool here. Your personal picks and receipt stay on your own card.</p>
 <form id="login"><label class="field">Private commissioner key<input type="password" name="secret" autocomplete="off" required></label><button class="solid wide space">Sign in</button></form>`);
}
function codeForm(stop=false){
 const replace=adminData.access.enabled;
 show(stop?'Pause sign-ups?':replace?'Replace shared code?':'Create shared code',`<p>${stop?'The current code will stop working. Create a new one to reopen registration.':replace?'The old code will immediately stop accepting new players.':'You’ll get one code to share with everyone. Save it when it appears.'} Existing cards, private links and receipts stay valid.</p>
 <form id="access">${stop?'<input type="hidden" name="stop" value="yes">':`<label class="line space"><input type="checkbox" name="verify" ${adminData.access.verify||!replace&&adminData.automation?.mail?'checked':''}>Require email verification at registration</label>
 <p class="space">Leave this off for code-only access. Only turn it on after configuring a separate email sender and both one-time code templates in Supabase.</p>`}
 <button class="solid wide space">${stop?'Pause sign-ups':replace?'Replace shared code':'Generate code'}</button></form>
 <button class="quiet wide" data-action="close">Cancel</button>`);
}
function showCode(secret){
 const code=formatCode(secret);
 const message='Join the James Heembrock Cup!\n'+poolURL()+'\nShared access code: '+code+'\nChoose “Join pool” and save your private card link. Picks lock '+cutoffText()+'.';
 show('Your shared access code',`<p>Send the same message to every player. This is the only time the code is displayed. Save it before closing.</p>
 <div class="code-display space">${esc(code)}</div>
 <label class="field">Message for the group<textarea id="secretLink" rows="6" readonly>${esc(message)}</textarea></label>
 <button class="solid wide space" data-action="copy">Copy group message</button>
 ${key?'<button class="outline wide space" data-page="picks">Back to my picks</button>':'<button class="outline wide space" id="playNow" data-action="playNow">Join as a player</button>'}`);
 if(!key)$('#playNow').poolCode=code;
}
function accessPanel(access){
 const mail='<button class="outline" data-action="emailSetup">Email setup &amp; test</button>';
 if(!access)return `<div class="panel"><h2>Shared access</h2><p class="space">Run the updated <a href="https://github.com/brandonlines/Heembrock-Cup/blob/main/supabase/setup.sql" target="_blank" rel="noreferrer">setup.sql</a> once in the Supabase SQL Editor, then refresh this page. Your commissioner key, existing cards and results stay in place.</p><div class="space">${mail}</div></div>`;
 return `<div class="panel"><div class="between"><h2>Shared access</h2><span class="status ${access.enabled?'':'neutral'}">${access.enabled?'Code active':'Off'}</span></div>
 <p class="space">${access.enabled?'Share one link and one code with your group. '+(access.verify?'New players must verify their email.':'Email verification is off.')+' If you lose the code, replace it here.':'Create one code for everyone. Each player will receive a private return link when they join.'}</p>
 <div class="flex space"><button class="solid" data-action="code">${access.enabled?'Replace shared code':'Create shared code'}</button>${access.enabled?'<button class="outline" data-action="pause">Pause sign-ups</button>':''}${mail}</div></div>`;
}
function roster(d){
 const entries=new Set(d.entries.map(e=>e.id));
 const active=d.invites.filter(i=>!i.excluded);
 const pending=active.filter(i=>!entries.has(i.id));
 return `<div class="panel"><div class="between"><h2>${active.filter(i=>entries.has(i.id)).length} of ${active.length} cards submitted</h2><button class="txtlink" data-action="reloadAdmin">Refresh</button></div>
 <div class="flex space"><button class="outline" data-action="export" ${d.entries.some(e=>!e.excluded)?'':'disabled'}>Export private CSV</button>
 <button class="quiet" data-action="create">Create individual invitation</button></div>
 <p class="muted space">Only replace a lost link after confirming who owns the card. A replacement keeps submitted picks. ${publicData.syncDrafts?'Synced drafts follow a replacement link.':'Unsent drafts stay on their original device.'}</p>
 <label class="line space"><input type="checkbox" id="onlyPending">Show outstanding entries only (${pending.length})</label>
 ${d.invites.map(i=>`<div class="roster-row ${pending.includes(i)?'awaiting':'finished'}"><div><b>${esc(i.profile?.name||i.label)}</b>${i.label===myLabel?' · My card':''}
 ${i.profile?.email?`<p class="muted">${esc(i.profile.email)}${i.verified?' · Verified':''}</p>`:''}
 <small>${i.profile?.name?esc(i.label)+' · ':''}${i.excluded?'Excluded':entries.has(i.id)?'Submitted':'Pending'} · ${i.profile?.visible&&!i.excluded?'Public':'Private'}${i.mail?' · '+Object.entries(i.mail).map(([type,state])=>esc(type+' '+state)).join(' · '):''}</small></div>
 <div class="flex">${i.verified&&!i.excluded&&d.automation?.mail?`<button class="txtlink" data-copycard="${i.id}">${entries.has(i.id)?'Email receipt':'Email link'}</button>`:''}<button class="txtlink" data-rotate="${i.id}">Replace link</button>${d.access?`<button class="txtlink" data-exclude="${i.id}">${i.excluded?'Restore':'Exclude'}</button>`:''}</div></div>`).join('')}</div>`;
}
async function manage(action='manage',body={}){
 const current=adminKey;
 if(!current)throw Error('Sign in as commissioner.');
 const data=await api(action,{...body,key:current});
 if(current!==adminKey)return;
 const {invite,code,...view}=data;
 adminData=view;scoreDraft={...view.settings.winners};totalDraft=view.settings.total;
 if(view.access)publicData.access=view.access;
 if(view.automation){publicData.mailEnabled=view.automation.mail;publicData.autoScores=view.automation.scores;publicData.syncDrafts=true}
 const mine=myLabel&&view.invites.find(i=>i.label===myLabel);
 if(mine)excluded=!!mine.excluded;
 keepAdmin();
 if(section!=='admin')go('admin');else adminPage();
 if(code)showCode(code);
 else if(invite){
  const url=poolURL()+'#invite='+invite;
  show('Private invitation',`<p>Send this link to one player only. It opens their card on any device. This is the only time the link will be shown.</p><label class="field">${esc(view.invites.find(i=>i.id===body.id)?.label||view.invites.at(-1).label)}<textarea readonly id="secretLink" rows="4">${esc(url)}</textarea></label><button class="solid wide space" data-action="copy">Copy link</button>`);
 }else if(action!=='manage'){modal.close();toast('Saved')}
 if(['archive','settings','scores','exclude'].includes(action))publicData=await api('public',{key});
}
async function openBulletin(edition){
 const session=adminKey;
 if(!session||!adminData||section!=='admin')return;
 const data=await api('public');
 if(session!==adminKey||section!=='admin')return;
 const draft=window.cupPress.bulletin(data,edition);
 show('Commissioner’s Press Box',`<p>Review and edit before copying. Closing discards this draft. Nothing is sent automatically.</p>
 <label class="field">Subject<input id="newsSubject" value="${esc(draft.heading)}"></label>
 <button class="outline space" data-action="copySubject">Copy subject</button>
 <label class="field">Message<textarea id="newsBody" rows="13">${esc(draft.body)}</textarea></label>
 <button class="solid space" data-action="copyBody">Copy message</button>
 <p id="newsStatus" role="status" class="muted space"></p>`);
}
function adminPage(){
 const d=adminData,s=d.settings;
 const dt=dateText(s.cutoff,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).match(/\d+/g);
 const [month,day,year,hour,min]=dt;
 main.innerHTML=`<section class="section"><div class="between"><h1>Commissioner</h1><button class="outline" data-action="logout">Sign out</button></div>
 <div class="alert" role="alert"></div>
 <div class="admin-strip"><span>${icon('user',16)} ${key?esc(card.profile.name||myLabel||'My card')+' · '+(sealed?'Submitted':'Draft'):'Play with your own card'}</span>
 <button class="txtlink" data-action="myPicks">${key?'My picks':'Join as a player'} ${icon('right',15)}</button></div>
 ${accessPanel(d.access)}
 ${leagueAdmin(d)}
 ${window.cupPress?.bulletin?`<div class="panel"><h2>Commissioner’s Press Box</h2>
 <p class="muted space">Draft a pool email from published results and public standings. No names, picks or private links. Dates use Eastern time.</p>
 <div class="flex space"><button class="solid" data-edition="week">Last 7 days</button><button class="outline" data-edition="today">Today</button><button class="outline" data-edition="season">Season so far</button></div></div>`:''}
 ${automationPanel(d)}
 ${roster(d)}
 <div class="panel"><h2>Submission deadline</h2><form id="settings"><label class="field">Eastern time<input type="datetime-local" name="cutoff" value="${year}-${month}-${day}T${hour}:${min}" required></label>
 <label class="line space"><input type="checkbox" name="closed" ${s.closed?'checked':''}>Close entries regardless of date</label>
 <label class="field">Reason for change<input required name="reason" maxlength="200" placeholder="Recorded in the private log"></label>
 <p class="muted space">To reopen, uncheck the box and choose a future deadline. Games already underway stay closed, even after a deadline extension. Submitted cards always stay sealed.</p>
 <button class="solid space">Update deadline</button></form></div>
 <div class="panel"><h2>Game results</h2><p class="muted space">The Saturday bonus is automatic. Choose actual winners in order. Manual changes override imported results. Changing a playoff result clears impossible later results. You may void a game that does not feed another round.</p><form id="scores"><div id="scoreRows" class="space"></div><button class="solid space">Publish results</button></form></div>
 <div class="panel"><h2>Add or update a past season</h2><form id="archive"><label class="field">Season start year<input required type="number" min="1900" max="2025" name="year" placeholder="2025"></label>
 <label class="field">Initials, score and optional player number<textarea rows="6" required name="rows" placeholder="A. B.&#9;24&#10;C.&#9;23"></textarea></label><p class="muted space">Separate columns with tabs or commas. Names become initials. This replaces the year’s table. ${d.automation?'To link the same person across years, add a third column with the same private player number each year, for example A.B.,24,102. Use invented numbers, never personal identifiers. Only link confirmed players with permission. Leave blank to keep entries separate.':''}</p>
 <label class="line space"><input type="checkbox" name="final">Season is final</label><button class="solid space">Review archive</button></form></div>
 <div class="panel"><h2>Recent changes</h2>${d.log.map(x=>`<details><summary>${esc(x.stamp)} UTC · ${esc(x.action)}</summary><p style="overflow-wrap:anywhere">${esc(x.details)}</p></details>`).join('')}</div></section>`;
 scoreRows();
}
function scoreRows(){
 $('#scoreRows').innerHTML=games.map(g=>{
  const opts=sides(g,scoreDraft);
  if(!games.some(t=>t.sides.includes(g.id)))opts.push('VOID');
  return `<label class="result"><span>${g.id}. ${esc(g.title)}</span><select data-result="${g.id}" ${opts.includes(null)?'disabled':''}><option value="">${opts.includes(null)?'Earlier result needed':'Pending'}</option>${opts.filter(Boolean).map(t=>`<option ${t===scoreDraft[g.id]?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
 }).join('')+`<label class="field">Championship combined points<input name="total" min="0" max="300" type="number" value="${totalDraft??''}" ${scoreDraft[48]&&scoreDraft[48]!=='VOID'?'':'disabled'}></label>`;
}
function etToISO(local){
 const t=Date.parse(local+'Z');
 for(const offset of [5,4]){
  const guessed=new Date(t+offset*3600000);
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'2-digit',day:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(guessed).map(p=>[p.type,p.value]));
  if(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`===local)return guessed.toISOString();
 }
 throw Error('Select a valid Eastern time.');
}
let pendingArchive=null;
async function editProfile(p,wantsReminder=reminders,sharing){
 if(API&&key){
  if(!await flushDraft())return;
  const r=await api(p?'profile':'delete',{key,profile:p,reminders:wantsReminder,leagueMode:sharing});
  if(r.invite){
   await openCard(r.invite,r,true);publicData=await api('public',{key});render();rememberLink();return;
  }
  receive(r);
 }
 else{card.profile=p||blank();persist()}
 modal.close();render();toast(p?'Profile saved':'Profile deleted');
 if(API&&key){publicData=await api('public',{key});render()}
}
async function submitForm(form){
 const f=Object.fromEntries(new FormData(form));
 switch(form.id){
 case 'trialTie':{
  const total=f.trialPoints===''?null:+f.trialPoints;
  if(league&&!hasTie(league.total)&&(total===null||hasTie(total))){
   league.guess=total;render();
  }
  return;
 }
 case 'identity':
  if(!f.name.trim())throw Error('Enter a display name.');
  return editProfile({name:f.name.trim(),email:f.email.trim(),visible:!!f.visible},!!f.reminders,f.leagueMode===leagueMode?undefined:f.leagueMode);
 case 'tiebreak':
  if(canPick()&&hasTie(+f.points)){card.tie=+f.points;changedDraft();render();modal.close();if(missing().length===0)review();else toast('Tiebreaker saved')}break;
 case 'join':return register(f);
 case 'testDelivery':return requestEmailCode({test:true,email:f.email.trim().toLowerCase()});
 case 'verify':return verifyEmailCode(form.registration,f.otp);
 case 'automation':return manage('automation',{version:adminData.settings.version,mail:!!f.mail,scores:!!f.scores,verify:!!f.verify});
 case 'access':return manage('access',{enabled:!f.stop,verify:!!f.verify,version:adminData.settings.version});
 case 'linkform':{
  const next=f.link.trim().split('#invite=').pop();if(!/^[a-f0-9]{32}$/.test(next))throw Error('Paste a valid private card link.');
  if(key&&next!==key)throw Error('Choose Switch player under My profile first.');
  return openCard(next,await api('me',{key:next}));
 }
 case 'login':adminKey=f.secret;try{await manage()}catch(e){adminKey='';throw e}break;
 case 'settings':return manage('settings',{cutoff:etToISO(f.cutoff),closed:!!f.closed,reason:f.reason,version:adminData.settings.version});
 case 'scores':return manage('scores',{winners:scoreDraft,total:f.total?+f.total:null,version:adminData.settings.version});
 case 'archive':{
  const rows=f.rows.trim().split(/\r?\n/).map(line=>{
   const [n,s,num,...bad]=line.split(/\t|,/),short=initials(n.replaceAll('.',' '));
   if(short==='.'||bad.length||!/^\d{1,3}$/.test(s?.trim()||''))throw Error('Use a name and whole number score per row.');
   if(num?.trim()&&(!adminData.automation||!/^[0-9]{1,9}$/.test(num.trim())))throw Error('Use an optional private number of 1–9 digits.');
   return num?.trim()?[short,+s,num.trim()]:[short,+s];
  });
  pendingArchive={rows,year:+f.year,final:!!f.final};
  show('Publish '+(+f.year)+' results?',`<p>${rows.length} entries · ${f.final?'Final':'Provisional'}. This will replace any existing table for that year.</p>${rows.map(([i,n,id])=>`<div class="reviewRow"><b>${esc(i)}${id?' · linked #'+esc(id):''}</b>${n}</div>`).join('')}<button class="solid wide space" data-action="publish">Publish initials and scores</button>`);break;
 }
 }
}

async function click(b){
 const d=b.dataset;
 if(d.edition)return openBulletin(d.edition);
 if(d.club)return window.cupDayLive.action(d.club);
 if(d.league)return openLeague(d.league,d.source);
 if(d.trial)return chooseTrial(+d.trial,+d.team);
 if(d.page){go(d.page);if(d.page==='standings'&&API){publicData=await api('public',{key});if(section==='standings')render()}return}
 if(d.exclude){
  const target=adminData.invites.find(i=>i.id===d.exclude);
  const verb=target.excluded?'Restore':'Exclude';
  return show(verb+' card?',`<p>${esc(target.profile?.name||target.label)} ${target.excluded?'can participate again.':'will be removed from standings and scoring exports and cannot submit.'} Submitted picks and receipts stay sealed.</p><button class="solid wide space" data-change="${target.id}">${verb} card</button><button class="quiet wide" data-action="close">Cancel</button>`);
 }
 if(d.change)return manage('exclude',{id:d.change,excluded:!adminData.invites.find(i=>i.id===d.change).excluded,version:adminData.settings.version});
 if(d.filter){filter=d.filter;refreshList();return}
 if(d.year){activeYear=d.year;historyPage();return}
 if(d.jump)return jump('g'+d.jump);
 if(d.pick)return pick(+d.pick,+d.side);
 if(d.copycard){
  const i=adminData.invites.find(x=>x.id===d.copycard);
  const what=adminData.entries.some(e=>e.id===i.id)?'private link and locked picks':'private return link';
  return show('Send a copy?',`<p>Send the ${what} for ${esc(i.label)} to ${esc(i.profile.email)}? Anyone with access to that mailbox can open this card.</p>
  <button class="solid wide space" data-sendcopy="${i.id}">Send to verified address</button><button class="quiet wide" data-action="close">Cancel</button>`);
 }
 if(d.sendcopy)return manage('sendCopy',{id:d.sendcopy});
 if(d.rotate){
  show('Replace private link?',`<p>The current link will stop working immediately. Any submitted picks remain final. ${publicData.syncDrafts?'Synced picks transfer. ':''}Unsynced edits stay on the original device. All earlier emailed links stop working.</p><button class="solid wide space" data-replace="${d.rotate}">Replace link</button>`);return;
 }
 if(d.replace)return manage('rotate',{id:d.replace});
 switch(d.action){
 case 'viewMode':{
  simple=!simple;
  try{localStorage.setItem(viewKey,simple?'yes':'no')}catch{toast('This view will last until you reload.')}
  if(location.search?.includes('simple=')){
   const params=new URLSearchParams(location.search);params.delete('simple');
   history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+location.hash);
  }
  filter='all';stepId=null;
  go(['standings','rules'].includes(section)?section:'picks');
  $('#viewMode').focus({preventScroll:true});
  return;
 }
 case 'easyResults':{
  const results=$('#easyResults');results?.focus();results?.scrollIntoView({block:'start'});return;
 }
 case 'skip':{
  const left=missing(),next=left.find(g=>g.id>stepId)||left[0];
  if(next&&next.id!==stepId)jump('g'+next.id);else review();
  return;
 }
 case 'close':modal.close();break;
 case 'setup':return setup();
 case 'profile':if(section==='admin'||section==='league'||section==='day')go('picks');return profileForm();
 case 'join':return joinForm();
 case 'retryJoin':await sync();return joinForm();
 case 'remember':return rememberLink();
 case 'switch':return show('Switch player?',`<p>Save this link before switching. ${publicData.syncDrafts?'Synced picks will follow the private link.':'Your draft stays in this browser.'} Switching also signs you out as commissioner.</p>${privateLink()}<button class="solid wide space" data-action="home">Open a fresh pick sheet</button>`);
 case 'myPicks':go('picks');if(!key)joinForm();return;
 case 'playNow':go('picks');return joinForm(b.poolCode);
 case 'verifyContact':return requestEmailCode({contact:true,profile:{email:card.profile.email.toLowerCase()}});
 case 'resolve':return compareDrafts();
 case 'takeRemote':return resolveDraft(false);
 case 'takeLocal':return resolveDraft(true);
 case 'syncNow':await sync();if(conflict)return compareDrafts();await saveChanges();if(saveIssue)toast(saveIssue);return;
 case 'emailSetup':return emailSetup();
 case 'copyEmail':return copyEmail(b);
 case 'resendEmail':return requestEmailCode($('#verify').registration);
 case 'code':return codeForm();
 case 'pause':return codeForm(true);
 case 'deletePrompt':return show('Delete profile?',`<p>Your saved name, email and public listing will be removed. Your picks will stop being shared with the league. Submitted picks remain locked. Emailed links stop working. If prompted, save your new private link. We keep a fingerprint of the original registration to prevent duplicates. Earlier exports, backups and any Supabase verification account are unaffected.</p><button class="solid wide space" data-action="delete">Delete profile</button><button class="quiet wide" data-action="close">Cancel</button>`);
 case 'delete':return editProfile(null);
 case 'link':return linkForm();
 case 'tie':return tieForm();
 case 'review':return review();
 case 'download':return cardCSV();
 case 'next':return missing().length?jump('g'+missing()[0].id):review();
 case 'bowls':case 'playoff':{
  const target=available().filter(g=>!!g.round===(d.action==='playoff'));if(target.length)jump('g'+(target.find(g=>!card.picks[g.id])||target[0]).id);else review();break;
 }
 case 'confirm':return confirmCard();
 case 'seal':return seal();
 case 'reset':if(!API)show('Start another practice card?',`<p>This clears the saved picks on this device. Download a CSV first if you want to keep a copy.</p><button class="solid wide space" data-action="restart">Start new card</button>`);break;
 case 'restart':if(!API){card.picks={};card.tie=null;card.local=null;persist();filter='all';go('picks')}break;
 case 'leagueRefresh':return refreshLeague();
 case 'leagueCSV':return leagueCSV();
 case 'resetTrial':resetTrial();render();return;
 case 'winningPath':return showWinningPath();
 case 'admin':return adminLogin();
 case 'home':if(!await flushDraft())return;history.replaceState(null,'',poolURL());location.reload();break;
 case 'retry':return sync();
 case 'logout':return logout();
 case 'reloadAdmin':return manage();
 case 'create':return manage('create');
 case 'copySubject':
 case 'copyBody':{
  if(!adminKey||section!=='admin')return;
  const subject=d.action==='copySubject',el=$(subject?'#newsSubject':'#newsBody'),status=$('#newsStatus');
  el.focus();el.select();
  try{await navigator.clipboard.writeText(el.value);status.textContent=subject?'Subject copied.':'Message copied.'}
  catch{status.textContent='Copy the selected text manually.'}
  break;
 }
 case 'copy':{
  const el=$('#secretLink');el.select();
  try{await navigator.clipboard.writeText(el.value);b.textContent=el.value.includes('Shared access code:')?'Group message copied':'Link copied'}catch{b.textContent='Select and copy the link above'}break;
 }
 case 'export':return privateCSV();
 case 'publish':modal.close();await manage('archive',pendingArchive);pendingArchive=null;break;
 }
}
async function run(fn,button){
 if(busy)return;
 keepAdmin();busy=true;const label=button?.innerHTML;
 const timer=setTimeout(()=>{if(button&&button.isConnected){button.disabled=true;button.textContent='Please wait…'}},260);
 try{await fn()}catch(e){fail(e instanceof TypeError||e.name==='TimeoutError'?'Cannot reach the pool. Reopen your link to check for a receipt before retrying.':e)}
 finally{busy=false;clearTimeout(timer);if(button?.isConnected&&button.disabled&&button.textContent==='Please wait…'){button.disabled=false;button.innerHTML=label}}
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||b.type==='submit'&&b.form)return;
 run(()=>click(b),b);
});
document.addEventListener('submit',e=>{e.preventDefault();run(()=>submitForm(e.target),e.submitter)});
document.addEventListener('input',e=>{if(e.target.name==='total')totalDraft=e.target.value===''?null:+e.target.value});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='leagueFocus'&&league){league.focus=+t.value;repaintLeague('#leagueFocus');return}
 if(t.id==='leagueScope'&&league){league.scope=t.value;repaintLeague('#leagueScope');return}
 if(t.id==='onlyPending'){for(const el of main.querySelectorAll('.roster-row.finished'))el.hidden=t.checked;return}
 if(t.id==='provisional'){includeProvisional=t.checked;historyPage();return}
 if(t.id==='day'&&t.value){if(t.value==='tie'){t.value='';tieForm()}else jump('day'+t.value)}
 if(t.dataset.result){
  scoreDraft=cleanPicks({...scoreDraft,[t.dataset.result]:t.value},true);
  if(!scoreDraft[48]||scoreDraft[48]==='VOID')totalDraft=null;
  scoreRows();$('select[data-result="'+t.dataset.result+'"]')?.focus({preventScroll:true});
 }
});
window.addEventListener('hashchange',()=>location.reload());
modal.addEventListener('close',()=>{if(!modal.open)modal.innerHTML=''});
let wasClosed=conditions();
setInterval(()=>{
 if(section==='picks'&&!busy&&conditions()!==wasClosed){
  wasClosed=conditions();
  const reviewing=modal.open&&!!modal.querySelector('.reviewRow, [data-action=seal]');
  render();
  if(reviewing)review();
 }
},1000);
async function boot(){
 if(API&&key){
  try{
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
   storageID=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
   card=load();
  }catch{storageOK=false}
 }
 render();await sync();liveUpdates();
}
boot();
