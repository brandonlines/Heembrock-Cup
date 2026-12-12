import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {pgcrypto} from '@electric-sql/pglite/contrib/pgcrypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const db=new PGlite({extensions:{pgcrypto}});
const {games,sides,SEASON}=vm.runInNewContext(read('docs/season.js')+';({games,sides,SEASON})');
const picks={};for(const g of games.slice(1))picks[g.id]=sides(g,picks)[0];
const sql=async(q,params=[])=>(await db.query(q,params)).rows;
const first='2026-12-12T08:00:00-05:00';
const time=t=>sql("select set_config('test.cup_time',$1,false)",[t]);
const load=file=>db.exec(read('supabase/'+file+'.sql')
 .replace(/^create extension if not exists (http|pg_cron).*$/gm,'')
 .replaceAll('clock_timestamp()', "current_setting('test.cup_time')::timestamptz"));
let key,code;
const call=async(action,data={})=>(await sql('select public.heembrock($1::jsonb) as result',[JSON.stringify({season:SEASON,action,...data})]))[0].result;
const admin=async(action='manage',data={})=>call(action,{key,...data});
const config=async(mail,scores)=>admin('automation',{mail,scores,version:(await admin()).settings.version});
const tick=()=>sql('select heembrock_private.mail_tick()');
const attempts=()=>sql("select * from sent where verb='POST' order by id");
const join=(name,reminders=false)=>call('join',{profile:{name,email:'test@example.invalid',visible:false},code,reminders});
const status=async(value,content={id:'example-id'})=>sql('update mock set status=$1,body=$2',[value,JSON.stringify(content)]);
const score=async()=>sql('select heembrock_private.score_tick()');
const result=async(day,events)=>(await sql('select heembrock_private.apply_finals($1::date,$2::jsonb) n',[day,JSON.stringify(events)]))[0].n;
before(async()=>{
 // Only the PostgreSQL HTTP transport, secret store, scheduler and Auth identity are simulated.
 await db.exec(`
  create role anon;create role authenticated;
  create schema auth;create schema extensions;create schema vault;create schema cron;
  create table auth.users(id uuid,email text,email_confirmed_at timestamptz);
  insert into auth.users values(gen_random_uuid(),'test@example.invalid',now());
  create function auth.uid() returns uuid language sql as $$select id from auth.users limit 1$$;
  create table vault.secrets(name text primary key,decrypted_secret text);
  create view vault.decrypted_secrets as select * from vault.secrets;
  create function vault.create_secret(text,text) returns void language sql as
    $$insert into vault.secrets values($2,$1)$$;
  create table cron.jobs(name text primary key, schedule text, job text);
  create function cron.schedule(text,text,text) returns void language sql as
    $$ insert into cron.jobs values($1,$2,$3) on conflict(name) do update set job=$3 $$;
  create type extensions.http_header as (field varchar,value varchar);
  create type extensions.http_request as (method varchar,uri varchar,headers extensions.http_header[],content_type varchar,content varchar);
  create table mock(status int,body text);
  insert into mock values(200,'{"id":"example-id"}');
  create table sent(id serial,verb text,uri text,headers jsonb,payload jsonb);
  create function extensions.http(req extensions.http_request) returns table(status int,content text)
    language plpgsql as $$begin
      insert into public.sent(verb,uri,headers,payload) values(req.method,req.uri,to_jsonb(req.headers),req.content::jsonb);
      return query select m.status,m.body from public.mock m;
    end$$;`);
 await time(first);
 key=(await load('setup')).at(-1).rows[0].private_commissioner_key;
 await load('automation');await load('automation');await load('setup');
});
after(()=>db.close());

