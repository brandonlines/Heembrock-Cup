import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const season=read('docs/season.js');
const fixture=vm.runInNewContext(season+read('docs/history.js')+';({games,points,openGame,eligibleDraft,sides,kickoff,SEASON,DEADLINE,ARCHIVE})');
const {games,points,openGame,eligibleDraft,sides,kickoff,SEASON,DEADLINE,ARCHIVE}=fixture;
const db=new PGlite();
let key;
const first='2026-12-11T20:00:00-05:00';
const between='2026-12-15T20:00:00-05:00';
const late='2026-12-17T13:00:00-05:00';
const simulate=t=>db.query("select set_config('test.cup_time',$1,false)",[t]);
const rpc=async(action,data={})=>(await db.query('select public.heembrock($1::jsonb) value',[JSON.stringify({season:SEASON,action,...data})])).rows[0].value;
const admin=(action,data={})=>rpc(action,{key,...data});
const create=async()=>{const r=await admin('create');assert.ok(r.invite,r.error);return r.invite};
const runSQL=async file=>(await db.exec(read(file).replaceAll('clock_timestamp()', "current_setting('test.cup_time')::timestamptz"))).at(-1).rows[0].private_commissioner_key;
function picksAt(t,side=0,all=false){
 const picks={};
 for(const g of games)if(all||openGame(g,Date.parse(t)))picks[g.id]=sides(g,picks)[side];
 return picks;
}
before(async()=>{
 await db.exec('create role anon; create role authenticated;');
 await simulate(first);
 key=await runSQL('supabase/setup.sql');
 assert.match(key,/^[0-9a-f]{64}$/);
 assert.match(await runSQL('supabase/setup.sql'),/Already set up/);
 await db.exec('set role anon;');
});
after(()=>db.close());
test('the 48 public matchups and ET kickoffs agree with the private schedule',async()=>{
 await db.exec('reset role');
 const rows=(await db.query('select * from heembrock_private.games order by id')).rows;
 await db.exec('set role anon');
 assert.equal(rows.length,48);
 for(const [i,g] of games.entries()){
  const row=rows[i];
  assert.equal(row.id,g.id);
  assert.equal(row.kickoff.getTime(),kickoff(g));
  assert.equal([row.team_a,row.team_b].join(),g.sides.map(x=>Number.isInteger(x)?'@'+x:x).join());
 }
 assert.equal(games.filter(g=>g.round).length,11);
 assert.equal(new Date((await rpc('public')).cutoff).toISOString(),DEADLINE);
 for(const [yr,n,sum] of [[2023,21,478],[2024,20,444]]){
  const a=ARCHIVE[yr];assert.equal(a.rows.length,n);assert.equal(a.final,yr===2023);
  assert.equal(a.rows.reduce((s,r)=>s+r[1],0),sum);
  assert.ok(a.rows.every(([i])=>/^(?:[A-Z]\.){1,2}$/.test(i)));
 }
});
test('direct table access and privileged helpers are denied',async()=>{
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const statement of ['select * from heembrock_private.cards','select * from heembrock_private.pool',
    'select heembrock_private.admin_view(null)','select heembrock_private.initialize()','delete from heembrock_private.entries']){
    await assert.rejects(db.exec(statement),/permission denied/);
  }
  assert.ok((await rpc('manage',{key:'wrong'})).error);
  assert.ok((await rpc('me',{key:'unknown'})).error);
 }
 await db.exec('set role anon');
});
test('reject incomplete or impossible cards, including picks added after kickoff',async()=>{
 await simulate(between);
 const id=await create(),valid=picksAt(between);
 for(const picks of [{},{...valid,1:'South Carolina State'},{...valid,2:'Tulsa'},{...valid,3:'Utah'},{...valid,46:'Utah'},{...valid,48:null},{...valid,88:'extra'}]){
  assert.ok((await rpc('submit',{key:id,picks,tie:50})).error);
 }
 for(const tie of [null,-1,0.5,345,'123'])assert.ok((await rpc('submit',{key:id,picks:valid,tie})).error);
 assert.equal((await rpc('me',{key:id})).entry,null);
 const vector=picksAt(first,1);
 const clean=eligibleDraft({...vector,10:games[9].sides[0]},Date.parse(first),{});
 assert.ok(!clean[34]&&!clean[47]&&!clean[48]&&clean[46]);
});
test('independent Tuesday cutoffs and Wednesday lock, including exact boundaries',async()=>{
 const cards=[];
 const cases=[
  [first,47,50],['2026-12-12T12:00:00-05:00',47,50],
  ['2026-12-15T17:29:59-05:00',47,50],['2026-12-15T17:30:00-05:00',46,49],
  [between,46,49],['2026-12-15T21:00:00-05:00',45,48],
  ['2026-12-16T19:30:00-05:00',44,47],[late,44,47]
 ];
 for(const [stamp,n,expected] of cases){
  await simulate(stamp);
  const id=await create(),picks=picksAt(stamp);
  assert.equal(Object.keys(picks).length,n);
  const r=await rpc('submit',{picks,key:id,tie:55,stamp:first});
  assert.ok(r.entry,r.error);
  assert.equal(Date.parse(r.entry.stamp),Date.parse(stamp));
  cards.push({id,picks,stamp,expected});
 }
 const winners=picksAt(first,0,true);delete winners[1];
 const current=(await admin('manage')).settings;
 const saved=await admin('scores',{winners,version:current.version,total:56});
 assert.ok(!saved.error,saved.error);
 assert.ok((await admin('scores',{winners,version:current.version,total:56})).error);
 for(const {id,picks,stamp,expected} of cards){
  const mine=(await rpc('public',{key:id})).mine;
  assert.equal(mine.points,expected);
  assert.equal(mine.points,games.reduce((sum,g)=>sum+points(g,Date.parse(stamp),picks[g.id],winners[g.id]),0));
 }
 assert.equal((await rpc('public')).board.length,0);
 assert.equal((await rpc('public')).mine,null);
});
test('one receipt, profile consent and deletion, key rotation, standings and archive',async()=>{
 await simulate(first);
 const id=await create(),picks=picksAt(first,1),profile={email:'demo@example.invalid',name:'Demo',visible:false};
 await rpc('profile',{key:id,profile});
 const responses=await Promise.all([55,60].map(tie=>rpc('submit',{key:id,tie,picks})));
 assert.equal(responses.filter(r=>r.entry).length,1);
 const saved=responses.find(r=>r.entry).entry;
 assert.equal((await rpc('public')).board.length,0);
 await rpc('profile',{key:id,profile:{...profile,visible:true}});
 const pub=await rpc('public');
 assert.equal(pub.board[0].name,'Demo');
 assert.equal(pub.board[0].points,3);
 assert.ok(pub.board[0].rank>1);
 for(const hidden of [profile.email,id,saved.receipt,'"picks"','"key_hash"'])assert.ok(!JSON.stringify(pub).includes(hidden));
 await rpc('delete',{key:id});
 assert.equal((await rpc('public')).board.length,0);
 assert.deepEqual((await rpc('me',{key:id})).entry,saved);
 const manager=await admin('manage');
 const card=manager.entries.find(e=>e.receipt===saved.receipt);
 assert.equal(card.profile,null);
 const fresh=(await admin('rotate',{id:card.id})).invite;
 assert.ok((await rpc('me',{key:id})).error);
 assert.deepEqual((await rpc('me',{key:fresh})).entry,saved);
 assert.ok((await rpc('submit',{key:fresh,picks,tie:0})).error);
 assert.ok((await admin('archive',{year:2025,rows:[['Full Name',8]],final:false})).error);
 const rows=[['A.B.',42],['Z.',35]];
 assert.ok(!(await admin('archive',{year:2025,rows,final:true})).error);
 assert.deepEqual((await rpc('public')).archive[2025].rows,rows);
 await db.exec('reset role');
 await assert.rejects(db.exec('update heembrock_private.entries set tie=1'),/permanent/);
 await assert.rejects(db.exec('delete from heembrock_private.entries'),/permanent/);
 await db.exec('set role anon');
});
test('Friday lock, commissioner override, and no changes to sealed cards',async()=>{
 await simulate(DEADLINE);
 const id=await create(),picks=picksAt(DEADLINE);
 assert.match((await rpc('submit',{key:id,picks,tie:0})).error,/closed/);
 const update=async closed=>{
  const {settings:{version}}=await admin('manage');
  const updated=await admin('settings',{version,cutoff:new Date(Date.parse(DEADLINE)+900000).toISOString(),reason:'Test extension',closed});
  assert.ok(updated.settings,updated.error);
 };
 await update(true);
 assert.ok((await rpc('submit',{key:id,picks,tie:0})).error);
 await update(false);
 assert.ok((await rpc('submit',{key:id,picks,tie:0})).entry);
 assert.ok((await rpc('submit',{key:id,picks,tie:1})).error);
 await simulate(first);
 await admin('settings',{version:(await admin('manage')).settings.version,cutoff:DEADLINE,reason:'Restore deadline',closed:false});
});

