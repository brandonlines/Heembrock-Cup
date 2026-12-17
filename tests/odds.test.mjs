import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const fixture=vm.runInNewContext(['season','league','odds'].map(f=>read('docs/'+f+'.js')).join('\n')+
 ';({cupOdds,cupModel,poolLeague,games,sides,SEASON,DEADLINE,leagueAdminData})',{atob,myLabel:''});
const {cupOdds,cupModel,poolLeague,games,sides,SEASON,DEADLINE,leagueAdminData}=fixture;
const demo=poolLeague.demo();
const db=new PGlite();
const sql=async(q,args=[])=>(await db.query(q,args)).rows;
const tick=()=>db.exec('select heembrock_private.odds_tick(); select heembrock_private.insights_tick()');
const setup=read('supabase/setup.sql').replaceAll('clock_timestamp()',"'2026-12-11T20:00:00-05:00'::timestamptz");
let key;
const api=async(action,data={})=>{
 const r=(await sql('select public.heembrock($1::jsonb) as r',[JSON.stringify({action,season:SEASON,...data})]))[0].r;
 assert.ok(!r.error,r.error);return r;
};
const admin=(action='manage',data={})=>api(action,{...data,key});
const update=async(action,data)=>admin(action,{version:(await admin()).settings.version,...data});
const close=closed=>update('settings',{closed,cutoff:DEADLINE,reason:'Test closure'});
const score=(winners,total=null)=>update('scores',{winners,total});
const cards=[];
before(async()=>{
 await db.exec('create role anon;create role authenticated;');
 key=(await db.exec(setup)).at(-1).rows[0].private_commissioner_key;
 for(const e of demo.rows){
  const {invite}=await admin('create');
  await api('profile',{key:invite,profile:{name:e.name,email:'',visible:false}});
  const r=await api('submit',{key:invite,picks:e.picks,tie:e.tie,leagueMode:e.num===3?'private':'name'});
  cards.push({key:invite,receipt:r.entry.receipt});
 }
});
after(()=>db.close());

test('server and browser use the identical 2026 snapshot and all 2,048 legal paths',async()=>{
 const model=(await sql('select heembrock_private.odds_model() as model'))[0].model;
 assert.deepEqual(model,JSON.parse(JSON.stringify(cupModel)));
 assert.equal(model.weights.length,2048);
 assert.equal(Object.keys(model.finals).length,72);
 assert.ok(model.weights.every(w=>w>0));
 const {paths,mass}=cupOdds.branches({});
 assert.equal(paths.length,2048);assert.ok(Math.abs(mass-1e9)<100);
 const dbPaths=await sql("select play::text as bits, mass::int as mass,encode(totals,'hex') as dist from heembrock_private.odds_brackets(0::bit(48))");
 const lookup=new Map(dbPaths.map(r=>[r.bits,r]));
 assert.equal(lookup.size,2048);
 let prev=0;
 for(const {scores,mass,dist} of paths){
  const bits=Array(48).fill('0');
  for(const g of games.filter(g=>g.round)){
   assert.ok(sides(g,scores).includes(scores[g.id]));
   const t=model.teams.indexOf(scores[g.id]);
   bits[(g.id<=10?0:g.id<=41?12:g.id<48?24:36)+t]='1';
  }
  const row=lookup.get(bits.join(''));
  assert.equal(row.mass,mass-prev);
  assert.equal(row.dist,Buffer.from(dist,'binary').toString('hex'));
  prev=mass;
 }
 const {paths:filtered}=cupOdds.branches({7:'Indiana',40:'Indiana'});
 assert.ok(filtered.length>0&&filtered.every(p=>p.scores[7]==='Indiana'&&p.scores[40]==='Indiana'));
});

