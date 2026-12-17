'use strict';
// Set ENABLED to false to restore the original display. ?classic=1 is a per-visit fallback.
(()=>{
 const ENABLED=true;
 if(!ENABLED || new URLSearchParams(location.search).get('classic')==='1')return;
 const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const expanded=new Set(),themeKey='heembrock:night';
 const create=(tag,cls)=>Object.assign(document.createElement(tag),{className:cls});
 const theme=create('button','night-switch');
 theme.type='button';
 theme.setAttribute('aria-label','Dark mode');
 function setTheme(dark){
  root.classList.toggle('night',dark);
  theme.setAttribute('aria-pressed',String(dark));
  theme.title=dark?'Switch to light mode':'Switch to dark mode';
  const path=dark?'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5':'M20.6 14A9 9 0 0 1 10 3.4 9 9 0 1 0 20.6 14Z';
  theme.innerHTML=`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>`;
 }
 let dark=matchMedia('(prefers-color-scheme: dark)').matches;
 try{dark=(localStorage.getItem(themeKey)??String(dark))==='true'}catch{}
 setTheme(dark);
 theme.onclick=e=>{
  e.stopPropagation();dark=!dark;setTheme(dark);
  try{localStorage.setItem(themeKey,String(dark))}catch{}
 };
 document.querySelector('#profile').before(theme);
 root.classList.add('gameday');

 // Only use the existing pool snapshot. Never request a private card or change the clock offset.
 let pause=false,lastTicker='',lastMinute=-1;
 const strip=create('section','score-strip');
 strip.setAttribute('aria-label','Bowl scoreboard');
 strip.innerHTML='<div class="clockbox"><small></small><strong></strong></div><div class="score-rail" tabindex="0" role="region" aria-label="Recent results and upcoming games"></div><button type="button" class="ticker-toggle"></button>';
 const rail=strip.querySelector('.score-rail'),toggle=strip.lastElementChild;
 function displayToggle(){
  toggle.innerHTML=pause?icon('right',16):'<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="3"/></svg>';
  toggle.title=pause?'Resume scoreboard':'Pause scoreboard';
  toggle.setAttribute('aria-label',toggle.title);
 }
 function stop(){pause=true;displayToggle()}
 function move(){
  if(pause||reduced.matches||!strip.isConnected||document.hidden||rail.matches(':hover,:focus-visible')||modal.open)return;
  const next=[...rail.children].find(el=>el.offsetLeft>rail.scrollLeft+3);
  rail.scrollTo({left:rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2?0:next?.offsetLeft||0,behavior:'smooth'});
 }
 toggle.onclick=e=>{e.stopPropagation();pause=!pause;displayToggle()};
 rail.addEventListener('pointerdown',stop,{passive:true});
 rail.addEventListener('wheel',e=>{if(e.deltaX)stop()},{passive:true});
 rail.addEventListener('keydown',stop);
 function tick(force=false){
  if(!strip.isConnected||document.hidden)return;
  const time=API?now():Date.now(),minute=Math.floor(time/60000);
  const next=games.find(g=>kickoff(g)>time&&!publicData.winners[g.id]);
  const deadline=Date.parse(publicData.cutoff);
  const entry=API&&connected&&!locked()&&!closed()&&deadline>time&&(!next||deadline<=kickoff(next));
  const until=entry?deadline:next?kickoff(next):0;
  const delta=Math.max(0,Math.ceil((until-time)/1000));
  const fmt=x=>String(Math.floor(x)).padStart(2,'0');
  const label=entry?'Picks lock in':next?'Next kickoff': 'Bowl season';
  const reading=until?(delta>=86400?Math.floor(delta/86400)+'d '+fmt(delta/3600%24)+'h '+fmt(delta/60%60)+'m':fmt(delta/3600)+':'+fmt(delta/60%60)+':'+fmt(delta%60)):'2026–27';
  const box=strip.firstElementChild;
  if(box.firstChild.textContent!==label)box.firstChild.textContent=label;
  if(box.lastChild.textContent!==reading)box.lastChild.textContent=reading;
  if(!force&&lastMinute===minute)return;
  lastMinute=minute;
  const finished=games.filter(g=>publicData.winners[g.id]).reverse().slice(0,4);
  const open=games.filter(g=>!publicData.winners[g.id]);
  const slate=[...finished,...open.filter(g=>kickoff(g)<=time).slice(-2),...open.filter(g=>kickoff(g)>time).slice(0,5)];
  const html=slate.map(g=>{
   const w=publicData.winners[g.id],d=publicData.details?.[g.id],final=w&&w!=='VOID';
   const date=dateText(kickoff(g),{month:'short',day:'numeric'});
   const status=w?(final?'Final':'Void'):kickoff(g)<=time?'Awaiting final':date+' · '+timeText(g.time)+' ET';
   const teams=sides(g,publicData.winners);
   const title=g.round==='First round'?'CFP · '+g.city.split(',')[0]:g.title;
   const line=final?(d?.winner===w?esc(d.a)+' '+esc(d.x)+' – '+esc(d.y)+' '+esc(d.b):esc(w)+' wins'):teams.every(Boolean)?teams.map(esc).join(' vs '):esc(title);
   return `<div class="score-cell"><small><b>${status}</b> ${line===esc(title)?'':esc(title)}</small><strong>${line}</strong></div>`;
  }).join('');
  if(html!==lastTicker){rail.innerHTML=html;lastTicker=html}
  toggle.hidden=rail.scrollWidth<=rail.clientWidth;
 }
 function mount(target){
  if(!target||API&&!connected){strip.remove();return}
  if(strip.previousElementSibling!==target)target.after(strip);
  tick(true);
 }
 function collapse(g){
  const node=document.getElementById('g'+g.id),result=publicData.winners[g.id];
  if(!node||!result||node.querySelector('.team:enabled,[data-jump]'))return;
  const details=create('details','game-recap'),sum=create('summary','');
  const pts=sealed?points(g,submittedAt(),card.picks[g.id],result):null;
  const badge=result==='VOID'?'Void':pts!==null?'+'+pts+' pt'+(pts===1?'':'s'):g.id===1?'+1 on time':'Final';
  sum.innerHTML=`<b>${esc(g.title)}</b><span>${result==='VOID'?'Game voided':esc(result)+' won'}</span><em>${badge}</em>${icon('down',15)}`;
  details.open=expanded.has(g.id);
  details.addEventListener('toggle',()=>{if(details.isConnected)details.open?expanded.add(g.id):expanded.delete(g.id)});
  details.append(sum,...node.childNodes);
  node.append(details);node.classList.add('is-final');
 }
 let pressed=0;
 document.addEventListener('click',e=>{pressed=Number(e.target.closest('[data-pick]')?.dataset.pick)||0},true);
 function sheet(){
  if(!strip.isConnected)mount($('.hero'));
  games.forEach(collapse);
  const dock=$('#mobile'),review=dock.querySelector('[data-action="review"]');
  if(review&&canPick()&&missing().length){
   const next=create('button','solid day-next');
   next.dataset.action='next';next.innerHTML='Next pick '+icon('right',15);
   review.className='outline day-review';review.textContent='Review';review.setAttribute('aria-label','Review picks');
   dock.append(next);
  }
  if(pressed&&!reduced.matches){
   const mark=document.querySelector('#g'+pressed+' .chosen .radio');
   mark?.animate?.([{transform:'scale(.65)'},{transform:'scale(1.16)'},{transform:'scale(1)'}],{duration:220});
  }
  pressed=0;
 }
 function guard(fn){return (...args)=>{try{fn(...args)}catch(err){console.warn('Cup display unavailable',err.name)}}}
 window.cupDay={sheet:guard(sheet),board:guard(()=>mount($('#boardAge'))),reveal:guard(el=>{
  const box=el?.querySelector('.game-recap');
  if(box)box.open=true;
 })};
 const start=guard(()=>{

  pause=reduced.matches;displayToggle();
  setInterval(guard(tick),1000);setInterval(guard(move),6500);
  document.addEventListener('visibilitychange',()=>tick(true));
  window.addEventListener('resize',()=>{toggle.hidden=rail.scrollWidth<=rail.clientWidth});
 });
 document.addEventListener('DOMContentLoaded',start,{once:true});
})();