test('the static frontend submits via the Supabase RPC and retrieves the same locked receipt',async()=>{
 await simulate(between);
 const id=await create();
 const script=read('docs/app.js'), html=read('docs/index.html');
 const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(scripts,['config.js','season.js','history.js','app.js']);
 async function open(invite){
  const nodes={},saved={};
  function node(name){
   return nodes[name]??={innerHTML:'',addEventListener(){},focus(){},scrollIntoView(){},
    getBoundingClientRect:()=>({top:0}),querySelectorAll:()=>[node('a'),node('b')],
    querySelector:()=>null,showModal(){this.open=true},close(){this.open=false}};
  }
  const cx=vm.createContext({URLSearchParams,AbortSignal,TextEncoder,crypto,Intl,
   location:{hash:'#invite='+invite},document:{querySelector:node,addEventListener(){}},
   window:{addEventListener(){},scrollBy(){},scrollTo(){}},setInterval(){},setTimeout(){},clearTimeout(){},
   localStorage:{getItem:k=>saved[k]||null,setItem:(k,v)=>saved[k]=v},
   fetch:async(url,init)=>{
    assert.equal(url,'https://test.supabase.co/rest/v1/rpc/heembrock');
    assert.equal(init.headers.apikey,'sb_publishable_test');
    const {payload}=JSON.parse(init.body);
    const result=await rpc(payload.action,payload);
    return {ok:true,json:async()=>result};
   }});
  const run=s=>vm.runInContext(s,cx);
  run('const SUPABASE_URL="https://test.supabase.co",SUPABASE_PUBLISHABLE_KEY="sb_publishable_test";');
  run(season);run(read('docs/history.js'));await run(script);
  assert.ok(run('connected'));return run;
 }
 const client=await open(id);
 assert.equal(client('available().length'),46);
 client('pick(1,0);pick(2,0)');assert.equal(client('count()'),0);
 client('card.tie=50; for(const g of available()) pick(g.id,0);review();confirmCard()');
 assert.equal(client('count()'),46);
 await client('seal()');assert.ok(client('locked()'));
 const again=await open(id);
 assert.equal(again('sealed.receipt'),client('sealed.receipt'));
 await again('editProfile({name:"Public",email:"",visible:true})');
 assert.ok(again('publicData.board.some(x=>x.name==="Public")'));
 await again('editProfile(null)');
 assert.ok(again('locked()&&!card.profile.name'));
});
test('commissioner key recovery invalidates only the old key',async()=>{
 const previous=key;
 await db.exec('reset role');
 key=await runSQL('supabase/reset-commissioner.sql');
 await db.exec('set role anon');
 assert.ok((await rpc('manage',{key:previous})).error);
 assert.ok((await admin('manage')).entries.length);
});
