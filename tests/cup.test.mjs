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

 const script=read('docs/app.js'), html=read('docs/index.html');
 const scripts=[...html.matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(scripts.map(src=>src.split('?')[0]),['config.js','season.js','history.js','cup.js','league.js','odds.js','gameday.js','press.js','club.js','app.js']);
  assert.equal(read('index.html').replaceAll('"docs/','"'),html);
async function open(invite="",saved={},mail=null){
  const nodes={};
  function node(name){
   return nodes[name]??={innerHTML:'',classList:{toggle(){}},insertAdjacentHTML(_,s){this.innerHTML=s+this.innerHTML},addEventListener(){},focus(){},scrollIntoView(){},
    getBoundingClientRect:()=>({top:0}),querySelectorAll:()=>[node('a'),node('b')],
    querySelector:()=>null,showModal(){this.open=true},close(){this.open=false}};
  }
  const cx=vm.createContext({atob,URLSearchParams,AbortSignal,TextEncoder,crypto,Intl,
   location:{hash:invite?'#invite='+invite:'',origin:'https://host.test',pathname:'/pool/'},
   history:{replaceState(a,b,url){cx.location.hash='#'+url.split('#').at(-1)}},
   FormData:class {constructor(form){return Object.entries(form.values||{})}},document:{querySelector:node,addEventListener(){}},
   window:{addEventListener(){},scrollBy(){},scrollTo(){}},setInterval(){},setTimeout(){},clearTimeout(){},
   localStorage:{getItem:k=>saved[k]||null,setItem:(k,v)=>saved[k]=v,removeItem:k=>delete saved[k]},
   fetch:async(url,init)=>{
    if(mail&&url.startsWith('https://test.supabase.co/auth/v1/')){
      assert.equal(init.headers.apikey,'sb_publishable_test');
      assert.equal(init.headers.Authorization,undefined);
      assert.equal(init.credentials,'omit');
      const response=mail.send(url.split('/').at(-1),JSON.parse(init.body));
      return {ok:!response.status,status:response.status||200,json:async()=>response};
    }
    if(url==='https://test.supabase.co/rest/v1/rpc/heembrock_day')return {status:404,json:async()=>({code:'PGRST202'})};
    assert.equal(url,'https://test.supabase.co/rest/v1/rpc/heembrock');
    assert.equal(init.headers.apikey,'sb_publishable_test');
    const {payload}=JSON.parse(init.body);
    if(init.headers.Authorization){
      assert.equal(init.headers.Authorization,'Bearer simulated-token');
      assert.ok(['join','verifyContact'].includes(payload.action));
      await db.exec("set role authenticated; select set_config('test.uid','01010101-1111-4000-8000-111111111111',false);");
    }
    let result;
    try{result=await rpc(payload.action,payload)}
    finally{if(init.headers.Authorization)await db.exec("reset role; select set_config('test.uid','',false); set role anon;")}
    return {ok:true,json:async()=>result};
   }});
  const run=s=>vm.runInContext(s,cx);
  run('const SUPABASE_URL="https://test.supabase.co",SUPABASE_PUBLISHABLE_KEY="sb_publishable_test";');
  // Initial render precedes the first server response. Use the fixture clock there too.
  const simulated=(await db.query("select current_setting('test.cup_time') stamp")).rows[0].stamp;
  run('Date.now = () => '+Date.parse(simulated));
  run(season);run(read('docs/history.js'));run(read('docs/cup.js'));run(read('docs/league.js'));run(read('docs/odds.js'));run(read('docs/press.js'));run(read('docs/club.js'));await run(script);
  assert.ok(run('connected'));return run;
 }
test('the static frontend submits via the Supabase RPC and retrieves the same locked receipt',async()=>{
 await simulate(between);
 const id=await create();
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

const access=async(enabled=true,verify=false)=>admin('access',{enabled,verify,version:(await admin('manage')).settings.version});
const exclude=async(id,excluded)=>admin('exclude',{id,excluded,version:(await admin('manage')).settings.version});
const player=(name='Alpha',email='home@example.test',visible=false)=>({name,email,visible});
test('shared registration, family entries, duplicate protection, rotation and privacy',async()=>{
 await simulate(first);
 const before=await admin('manage');
 assert.equal(before.access.enabled,false);
 assert.ok((await rpc('access',{key:'bad',enabled:true,verify:false,version:before.settings.version})).error);
 assert.ok((await rpc('join',{code:'',profile:player()})).error);
 const {code}=await access();
 assert.match(code,/^[0-9A-F]{16}$/);
 assert.deepEqual((await rpc('public')).access,{enabled:true,verify:false});
 for(const data of [await rpc('public'),await admin('manage')]){
  for(const secret of [code,'registration_salt','code_hash','registration_hash','admin_hash','key_hash'])
   assert.ok(!JSON.stringify(data).includes(secret));
 }
 for(const bad of [null,'',key,'12345','0000-0000-0000-0000']){
  assert.ok((await rpc('checkCode',{code:bad})).error);
  assert.ok((await rpc('join',{code:bad,profile:player()})).error);
 }
 for(const p of [null,{},player(' '),player('Alpha',''),player('Alpha','bad'),player('Alpha','a@example.com','true')])
  assert.ok((await rpc('join',{code,profile:p})).error);
 const pretty=code.toLowerCase().match(/.{4}/g).join('-');
 const a=await rpc('join',{code:pretty,profile:player(),key});
 assert.ok(a.invite,a.error);
 assert.equal(a.profile.visible,false);
 assert.ok((await rpc('manage',{key:a.invite})).error);
 assert.ok((await rpc('me',{key:code})).error);
 assert.ok((await rpc('join',{code,profile:player(' ALPHA ',' HOME@Example.test')})).error);
 const b=await rpc('join',{code,profile:player('Beta')});
 assert.ok(b.invite,b.error);
 assert.notEqual(a.invite,b.invite);
 assert.equal((await admin('manage')).invites.length,before.invites.length+2);
 assert.ok((await rpc('profile',{key:b.invite,profile:player()})).error);
 const receipt=(await rpc('submit',{key:a.invite,picks:picksAt(first),tie:51})).entry;
 assert.ok(receipt);
 assert.equal((await rpc('me',{key:b.invite})).entry,null);
 assert.ok((await rpc('submit',{key:a.invite,picks:picksAt(first,1),tie:42})).error);
 await rpc('delete',{key:a.invite});
 assert.ok((await rpc('join',{code,profile:player()})).error);
 assert.ok(!JSON.stringify(await rpc('public')).includes('home@example.test'));
 const next=await access();
 assert.notEqual(next.code,code);
 assert.ok((await rpc('join',{code,profile:player('Delta')})).error);
 await simulate(DEADLINE);
 assert.match((await rpc('join',{code:next.code,profile:player('Delta')})).error,/closed/);
 await simulate(first);
 await access(false);
 assert.ok((await rpc('join',{code:next.code,profile:player('Delta')})).error);
 assert.deepEqual((await rpc('me',{key:a.invite})).entry,receipt);
 assert.equal((await rpc('me',{key:b.invite})).profile.name,'Beta');
});
test('excluding a card removes it from rankings and blocks submissions without changing receipts',async()=>{
 const {code}=await access();
 const a=await rpc('join',{code,profile:player('Gamma','test@example.test',true)});
 const id=(await admin('manage')).invites.find(c=>c.label===a.label).id;
 assert.ok((await rpc('exclude',{key:a.invite,id,excluded:true})).error);
 await exclude(id,true);
 assert.match((await rpc('submit',{key:a.invite,picks:picksAt(first),tie:44})).error,/excluded/);
 await exclude(id,false);
 const receipt=(await rpc('submit',{key:a.invite,picks:picksAt(first),tie:44})).entry;
 const field=(await rpc('public',{key:a.invite})).mine.field;
 assert.ok((await rpc('public')).board.some(x=>x.name==='Gamma'));
 await exclude(id,true);
 const board=await rpc('public',{key:a.invite});
 assert.equal(board.mine,null);
 assert.ok(!board.board.some(x=>x.name==='Gamma'));
 assert.deepEqual((await rpc('me',{key:a.invite})).entry,receipt);
 await exclude(id,false);
 assert.equal((await rpc('public',{key:a.invite})).mine.field,field);
 assert.deepEqual((await rpc('me',{key:a.invite})).entry,receipt);
});
test('optional verified registration checks the Supabase identity, email and confirmation',async()=>{
 await db.exec(`reset role; create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
 insert into auth.users values('01010101-1111-4000-8000-111111111111','example@example.test',null);
 set role anon;`);
 const {code}=await access(true,true);
 const data={code,profile:player('V','example@example.test'),verified:true};
 assert.equal((await rpc('checkCode',{code})).verify,true);
 assert.match((await rpc('join',data)).error,/Verify/);
 await db.exec("set role authenticated; select set_config('test.uid','01010101-1111-4000-8000-111111111111',false);");
 assert.match((await rpc('join',data)).error,/Verify/);
 await db.exec("reset role; update auth.users set email_confirmed_at=now(); set role authenticated;");
 assert.match((await rpc('join',{...data,profile:player('V','different@example.test')})).error,/Verify/);
 const r=await rpc('join',data);
 assert.ok(r.invite,r.error);
 await db.exec("reset role; select set_config('test.uid','',false); set role anon;");
 const verified=async()=>(await admin('manage')).invites.find(c=>c.label===r.label).verified;
 assert.equal(await verified(),true);
 await rpc('profile',{key:r.invite,profile:player('V','different@example.test')});
 assert.equal(await verified(),false);
 await access(false);
});

test('a commissioner can join, preserve a draft, switch roles, share safely and submit once',async()=>{
 await simulate(first);
 const saved={},client=await open('',saved);
 client('pick(2,1);card.tie=49;persist()');
 const login=()=>client('submitForm({id:"login",values:{secret:"'+key+'"}})');
 await login();
 assert.equal(client('section'),'admin');
 assert.match(client('main.innerHTML'),/Create shared code/);
 await client('submitForm({id:"access"})');
 const code=client('document.querySelector("#playNow").poolCode');
 assert.match(code,/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/);
 assert.ok(client('modal.innerHTML').includes('https://host.test/pool/'));
 assert.ok(!client('modal.innerHTML').includes(key));
 await client('click({dataset:{action:"playNow"},poolCode:"'+code+'"})');
 assert.match(client('modal.innerHTML'),/Create my card/);
 assert.ok(!client('modal.innerHTML').includes('name="visible" checked'));
 const register={id:'join',values:{name:'Coach',email:'coach@example.test',code}};
 await client('submitForm('+JSON.stringify(register)+')');
 const token=client('key');
 assert.notEqual(key,token);
 assert.equal(client('location.hash'),'#invite='+token);
 assert.equal(client('card.profile.visible'),false);
 assert.equal(client('card.tie'),49);
 assert.equal(client('card.picks[2]'),'Tulsa');
 assert.match(client('modal.innerHTML'),/Save your private link/);
 assert.match(client('main.innerHTML'),/Manage pool/);
 assert.equal((await open('',saved))('count()'),0);
 const again=await open(token,saved);
 assert.equal(again('card.picks[2]'),'Tulsa');
 assert.ok(!again('adminKey'));
 await client('adminLogin()');
 assert.match(client('main.innerHTML'),/My picks/);
 assert.match(client('main.innerHTML'),/Coach/);
 await client('submitForm({id:"access"})');
 const group=client('modal.innerHTML');
 assert.ok(!group.includes('#invite=')&&!group.includes(token)&&!group.includes(key));
 await client('click({dataset:{action:"myPicks"}})');
 assert.equal(client('key'),token);
 assert.equal(client('card.picks[2]'),'Tulsa');
 await client('for(const g of available()) if(!card.picks[g.id]) pick(g.id,0); seal()');
 const receipt=client('sealed.receipt');
 assert.ok(receipt);
 await client('adminLogin()');
 assert.ok(client('adminData.entries.some(x=>x.receipt===sealed.receipt)'));
 client('logout()');
 assert.ok(client('locked()&&!adminKey&&!adminData'));
 assert.equal(client('sealed.receipt'),receipt);
 assert.equal((await rpc('me',{key:token})).entry.receipt,receipt);
 assert.ok((await rpc('submit',{key:token,tie:1,picks:picksAt(first)})).error);
 assert.ok((await rpc('submit',{key,tie:1,picks:picksAt(first)})).error);
 for(const privateValue of [key,token,code,'coach@example.test'])assert.ok(!JSON.stringify(saved).includes(privateValue));
});
test('reapplying the setup keeps the active code, commissioner, private links and sealed entries',async()=>{
 const {code}=await access();
 const a=await rpc('join',{code,profile:player('Retained')});
 const r=await rpc('submit',{key:a.invite,picks:picksAt(first),tie:51});
 const before=await admin('manage');
 await db.exec('reset role');
 assert.match(await runSQL('supabase/setup.sql'),/key is unchanged/);
 await db.exec('set role anon');
 assert.deepEqual(await admin('manage'),before);
 assert.deepEqual((await rpc('me',{key:a.invite})).entry,r.entry);
 assert.ok((await rpc('join',{code,profile:player('New player')})).invite);
});

test('existing shared code can opt in to email verification and roll back without rotation',async()=>{
 const sql=read('supabase/enable-email-verification.sql');
 async function run(query){
  await db.exec('reset role');
  try{return (await db.exec(query)).at(-1).rows[0].result}
  finally{await db.exec('set role anon')}
 }
 await access(false);
 assert.match(await run(sql),/No active code/);
 const {code}=await access();
 const previous=await admin('manage');
 assert.match(await run(sql),/Updated/);
 assert.match(await run(sql),/Already configured/);
 assert.equal((await rpc('checkCode',{code})).verify,true);
 const current=await admin('manage');
 assert.equal(current.settings.version,previous.settings.version+1);
 assert.deepEqual(current.entries,previous.entries);
 assert.deepEqual(current.invites,previous.invites);
 assert.match(await run(sql.replace('values (true)','values (false)')),/Updated/);
 assert.equal((await rpc('checkCode',{code})).verify,false);
});
function mockMailbox(){
 const calls=[];
 return {calls,send(path,body){
  calls.push([path,body]);
  if(path==='otp')return {};
  assert.equal(path,'verify');
  if(body.token!=='01234567')return {status:403,code:'otp_expired'};
  return {access_token:'simulated-token',refresh_token:'mock-refresh',user:{email:body.email,email_confirmed_at:first}};
 }};
}
test('commissioner delivery test verifies a code without creating a player, changing access or storing a session',async()=>{
 const mail=mockMailbox(),saved={},client=await open('',saved,mail);
 const start=()=>client('submitForm({id:"testDelivery",values:{email:"tester@example.test"}})');
 await assert.rejects(start(),/Sign in/);
 assert.equal(mail.calls.length,0);
 await client('submitForm({id:"login",values:{secret:"'+key+'"}})');
 const before=await admin('manage');
 client('emailSetup()');
 assert.match(client('modal.innerHTML'),/Email setup/);
 await start();
 const confirm=otp=>client('submitForm({id:"verify",registration:document.querySelector("#verify").registration,values:{otp:"'+otp+'"}})');
 await assert.rejects(confirm('999999'),/invalid or expired/);
 await client('click({dataset:{action:"resendEmail"}})');
 await confirm('01234567');
 assert.deepEqual(mail.calls.map(([k])=>k),['otp','verify','otp','verify']);
 assert.deepEqual(mail.calls[0][1],{email:'tester@example.test',create_user:true});
 assert.deepEqual(mail.calls.at(-1)[1],{email:'tester@example.test',token:'01234567',type:'email'});
 assert.match(client('modal.innerHTML'),/Email test passed/);
 assert.deepEqual(before,await admin('manage'));
 assert.equal(client('key'),'');
 assert.equal(client('section'),'admin');
 assert.doesNotMatch(JSON.stringify(saved)+client('modal.innerHTML'),/simulated-token|mock-refresh|01234567/);
 const template=read('docs/verification-email.html');
 assert.equal((template.match(/\{\{ \.Token \}\}/g)||[]).length,1);
 assert.doesNotMatch(template,/href=|src=|ConfirmationURL|<script/i);
});
test('verified entry checks the pool code before requesting mail and binds the verified address to the new card',async()=>{
 const {code}=await access(true,true);
 const saved={},mail=mockMailbox(),client=await open('',saved,mail);
 const register=code=>client('register('+JSON.stringify({name:'Receiver',email:'Example@example.test',code})+')');
 await assert.rejects(register('invalid'),/shared code/);
 assert.equal(mail.calls.length,0);
 await register(code);
 assert.equal(client('key'),'');
 assert.deepEqual(mail.calls[0][1],{email:'example@example.test',create_user:true});
 await client('submitForm({id:"verify",registration:document.querySelector("#verify").registration,values:{otp:"01234567"}})');
 assert.equal(client('card.profile.name'),'Receiver');
 assert.ok((await admin('manage')).invites.find(c=>c.profile?.name==='Receiver').verified);
 assert.doesNotMatch(JSON.stringify(saved),/simulated-token|mock-refresh|01234567/);
});
test('delivery failures explain team-only sending, provider setup and rate limits without exposing raw provider errors',async()=>{
 const mail=mockMailbox(),client=await open('',{},mail);
 for(const [status,code,message] of [[400,'email_address_not_authorized',/custom SMTP/],[429,'over_email_send_rate_limit',/rate limit/],[422,'signup_disabled',/sign-ups are disabled/],[500,'unexpected_failure',/Auth logs/]]){
  mail.send=()=>({status,code,message:'untrusted content'});
  await assert.rejects(client('emailAuth("otp",{})'),e=>message.test(e.message)&&!e.message.includes('untrusted content'));
 }
});

test('two devices sync and choose between edits without exposing or unlocking a draft',async()=>{
 await simulate(first);
 const token=await create(), laptop=await open(token), phone=await open(token);
 await laptop('pick(2,1); submitForm({id:"tiebreak",values:{points:"54"}})');
 await laptop('saveChanges()');
 assert.equal(laptop('card.revision'),1);
 assert.match(laptop('syncMessage()'),/Synced/);
 const fresh=await open(token);
 assert.equal(fresh('card.picks[2]'),'Tulsa');
 assert.equal(fresh('card.tie'),54);
 await phone('pick(3,0);saveChanges()');
 assert.equal(phone('!!conflict'),true);
 assert.match(phone('compareDrafts();modal.innerHTML'),/Tulsa/);
 await phone('resolveDraft(false)');
 assert.equal(phone('card.picks[2]'),'Tulsa');
 await phone('pick(3,1);saveChanges()');
 await laptop('pick(4,1);saveChanges()');
 assert.equal(laptop('!!conflict'),true);
 await laptop('resolveDraft(true)');
 assert.equal(laptop('card.revision'),3);
 await phone('refreshPrivate()');
 assert.equal(phone('card.picks[4]'),'South Alabama');
 assert.equal(phone('card.picks[3]'),undefined);
 assert.equal((await rpc('me',{key:await create()})).draft,null);
 assert.doesNotMatch(JSON.stringify(await rpc('public')),/"draft":|"revision":/);
 assert.doesNotMatch(JSON.stringify(await admin('manage')),/"draft":/);
 const stale=await rpc('submit',{key:token,picks:picksAt(first),tie:45,revision:1});
 assert.match(stale.error,/another device/);
 await laptop('for(const g of available()) if(!card.picks[g.id]) pick(g.id,0);seal()');
 assert.ok(laptop('sealed.receipt'));
 const after=await rpc('draft',{key:token,picks:{},tie:11,revision:3});
 assert.equal(after.draft,null);
 assert.equal(after.entry.receipt,laptop('sealed.receipt'));
 await phone('refreshPrivate()');
 assert.equal(phone('sealed.receipt'),after.entry.receipt);
});
test('draft validation, lost replies, early kickoffs and link rotation',async()=>{
 await simulate(first);
 const id=await create(), owner=(await rpc('me',{key:id})).label;
 for(const picks of [{48:'Georgia'},{1:'Prairie View A&M'},{2:'Other'},{99:'Fake'},{7:null}]){
  assert.ok((await rpc('draft',{key:id,revision:0,picks,tie:null})).error);
 }
 const saved={}, tab=await open(id,saved);
 await tab('pick(3,1);const liveFetch=fetch;fetch=async(...a)=>{await liveFetch(...a);throw Error("offline")};saveChanges()');
 assert.match(tab('syncMessage()'),/Unsynced/);
 const again=await open(id,saved);
 assert.equal(again('card.pending'),false);
 assert.equal(again('card.picks[3]'),'Buffalo');
 const row=(await admin('manage')).invites.find(r=>r.label===owner);
 const next=(await admin('rotate',{id:row.id})).invite;
 assert.ok((await rpc('me',{key:id})).error);
 assert.equal((await rpc('me',{key:next})).draft.picks[3],'Buffalo');
 await simulate(between);
 assert.ok((await rpc('draft',{key:next,revision:1,picks:{2:'Tulsa'}})).error);
 await exclude(row.id,true);
 assert.ok((await rpc('draft',{key:next,revision:1,picks:{}})).error);
 assert.equal((await rpc('me',{key:next})).draft,null);
 await exclude(row.id,false);
 await simulate(DEADLINE);
 assert.ok((await rpc('draft',{key:next,revision:1,picks:{}})).error);
 await simulate(first);
});
test('all-time stats use confirmed IDs, preserve ties and exclude provisional results by default',async()=>{
 const client=await open();
 assert.equal(client('careerRows(ARCHIVE).length'),21);
 assert.equal(client('careerRows(ARCHIVE,true).length'),41);
 const rows=[['A.',11,'419288'],['A.',10],['C.',11,'889']];
 assert.ok(!(await admin('archive',{year:2019,rows,final:true})).error);
 assert.ok(!(await admin('archive',{year:2020,rows:[['A.',15,'419288'],['A.',5]],final:true})).error);
 assert.ok((await admin('archive',{year:2021,rows:[rows[0],rows[0]],final:true})).error);
 const seasons=(await rpc('public')).archive;
 assert.equal(seasons[2019].rows[0][2],seasons[2020].rows[0][2]);
 assert.doesNotMatch(JSON.stringify(seasons),/"419288"/);
 const combined=client('careerRows('+JSON.stringify({2019:seasons[2019],2020:seasons[2020]})+')');
 assert.equal(combined.length,4);
 assert.equal(combined[0].points,26);assert.equal(combined[0].titles,2);
 assert.equal(combined[0].average,'13.0');
 assert.equal(combined[1].titles,1);
 assert.match(client('activeYear="Career";historyPage();main.innerHTML'),/All-time rankings/);
});

test('league visibility requires a submitted card and server lock, with named, numbered and private consent',async()=>{
 await simulate(first);
 const toggle=async closed=>{
  const r=await admin('settings',{closed,version:(await admin('manage')).settings.version,cutoff:DEADLINE,reason:'League test'});
  assert.ok(r.settings,r.error);
 };
 await toggle(false);
 const cleared=await admin('scores',{winners:{},version:(await admin('manage')).settings.version,total:null});
 assert.ok(cleared.settings,cleared.error);
 const {code}=await access(true,false);
 const draft=await create(),a=await create(),b=await create(),c=await create();
 for(const [k,name] of [[a,'League Captain'],[b,'Hidden Nickname'],[c,'Private Captain']]){
  assert.ok((await rpc('profile',{key:k,profile:player(name)})).profile);
 }
 const submit=(k,leagueMode,tie)=>rpc('submit',{key:k,picks:picksAt(first,+(k===b)),leagueMode,tie});
 assert.ok((await submit(a,'wrong',34)).error);
 const accepted=await submit(a,'name',34);
 assert.equal(accepted.leagueMode,'name');
 assert.equal((await submit(b,'number',19)).leagueMode,'number');
 assert.equal((await submit(c,undefined,67)).leagueMode,'private');
 const get=k=>rpc('league',{key:k});
 assert.match((await get(a)).error,/close/);
 const before=await admin('manage');
 const cRow=before.entries.find(e=>e.receipt===accepted.entry.receipt);
 assert.equal(cRow.leagueMode,'name');
 assert.equal(before.entries.filter(e=>e.leagueMode!=='private').length,2);
 const commish=await open(a);
 assert.match(commish("$('nav').innerHTML"),/Game Day/);
 const draftBrowser=await open(draft);
 assert.doesNotMatch(draftBrowser("$('nav').innerHTML"),/Game Day/);
 await commish(`adminKey=${JSON.stringify(key)};manage()`);
 assert.match(commish('main.innerHTML'),/Press Box/);
 await commish("click({dataset:{edition:'week'}})");
 assert.match(commish('modal.innerHTML'),/Copy message/);
 assert.doesNotMatch(commish('modal.innerHTML'),/Private Captain|#invite=|#code=/);
 commish('modal.close()');
 await commish("openLeague('sheet','admin')");
 assert.match(commish('main.innerHTML'),/Private Captain/);
 assert.ok(commish('league.rows.length===league.field'));
 commish("logout()");
 assert.equal(commish('league'),null);
 assert.doesNotMatch(commish('main.innerHTML'),/Private Captain/);
 await toggle(true);
 for(const k of [undefined,key,code,draft,'wrong'])assert.ok((await get(k)).error);
 const pub=await rpc('public',{key:a});
 assert.ok(pub.leagueAvailable&&!JSON.stringify(pub).includes('"picks"'));
 const group=await get(a);
 assert.equal(group.rows.length,2);
 assert.ok(group.field>2);
 assert.deepEqual(group.rows.map(r=>r.tie).sort(),[19,34]);
 for(const row of group.rows)assert.deepEqual(Object.keys(row).sort(),['mine','name','num','picks','tie']);
 assert.equal(group.rows.find(r=>r.mine).name,'League Captain');
 assert.equal(group.rows.find(r=>!r.mine).name,null);
 assert.doesNotMatch(JSON.stringify(group),/Private Captain|Hidden Nickname|@|receipt|email|stamp|hash/);
 assert.ok(!JSON.stringify(group).includes(cRow.id));
 assert.equal((await get(c)).rows.length,3);
 const client=await open(a);
 await client("go('standings');openLeague('sheet','player')");
 assert.match(client('main.innerHTML'),/Partial league/);
 assert.doesNotMatch(client('main.innerHTML'),/Private Captain|Hidden Nickname/);
 await client("openLeague('whatif','player')");
 const initial=client('JSON.stringify([card,league.winners,publicData.winners,scoreDraft])');
 client("chooseTrial(7,1);chooseTrial(40,1);chooseTrial(7,0)");
 assert.equal(client("league.trial[40]"),undefined);
 client("resetTrial();showWinningPath()");
 assert.ok(client("Object.keys(league.trial).length>0"));
 assert.equal(client("poolLeague.rank(league.rows,trialWinners(),trialTotal()).find(e=>e.mine).rank"),1);
 assert.equal(client('JSON.stringify([card,league.winners,publicData.winners,scoreDraft])'),initial);
 assert.deepEqual((await rpc('me',{key:a})).entry,accepted.entry);
 await toggle(false);
 assert.ok((await get(a)).error);
 await client("refreshLeague()");
 assert.equal(client('league'),null);
 await simulate(DEADLINE);
 assert.equal((await get(a)).rows.length,2);
 assert.ok((await rpc('profile',{key:b,profile:player('Hidden Nickname'),leagueMode:'private'})).profile);
 assert.equal((await get(a)).rows.length,1);
 await rpc('delete',{key:a});
 assert.equal((await get(b)).rows.length,1);
 assert.equal((await rpc('me',{key:a})).leagueMode,'private');
 await exclude(cRow.id,true);
 assert.ok((await get(a)).error);
 assert.equal((await get(c)).field,group.field-1);
 await exclude(cRow.id,false);
 const rotated=await admin('rotate',{id:cRow.id});
 assert.ok((await get(a)).error);
 assert.ok((await get(rotated.invite)).rows.length);
});

const engine=vm.runInNewContext(season+read('docs/league.js')+';poolLeague');
test('a path to first respects missed bonuses, voids, eliminated teams, tied places and fixed totals',()=>{
 const [a,b]=engine.demo().rows;
 const copy={...a,num:2};
 const standings=(rows,w={},t=null)=>engine.rank(rows,w,t);
 const pair=[a,copy];
 assert.equal(standings(pair)[0].points,3);
 assert.equal(standings(pair)[0].ceiling,50);
 const lateCard={...b,picks:{...b.picks}};
 delete lateCard.picks[2];
 assert.equal(standings([lateCard],{2:b.picks[2]})[0].points,3);
 assert.equal(standings([lateCard],{1:'VOID',2:'VOID'})[0].ceiling,47);
 assert.equal(standings([a],{2:a.picks[2]})[0].points,4);
 assert.equal(engine.path(pair,1,{},null).best.alone,false);
 const diff=[a,{...copy,tie:44}];
 assert.equal(engine.path(diff,1,{},null).best.alone,true);
 assert.equal(engine.path(diff,1,{},44).best,null);
 assert.equal(engine.path(diff,1,{},49).best.alone,false);
 assert.equal(engine.path(diff,1,{48:'VOID'},44).best.alone,false);
 assert.equal(engine.path(diff,1,{},44,1).truncated,true);
 const losing={...a.picks};
 assert.equal(engine.path([a,b],2,losing,null).best,null);
 const opp=sides(games[6],{}).find(t=>t!==a.picks[7]);
 const follow={...a,picks:{...a.picks,40:a.picks[7],46:a.picks[7],48:a.picks[7]}};
 assert.equal(standings([follow],{7:opp})[0].ceiling,46);
});

test('league solver matches exhaustive finishes and every displayed winning path is legal',()=>{
 const {rows,winners}=engine.demo();
 const {cleanPicks}=vm.runInNewContext(season+';({cleanPicks})');
 const fixed={...winners};
 for(const g of games.slice(29,45))fixed[g.id]=sides(g,fixed)[0];
 delete fixed[45];
 for(const t of [40,null,52]){
  for(const e of rows){
   let correct=0;
   for(let mask=0;mask<16;mask++){
    const w={...fixed};
    for(const g of games.slice(44))w[g.id]=sides(g,w)[mask>>(g.id-45)&1];
    const projected=engine.rank(rows,w,t??e.tie);
    if(projected.find(x=>x.num===e.num).rank===1)correct=Math.max(correct,projected[1].rank===1?1:2);
   }
   const {best,truncated}=engine.path(rows,e.num,fixed,t);
   assert.equal(truncated,false);
   assert.equal(!best?0:best.alone?2:1,correct);
   if(best)assert.deepEqual({...cleanPicks(best.winners,true)},{...best.winners});
  }
 }
 for(const r of rows){
  const {best}=engine.path(rows,r.num,winners,null);
  if(!best)continue;
  assert.deepEqual({...cleanPicks(best.winners,true)},{...best.winners});
  assert.equal(engine.rank(rows,best.winners,best.total).find(x=>x.num===r.num).rank,1);
 }
});

test('submission explicitly chooses sharing, then profile changes never edit picks or public visibility',async()=>{
 await simulate(first);
 const k=await create(),client=await open(k);
 assert.match(client("$('#filters').innerHTML"),/Unpicked/);
 await client('editProfile({name:"League Tester",email:"",visible:false})');
 client('card.tie=48;for(const g of available())pick(g.id,0);review();confirmCard()');
 assert.match(client('modal.innerHTML'),/League pick sharing/);
 assert.match(client('modal.innerHTML'),/disabled selected>Choose how to share/);
 await client(`const choice={value:'',reported:false,reportValidity(){this.reported=true}};modal.querySelector=s=>s==='#leagueMode'?choice:null;seal()`);
 assert.ok(client('choice.reported&&!sealed'));
 await client("choice.value='number';seal()");
 const sealed=(await rpc('me',{key:k})).entry;
 assert.ok(sealed.receipt);
 assert.equal(client('leagueMode'),'number');
 assert.match(client("$('#filters').innerHTML"),/Remaining/);
 assert.doesNotMatch(client("$('#filters').innerHTML"),/Unpicked/);
 client("filter='remaining';publicData.winners[2]='Tulsa';refreshList()");
 assert.doesNotMatch(client("$('#games').innerHTML"),/Salute to Veterans Bowl/);
 assert.match(client("$('#games').innerHTML"),/Frisco Football Classic/);
 await client("window.cupDayLive.action('open')");
 assert.match(client('main.innerHTML'),/Limited view/);
 assert.match(client('main.innerHTML'),/id="gd-library" hidden/);
 // The minimal DOM fixture does not parse attributes from main.innerHTML.
 client("$('#gd-library').hidden=true");
 await client("window.cupDayLive.action('more')");
 assert.equal(client("$('#gd-library').hidden"),false);
 await client("window.cupDayLive.action('drama')");
 assert.equal(client("$('#gd-library').hidden"),true);
 assert.match(client('main.innerHTML'),/Cup Wrapped/);
 await client("window.cupDayLive.action('shuffle')");
 assert.match(client("$('#pr-shuffle').innerHTML"),/Hypothetical/);
 assert.deepEqual((await rpc('me',{key:k})).entry,sealed);
 assert.equal(client('section'),'day');
 client("go('picks')");
 await client("submitForm({id:'identity',values:{name:'League Tester',email:'',leagueMode:'name'}})");
 const updated=await rpc('me',{key:k});
 assert.equal(updated.leagueMode,'name');
 assert.equal(updated.profile.visible,false);
 assert.deepEqual(updated.entry,sealed);
 await simulate(DEADLINE);
 const league=await rpc('league',{key:k});
 assert.equal(league.rows.length,1);
 await client("sync()");
 await client("go('standings');openLeague('whatif','player')");
 assert.match(client('main.innerHTML'),/No visible rivals/);
 assert.doesNotMatch(client('main.innerHTML'),/Show winning path/);
});

test('Game Day navigation is for sealed cards, ignoring bonus floors, missing and void games in streaks',async()=>{
 const guest=await open();
 assert.equal(guest('window.cupDayLive.allowed()'),false);
 assert.doesNotMatch(guest("$('nav').innerHTML"),/Game Day/);
 assert.equal(guest("window.cupDayLive.edge([[25000,4800],[25000,4850]])"),-1);
 assert.equal(guest("window.cupDayLive.edge([[25000,4800],[25000,6500]])"),1);
 const form=guest("window.cupDayLive.record({picks:{2:'Tulsa',3:'Buffalo',4:'Fresno State',6:'Alabama'}},{1:'X',2:'Kennesaw State',3:'Buffalo',4:'VOID',5:'UConn',6:'Alabama'})");
 assert.equal(form.record,'2–1');assert.equal(form.streak,'W2');
});

test('Simple view keeps the same draft, walks the bracket and preserves a sealed receipt',async()=>{
 await simulate(between);
 const id=await create(),store={},c=await open(id,store);
 await c("click({dataset:{action:'viewMode'}})");
 assert.equal(c('simple'),true);
 assert.equal(c("main.innerHTML.match(/<article/g).length"),1);
 assert.equal(c("stepId"),3);
 c("pick(stepId,0);pick(stepId,0)");
 assert.equal(c('count()'),1);
 await c("click({dataset:{action:'next'}})");
 assert.equal(c("stepId"),4);
 await c("click({dataset:{action:'viewMode'}})");
 assert.equal(c('count()'),1);
 assert.equal(c('simple'),false);
 await c("click({dataset:{action:'viewMode'}})");
 assert.equal(c("stepId"),4);
 c('for(const g of available().slice(1)){if(stepId!==g.id)jump("g"+g.id);pick(g.id,0)}');
 assert.match(c('main.innerHTML'),/Enter total points/);
 c('card.tie=55;render();review();confirmCard()');
 await c('seal()');
 assert.ok(c('sealed.receipt'));
 const r=await open(id,store);
 assert.equal(r('simple'),true);
 assert.match(r('main.innerHTML'),/Picks submitted/);
 assert.doesNotMatch(r('main.innerHTML'),/data-pick=|Game Day/);
 assert.equal(r('sealed.receipt'),c('sealed.receipt'));
 await r("click({dataset:{action:'viewMode'}})");
 assert.equal(r('sealed.receipt'),c('sealed.receipt'));
});