test('install is idempotent, off by default and limited to the private worker',async()=>{
 assert.equal((await sql('select * from cron.jobs')).length,3);
 assert.equal((await sql("select * from cron.jobs where name='cup-odds-2026'"))[0].job,'select heembrock_private.odds_tick()');
 assert.equal((await admin()).automation.mail,false);
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role);
  for(const q of ['select heembrock_private.mail_tick()','select heembrock_private.score_tick()',
   'select heembrock_private.odds_tick()','select * from heembrock_private.odds_cache','select * from heembrock_private.delivery','select * from vault.decrypted_secrets']){
   await assert.rejects(db.exec(q),/permission denied/);
  }
  await db.exec('reset role');
 }
 assert.ok((await config(true,true)).error);
 await db.exec("insert into vault.secrets values ('heembrock_resend_key','re_fixture')");
 await tick();
 assert.equal((await config(true,true)).automation.mail,true);
 code=(await admin('access',{enabled:true,verify:true,version:(await admin()).settings.version})).code;
 assert.ok(code);
 const bowls=await sql('select id,bowl from heembrock_private.games order by id');
 assert.equal(bowls.length,games.length);
 assert.ok(bowls.every(g=>g.bowl.startsWith(games[g.id-1].title)));
});
test('verified link and receipt use the same private card, all picks, tiebreaker and idempotent retries',async()=>{
 const r=await join('Family One',true);
 assert.equal(r.mail.link,'pending');assert.ok(r.reminders);
 await status(429);await tick();
 assert.equal((await call('me',{key:r.invite})).mail.link,'pending');
 await status(200);await time('2026-12-12T08:02:00-05:00');await tick();
 const messages=await attempts();
 assert.equal(messages.length,2);
 assert.deepEqual(messages[0].headers,messages[1].headers);
 assert.deepEqual(messages[0].payload,messages[1].payload);
 const m=messages[1];
 assert.equal(m.uri,'https://api.resend.com/emails');
 assert.equal(m.headers[1].field,'Idempotency-Key');
 assert.equal(m.payload.to[0],'test@example.invalid');
 const link=m.payload.text.match(/#invite=([a-f0-9]{32})/)[1];
 assert.notEqual(link,r.invite);
 assert.equal((await call('me',{key:link})).label,r.label);
 assert.ok((await call('draft',{key:link,revision:0,picks:{2:'Tulsa'},tie:54})).draft);
 assert.equal((await call('me',{key:r.invite})).draft.tie,54);
 const saved=await call('submit',{key:link,picks,tie:57,revision:1});
 assert.equal(saved.mail.receipt,'pending');
 await tick();await tick();
 const all=await attempts();
 assert.equal(all.length,3);
 assert.equal((await call('me',{key:r.invite})).entry.receipt,saved.entry.receipt);
 assert.ok(all[2].payload.text.includes(saved.entry.receipt));
 assert.match(all[2].payload.text,/57 points/);
 assert.ok(Object.values(picks).every(name=>all[2].payload.text.includes(name)));
 assert.ok(all[2].payload.html.includes('#invite='+link));
 const privateState=await admin();
 for(const value of [link,r.invite,'re_fixture'])assert.ok(!JSON.stringify(privateState).includes(value));
 const id=privateState.invites.find(i=>i.label===r.label).id;
 const replacement=(await admin('rotate',{id})).invite;
 assert.ok((await call('me',{key:link})).error);
 assert.ok((await call('me',{key:r.invite})).error);
 assert.equal((await call('me',{key:replacement})).entry.receipt,saved.entry.receipt);
 await tick();
 assert.ok(!(await attempts()).at(-1).payload.text.includes(link));
});
test('mail failure cannot undo a submission, unverified contacts and deleted profiles receive nothing',async()=>{
 const r=await join('Family Two',true);
 const last=(await attempts()).length;
 await call('delete',{key:r.invite});
 await tick();assert.equal((await attempts()).length,last);
 const change=await join('Family Three',true);
 await call('profile',{key:change.invite,profile:{name:'Family Three',email:'other@example.invalid',visible:false}});
 assert.ok((await call('verifyContact',{key:change.invite})).error);
 await tick();assert.equal((await attempts()).length,last);
 const draft=await join('Family Four',true);
 await tick();await status(403);
 const saved=await call('submit',{key:draft.invite,picks,tie:60});
 await tick();
 const reopen=await call('me',{key:draft.invite});
 assert.equal(reopen.entry.receipt,saved.entry.receipt);
 assert.equal(reopen.mail.receipt,'failed');
 assert.ok((await admin()).automation.failed);
 await status(200);
});
test('one reminder only to opted-in, unfinished verified players during the last day',async()=>{
 const r=await join('Family Five',true);
 await join('Family Six',false);
 await tick();await tick();
 const last=(await attempts()).length;
 await time('2026-12-17T10:59:59-05:00');await tick();
 assert.equal((await attempts()).length,last);
 await time('2026-12-17T11:00:00-05:00');await tick();await tick();
 assert.equal((await attempts()).length,last+1);
 assert.ok((await attempts()).at(-1).payload.subject.includes(r.label));
 assert.match((await attempts()).at(-1).payload.text,/11:00 AM ET/);
 await time('2026-12-18T11:00:00-05:00');await tick();
 assert.equal((await attempts()).length,last+1);
});
function gameEvent(id,a,b,x=35,y=21){
 const g=games[id-1];
 return {date:g.day+'T'+g.time+':00-05:00',
  status:{type:{state:'post',name:'STATUS_FINAL',completed:true}},
  competitions:[{competitors:[{team:{location:b},score:String(y),winner:y>x},{team:{location:a},score:String(x),winner:x>y}]}]};
}
test('only unique completed games count, public scores refresh, manual results and removals prevail',async()=>{
 const event=gameEvent(2,'Kennesaw State','Tulsa');
 const run=events=>result('2026-12-15',events);
 await time(first);
 assert.equal(await run([event]),0);
 await time('2026-12-15T22:30:00-05:00');
 for(const bad of [[event,event],[{...event,status:{type:{completed:false}}}],[{...event,date:first}],
   [gameEvent(2,'Kennesaw State','Utah')],[gameEvent(2,'Kennesaw State','Tulsa',3,3)],[{}]])
   assert.equal(await run(bad),0);
 await status(503);await score();assert.equal((await admin()).automation.status.feedError,true);
 const oddsJob=(await sql("select job from cron.jobs where name='cup-odds-2026'"))[0].job;
 await db.exec(oddsJob);
 assert.equal((await admin()).forecast.n,50000);
 await status(200,{events:[event]});await score();
 assert.deepEqual((await admin()).forecast,{});
 await db.exec(oddsJob);
 assert.equal((await admin()).forecast.n,50000);
 const board=await call('public');
 assert.equal(board.winners[2],'Kennesaw State');
 assert.equal(board.details[2].x,35);
 assert.ok((await sql("select * from sent where verb='GET'")).every(r=>r.uri.includes('dates=20261215&groups=80')));
 assert.equal(await run([event]),0);
 const publish=async winners=>admin('scores',{winners,version:(await admin()).settings.version,total:null});
 await publish({2:'Tulsa'});assert.equal((await call('public')).details[2],undefined);
 assert.deepEqual((await admin()).forecast,{});
 await publish({});assert.equal(await run([event]),0);
 assert.ok((await admin()).automation.holds['2']);
});
test('playoff semifinal paths are enforced, the title score settles the tiebreak',async()=>{
 await time('2027-01-26T00:00:00-05:00');
 const title=gameEvent(48,picks[46],picks[47]);
 assert.equal(await result('2027-01-25',[title]),0);
 for(const g of games.filter(g=>!!g.round)){
  const [a,b]=sides(g,picks);
  assert.equal(await result(g.day,[gameEvent(g.id,a,b)]),1,g.title);
 }
 const pub=await call('public');
 assert.equal(pub.total,56);assert.equal(pub.winners[48],picks[46]);
 assert.equal((await admin()).entries.find(r=>r.tie===57).points,14);
});

test('the commissioner can resend to a verified contact, and changing email revokes the old mailbox link',async()=>{
 await time('2026-12-13T08:00:00-05:00');
 await status(200);
 const old=await join('Family Seven');
 await tick();
 const msg=(await attempts()).at(-1).payload;
 const token=msg.text.match(/#invite=([a-f0-9]{32})/)[1];
 const id=(await admin()).invites.find(r=>r.label===old.label).id;
 assert.ok((await admin('sendCopy',{id})).error);
 await time('2026-12-13T08:05:00-05:00');
 assert.ok((await call('sendCopy',{key:token,id})).error);
 assert.ok(!(await admin('sendCopy',{id})).error);
 await tick();
 assert.deepEqual((await attempts()).at(-1).payload,msg);
 const replacement=await call('profile',{key:token,profile:{name:'Family Seven',email:'new@example.invalid',visible:false}});
 assert.ok(replacement.invite);
 assert.equal(replacement.verified,false);
 assert.ok((await call('me',{key:token})).error);
 assert.equal((await call('me',{key:replacement.invite})).label,old.label);
 assert.ok((await admin('sendCopy',{id})).error);
 assert.ok((await call('verifyContact',{key:replacement.invite})).error);
 await sql("update auth.users set email='new@example.invalid'");
 assert.equal((await call('verifyContact',{key:replacement.invite})).verified,true);
 await tick();
 const fresh=(await attempts()).at(-1).payload;
 assert.equal(fresh.to[0],'new@example.invalid');
 assert.ok(!fresh.text.includes(token));
 assert.ok((await call('me',{key:token})).error);
});
test('changing registration verification preserves an active shared code',async()=>{
 assert.equal((await call('checkCode',{code})).verify,true);
 await admin('automation',{mail:true,scores:true,verify:false,version:(await admin()).settings.version});
 assert.equal((await call('checkCode',{code})).verify,false);
});
