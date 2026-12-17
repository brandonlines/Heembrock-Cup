import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const code=['season','league','odds','press'].map(x=>readFileSync(new URL('../docs/'+x+'.js',import.meta.url),'utf8')).join('\n');
const {press,league,games,sides}=vm.runInNewContext(code+';({press:window.cupPress,league:poolLeague,games,sides})',{
 window:{},atob,clearInterval,esc:x=>String(x).replaceAll('<','&lt;'),dateText:x=>String(x)
});
test('HAL stays outside the field and follows a legal bracket',()=>{
 const bot=press.hal();
 assert.equal(Object.keys(bot.picks).length,47);
 for(const g of games.slice(1))assert.ok(sides(g,bot.picks).includes(bot.picks[g.id]));
 assert.equal(press.status({wins:[0,0]},false),'Unverified');
 assert.equal(press.status({wins:[0,0],best:2},false),'Eliminated');
 assert.equal(press.status({wins:[0,0],best:1},false),'Alive');
});
test('reports escape names and leave cards untouched',()=>{
 const s=league.demo();s.rows[2].name='<img onerror=alert(1)>';
 const list=league.rank(s.rows,s.winners,null),original=JSON.stringify(s);
 for(const view of ['herald','cabinet','survival','analytics','replay','drama']){
  assert.doesNotMatch(press.paint(view,s,list),/<img|undefined|NaN/);
 }
 assert.equal(JSON.stringify(s),original);
});
test('achievements skip void games and require linked titles',()=>{
 const s=league.demo();
 s.winners={...s.rows[0].picks,4:'VOID'};
 delete s.rows[0].picks[5];s.honours={titles:1};s.n=1;s.rows[0].place=1;
 const rows=press.culture(s.rows,s.winners);
 const badges=press.awards(s,rows,rows[0]).filter(x=>x[3]).map(x=>x[1]);
 for(const b of ['The Oracle','The GOAT'])assert.ok(badges.includes(b),b);
 assert.equal(rows[0].hit,45);
 assert.equal(press.culture([rows[0]],s.winners)[0].lone.length,0);
});
test('rival forecast isolates two cards and handles equal, odd and even tiebreaks',()=>{
 const s=league.demo(),[a,b]=s.rows;
 a.tie=48;b.tie=54;s.total=null;
 const original=JSON.stringify(s);
 assert.match(press.duel(s,a,b),/50,000 simulations/);
 assert.match(press.tieGuide(s,a,b),/50 or fewer.*52 or more.*Exactly 51/);
 assert.match(press.tieGuide(s,b,a),/52 or more.*50 or fewer/);
 assert.doesNotMatch(press.tieGuide(s,a,{tie:53}),/Exactly/);
 assert.match(press.duel(s,a,{...a,num:b.num}),/Tied <b>100%/);
 assert.equal(JSON.stringify(s),original);
});
test('rival final resolves with championship total or stays tied if void',()=>{
 const s=league.demo(),a={...s.rows[0],tie:48},b={...a,num:2,tie:54};
 s.winners={...a.picks};s.total=49;
 for(const g of games.slice(1))s.winners[g.id]??='VOID';
 assert.match(press.duel(s,a,b),/Final head to head.*You ahead <b>100%/);
 s.total=51;
 assert.match(press.duel(s,a,b),/Tied <b>100%/);
 s.total=55;
 assert.match(press.duel(s,a,b),/Rival ahead <b>100%/);
 s.winners[48]='VOID';
 assert.match(press.duel(s,a,b),/Tied <b>100%.*Title game void/);
});
test('roasts use only graded picks and visible votes, skipping bonuses, voids and missed games',()=>{
 const me={picks:{2:'Tulsa',3:'Buffalo'}},others=[{picks:{2:'Kennesaw State'},name:'Secret'}];
 const s={winners:{1:'Prairie View A&M',3:'VOID',4:'Fresno State'}};
 assert.match(press.roast(s,[me,...others],me),/first result/);
 s.winners[2]='Tulsa';
 const joke=press.roast(s,[me,...others],me);
 assert.match(joke,/only one of 2 visible/);
 assert.doesNotMatch(joke,/Secret|Buffalo/);
 assert.doesNotMatch(press.roast(s,[me],me),/only one/);
 s.winners[2]='Kennesaw State';
 assert.match(press.roast(s,[me,...others],me),/blame/);
});
test('press box filters by Eastern schedule date and excludes private fields',()=>{
 const data={time:Date.parse('2026-12-17T03:00Z'),cutoff:'2026-12-18T16:00Z',
 winners:{1:'Prairie View A&M',2:'Tulsa',3:'VOID',4:'Fresno State'},
 board:[{name:'SECRET',points:5,rank:2}],mine:{key:'SECRET'},invites:['SECRET']};
 const today=press.bulletin(data,'today');
 assert.match(today.body,/San Juan Bowl/);
 assert.match(today.body,/11:00 AM ET/);
 assert.doesNotMatch(today.body,/Tulsa|SECRET|Frisco Football Classic|#invite/);
 assert.match(press.bulletin(data).body,/Tulsa/);
 data.time=Date.parse('2026-12-22T22:00Z');
 assert.doesNotMatch(press.bulletin(data).body,/Tulsa|Submit your picks/);
 assert.match(press.bulletin(data,'season').body,/Tulsa/);
});

test('weekly recap reports winner first and drops stale imported scores',()=>{
 const d={time:Date.parse('2026-12-17T03:00Z'),winners:{2:'Tulsa'},details:{2:{a:'Kennesaw State',b:'Tulsa',x:23,y:24,winner:'Tulsa'}}};
 assert.match(press.bulletin(d).body,/by 1 point\.[\s\S]*Tulsa 24–23/);
 d.winners[2]='Kennesaw State';
 assert.doesNotMatch(press.bulletin(d).body,/24–23|by 1 point/);
});
test('Drama measures chronological drawdowns and recoveries',()=>{
 const e={trend:[60,80,15,75,20].map(p=>['',100,[p,0],1])};
 const h=press.swings(e);
 assert.equal(h.fall,65);assert.equal(h.rise,60);
 assert.equal(press.swings({}).rise,0);
});
test('Chaos preserves official results, submitted cards and legal playoff paths',()=>{
 const s=league.demo();s.winners={1:'VOID',2:'Tulsa',7:'Indiana',11:'VOID'};
 const before=JSON.stringify(s);
 for(const seed of [0,.99]){
  const result=press.shuffle(s,s.rows,()=>seed);
  assert.equal(result.rows.length,6);
  for(const g of games.slice(1)){
   if(s.winners[g.id])assert.equal(result.w[g.id],s.winners[g.id]);
   else assert.ok(sides(g,result.w).includes(result.w[g.id]));
  }
 }
 assert.equal(JSON.stringify(s),before);
 s.winners={...s.rows[0].picks};
 assert.equal(press.shuffle(s,s.rows),null);
});
test('clinch proofs respect hidden rivals, pool lock, a shared finish and tiebreak risk',()=>{
 const s=league.demo();s.locked=true;s.field=2;
 const me=s.rows[0],other={...me,mine:false,num:2,tie:70,picks:{...me.picks}};
 const list=[me,other];
 s.winners={...me.picks};delete s.winners[48];
 const [a,b]=sides(games[47],s.winners);
 me.picks[48]=a;other.picks[48]=b;
 const proof=press.clinches(s,list,me);
 assert.equal(proof.certain,false);
 assert.equal(proof.triggers.length,1);assert.equal(proof.triggers[0].team,a);
 other.picks[48]=a;
 assert.equal(press.clinches(s,list,me).certain,false);
 other.tie=me.tie;
 assert.equal(press.clinches(s,list,me).certain,true);
 s.field=3;assert.equal(press.clinches(s,list,me),null);
 s.field=2;s.locked=false;assert.equal(press.clinches(s,list,me),null);
});
test('graveyard requires a verified elimination, excludes unproven zeroes and waits for lock',()=>{
 const s=league.demo();s.rows[1].best=2;s.rows[1].wins=[0,0];s.rows[2].wins=[0,0];
 const show=()=>press.paint('drama',s,league.rank(s.rows,s.winners,null));
 assert.doesNotMatch(show(),/Best possible #2/);
 s.locked=true;s.field=9;
 assert.match(show(),/Sam.*Best possible #2/);
 assert.doesNotMatch(show(),/Avery/);
});