const installDay=()=>db.exec(read('supabase/game-day.sql').replace('clock_timestamp()>=s.cutoff',"'2026-12-17T10:00-05'::timestamptz>=s.cutoff"));
const day=async(key,extra={})=>(await sql('select public.heembrock_day($1::jsonb) r',[JSON.stringify({season:SEASON,action:'day',key,...extra})]))[0].r;
test('Game Day requires a submitted, active card even before close and honors early consent',async()=>{
 await installDay();await installDay();
 const draft=(await admin('create')).invite;
 await db.exec('set role anon');
 for(const k of [undefined,'bad',key,draft])assert.ok((await day(k)).error);
 const a=cards[0].key,b=cards[1].key,c=cards[2].key;
 const old=await api('me',{key:b});
 assert.equal((await day(a)).rows.length,1);
 assert.ok((await day(c,{action:'early',enabled:true,mode:'name'})).error);
 await day(b,{action:'early',enabled:true,mode:'name'});
 const group=await day(a);
 assert.equal(group.field,6);assert.equal(group.rows.length,2);
 assert.equal(group.rows.find(r=>!r.mine).name,'Sam');
 assert.doesNotMatch(JSON.stringify(group),/Avery|receipt|email|key_hash|stamp/);
 await day(b,{action:'early',enabled:false,mode:'name'});
 assert.equal((await day(a)).rows.length,1);
 assert.deepEqual((await api('me',{key:b})).entry,old.entry);
 await db.exec('reset role');
 await tick();
 const f=await day(a);
 assert.equal(f.n,50000);
 assert.equal(f.rows[0].trend.length,1);
 assert.equal(Object.values(f.lab.hist).reduce((a,b)=>a+b,0),50000);
 assert.equal(f.lab.route.length,120);
 assert.equal(f.lab.best,1);
 assert.equal(f.lab.worst,6);
 assert.equal(f.lab.rivals,undefined);
 assert.ok(f.lab.extra>=f.lab.firsts);
 assert.equal(f.rows[0].place,1);
 assert.deepEqual(Object.keys(f.guide),['2','3']);
 for(const [[n,w],[m,v]] of Object.values(f.guide)){
  assert.equal(n+m,50000);
  assert.equal(w+v,f.rows[0].wins.reduce((a,b)=>a+b));
 }
 assert.ok(Math.abs(f.guide[2][0][0]/50000-.312097)<.01);
 await score({2:'Tulsa',3:'North Texas',4:'Fresno State',5:'UConn',6:'Alabama'});
 await tick();
 const next=await day(a);
 assert.equal(next.rows[0].trend.length,2);
 assert.equal(next.rows[0].previous,1);
 assert.ok(next.guide[7][0][0]>0);
 await score({});
});


test('50,000 finishes include private cards, honor lockout and closely agree across independent RNGs',async()=>{
 await score(demo.winners);
 assert.deepEqual((await admin()).forecast,{});
 await tick();
 const a=await admin(), f=a.forecast;
 assert.equal(f.n,50000);
 const local=cupOdds.simulate(demo);
 assert.equal(local.n,50000);
 assert.equal(cupOdds.simulate({...demo,field:demo.field+1}),null);
 const projected=leagueAdminData(a);
 for(const i of demo.rows.keys()){
  const id=a.entries.find(e=>e.receipt===cards[i].receipt).id;
  const [solo,tied]=f.counts[id];
  assert.ok(Math.abs(solo-local.counts[i+1][0])<600);
  assert.ok(Math.abs(tied-local.counts[i+1][1])<110);
  assert.deepEqual(projected.forecast.counts[projected.rows.find(r=>r.name===demo.rows[i].name).num],f.counts[id]);
 }
 assert.ok(Object.values(f.counts).reduce((s,v)=>s+v[0]+v[1],0)>=50000);
 assert.equal((await api('public',{key:cards[0].key})).mine.forecast,null);
 assert.ok(!JSON.stringify(await api('public')).includes('"counts"'));
 await close(true);
 const group=await api('league',{key:cards[0].key});
 assert.equal(group.field,6);assert.equal(group.rows.length,5);
 assert.equal(Object.keys(group.forecast.counts).length,5);
 assert.equal(group.forecast.n,50000);
 for(const row of group.rows){
  const uid=a.entries.find(e=>e.profile.name===row.name).id;
  assert.deepEqual(group.forecast.counts[row.num],f.counts[uid]);
 }
 for(const e of a.entries)assert.ok(!JSON.stringify(group).includes(e.id));
 const privateMine=(await api('public',{key:cards[2].key})).mine;
 assert.deepEqual(privateMine.forecast.wins,f.counts[a.entries.find(e=>e.profile.name==='Avery').id]);
 assert.equal(privateMine.forecast.counts,undefined);
 const privateView=await api('league',{key:cards[2].key});
 assert.equal(privateView.rows.length,6);
 await tick();assert.deepEqual((await admin()).forecast,f);
 await db.exec(setup);await installDay();assert.deepEqual((await admin()).forecast,f);
 await close(false);
 assert.equal((await api('public',{key:cards[2].key})).mine.forecast,null);
 await close(true);
});

test('official outcomes, corrected results and exclusion invalidate old percentages immediately',async()=>{
 const first={...demo.rows[0].picks};
 const old=await admin();
 await score(first,54);
 assert.deepEqual((await admin()).forecast,{});
 assert.equal((await api('public',{key:cards[0].key})).mine.forecast.wins,null);
 await tick();
 const a=await admin();
 assert.equal(a.forecast.n,1);
 const finalDay=await day(cards[0].key);
 assert.equal(finalDay.rows.length,5);
 assert.equal(finalDay.rows.find(e=>e.mine).place,1);
 assert.equal(finalDay.guide,null);
 assert.equal(finalDay.lab.avgPts,50);
 assert.equal(finalDay.lab.best,1);
 assert.equal(finalDay.lab.worst,1);
 assert.equal(finalDay.lab.podium,1);
 assert.equal(finalDay.lab.last,0);
 assert.equal(finalDay.locked,true);
 for(const e of a.entries)assert.ok(!JSON.stringify(finalDay).includes(e.id));
 const id=a.entries.find(e=>e.receipt===cards[0].receipt).id;
 assert.deepEqual(a.forecast.counts[id],[1,0]);
 assert.equal(a.entries.find(e=>e.id===id).points,50);
 await update('exclude',{id,excluded:true});
 assert.ok((await day(cards[0].key)).error);
 assert.deepEqual((await admin()).forecast,{});
 await tick();
 assert.equal((await admin()).forecast.counts[id],undefined);
 await update('exclude',{id,excluded:false});
 await score({...demo.rows[1].picks,2:'VOID',3:'VOID',48:'VOID'});
 assert.deepEqual((await admin()).forecast,{});
 await tick();
 const b=await admin();
 assert.deepEqual(b.forecast.counts[id],[0,0]);
 assert.deepEqual(b.forecast.counts[b.entries.find(e=>e.receipt===cards[1].receipt).id],[1,0]);
 assert.deepEqual(b.entries.map(e=>e.picks),old.entries.map(e=>e.picks));
});

test('same picks can share first, move on title total alone, or tie with a void title',async()=>{
 await close(false);
 const k=(await admin('create')).invite;
 const {entry}=await api('submit',{key:k,picks:demo.rows[0].picks,tie:50});
 await close(true);
 const {entries}=await admin(),ids=[cards[0].receipt,entry.receipt].map(r=>entries.find(e=>e.receipt===r).id);
 for(const [title,total,expected] of [[demo.rows[0].picks[48],52,[[0,1],[0,1]]],
   [demo.rows[0].picks[48],53,[[1,0],[0,0]]],['VOID',null,[[0,1],[0,1]]]]){
  const w={...demo.rows[0].picks,48:title};
  await score(w,total);await tick();
  const {forecast}=await admin();
  assert.deepEqual(ids.map(id=>forecast.counts[id]),expected);
  const local=cupOdds.simulate({field:2,rows:[demo.rows[0],{...demo.rows[0],num:2,tie:50}],winners:w,total});
  assert.deepEqual(JSON.parse(JSON.stringify(Object.values(local.counts))),expected);
 }
});

test('a single undecided Tuesday bonus follows the original model probability and missing picks never get credit',()=>{
 const p=demo.rows[0],winners={...p.picks},q={...p,num:2,picks:{...p.picks}};
 delete winners[2];
 q.picks[2]=games[1].sides.find(x=>x!==p.picks[2]);
 const calc=()=>cupOdds.simulate({field:2,rows:[p,q],winners,total:p.tie});
 const f=calc(),a=games[1].sides[0]===p.picks[2]?1:2;
 assert.ok(Math.abs(f.counts[a][0]/f.n-.312097)<.01);
 assert.equal(f.counts[1][0]+f.counts[2][0],50000);
 delete q.picks[2];const missed=calc();
 assert.equal(missed.counts[2][0],0);
 assert.equal(missed.counts[1][1],missed.counts[2][1]);
 assert.equal(missed.counts[1][0]+missed.counts[1][1],50000);
});

test('optional core export is read-only and preserves row counts and sealed records',async()=>{
 const before=await admin();
 await db.exec('begin read only');
 const snapshot=await sql(read('supabase/export-pool.sql'));
 await db.exec('commit');
 assert.equal(Number(snapshot[0].expected_rows),snapshot.length);
 assert.equal(snapshot.filter(x=>x.source_table==='games').length,48);
 assert.equal(snapshot.filter(x=>x.source_table==='entries').length,before.entries.length);
 assert.deepEqual(before,await admin());
});
