-- Run AFTER setup.sql in this Cup's Supabase SQL Editor. Safe to repeat.
-- No mail or scores are enabled by installation. Activate in Commissioner.
-- In Vault, create heembrock_resend_key with a sending-only Resend API key.
-- Keep the private key out of this file, query history and the browser.
begin;
create extension if not exists pg_cron;
create extension if not exists http with schema extensions;
create extension if not exists pgcrypto with schema extensions;

do $configure$
begin
  if not exists(select 1 from vault.secrets where name='heembrock_mail_signing') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'heembrock_mail_signing');
  end if;
end
$configure$;

alter table heembrock_private.games add column if not exists bowl text;
update heembrock_private.games g set bowl=t.bowl from (values
  (1,'Celebration Bowl'),
  (2,'Salute to Veterans Bowl'),
  (3,'Frisco Football Classic'),
  (4,'San Juan Bowl'),
  (5,'Boca Raton Bowl'),
  (6,'Gasparilla Bowl'),
  (7,'CFP First Round · Provo'),
  (8,'CFP First Round · Knoxville'),
  (9,'CFP First Round · Austin'),
  (10,'CFP First Round · Miami Gardens'),
  (11,'Myrtle Beach Bowl'),
  (12,'Famous Idaho Potato Bowl'),
  (13,'Puerto Rico Bowl'),
  (14,'Cure Bowl'),
  (15,'Independence Bowl'),
  (16,'New Orleans Bowl'),
  (17,'Armed Forces Bowl'),
  (18,'Poinsettia Bowl'),
  (19,'Frisco Bowl'),
  (20,'New Mexico Bowl'),
  (21,'Hawai’i Bowl'),
  (22,'Pinstripe Bowl'),
  (23,'Fenway Bowl'),
  (24,'Duke’s Mayo Bowl'),
  (25,'68 Ventures Bowl'),
  (26,'Cactus Bowl'),
  (27,'Military Bowl'),
  (28,'Holiday Bowl'),
  (29,'Birmingham Bowl'),
  (30,'Pop-Tarts Bowl'),
  (31,'Alamo Bowl'),
  (32,'Gator Bowl'),
  (33,'Music City Bowl'),
  (34,'Fiesta Bowl'),
  (35,'ReliaQuest Bowl'),
  (36,'Sun Bowl'),
  (37,'Las Vegas Bowl'),
  (38,'Texas Bowl'),
  (39,'Cotton Bowl'),
  (40,'Peach Bowl'),
  (41,'Rose Bowl'),
  (42,'Citrus Bowl'),
  (43,'First Responder Bowl'),
  (44,'Arizona Bowl'),
  (45,'Liberty Bowl'),
  (46,'Orange Bowl'),
  (47,'Sugar Bowl'),
  (48,'National Championship')
) t(id,bowl) where g.id=t.id and g.bowl is distinct from t.bowl;

-- Fixed destinations. These functions are called only by the private cron jobs.
create or replace function heembrock_private.send_message(payload jsonb, job uuid, credential text)
returns integer language plpgsql set search_path='' as $fn$
declare r record;
begin
  perform set_config('http.curlopt_timeout_ms','6000',true);
  select * into r from extensions.http((
    'POST','https://api.resend.com/emails',
    array[('Authorization','Bearer '||credential)::extensions.http_header,
          ('Idempotency-Key','cup-2026-'||job::text)::extensions.http_header],
    'application/json',payload::text
  )::extensions.http_request);
  if r.status between 200 and 299 and coalesce(r.content::jsonb->>'id','')='' then return 502; end if;
  return r.status;
exception when others then return 0;
end
$fn$;

-- The email uses a second return link derived at dispatch time. Only its
-- hash is stored on the card. Replacing the link invalidates both forms.
create or replace function heembrock_private.mail_body(
  j heembrock_private.delivery, c heembrock_private.cards, e heembrock_private.entries,
  token text
) returns jsonb language plpgsql set search_path='' as $fn$
declare
  subject text; lines text; label text:=heembrock_private.card_label(c.id);
  link text:='https://www.heembrock-cup.ca/#invite='||token;
  headline text; body text; html text; plain text;
begin
  if j.kind='link' then
    subject:='Your private Heembrock Cup link';
    headline:='Your card is ready';
    body:='Save this email to open the same card on your phone or computer. Check that your draft has synced before switching devices. A draft does not count as a submission.';
  elsif j.kind='receipt' then
    subject:='Heembrock Cup entry confirmed';
    headline:='Your picks are locked';
    select string_agg(lpad(g.id::text,2,'0')||'  '||g.bowl||'  —  '||coalesce(e.picks->>g.id::text,
      case when g.id<=3 then 'Automatic bonus' else 'Closed before submission' end),chr(10) order by g.id)
      into lines from heembrock_private.games g;
    body:='Submitted '||to_char(e.stamp at time zone 'America/Toronto','Mon DD, YYYY "at" HH12:MI AM')||
      ' ET'||chr(10)||'Receipt '||e.receipt::text||chr(10)||'Championship total · '||e.tie::text||
      ' points'||chr(10)||chr(10)||lines;
  else
    subject:='Heembrock Cup · your entry is still open';
    headline:='Remember to submit';
    body:='Your card was still unfinished when we checked. Submit it before '||
      to_char(j.deadline at time zone 'America/Toronto','Dy, Mon DD "at" HH12:MI AM')||
      ' ET. Individual games close at kickoff. If you just submitted, keep your receipt. You can turn off reminders in My profile.';
  end if;
  plain:=headline||' · '||label||chr(10)||chr(10)||body||chr(10)||chr(10)||
    'Open your private card: '||link||chr(10)||'Anyone with this link can access your card. Do not forward it.';
  html:='<div style="max-width:580px;margin:auto;font:16px/1.6 Arial,sans-serif;color:#123c32">'||
    '<div style="background:#09382d;padding:20px;color:#ffcc51;font-weight:bold">JAMES HEEMBROCK CUP · 2026–27</div>'||
    '<div style="padding:20px;background:#f6f6ef"><strong>'||label||'</strong><h2>'||headline||'</h2>'||
    '<p style="overflow-wrap:anywhere">'||replace(replace(replace(replace(body,'&','&amp;'),'<','&lt;'),'>','&gt;'),chr(10),'<br>')||
    '</p><a style="display:inline-block;background:#09382d;color:white;padding:12px 18px;border-radius:8px" href="'||
    link||'">Open my private card</a><p style="font-size:13px">Anyone with this link can access your card. Do not forward this email.</p></div></div>';
  return jsonb_build_object('from','James Heembrock Cup <verify@mail.heembrock-cup.ca>',
    'to',jsonb_build_array(c.profile->>'email'),'subject',subject||' · '||label,'text',plain,'html',html);
end
$fn$;

create or replace function heembrock_private.mail_tick()
returns void language plpgsql set search_path='' as $fn$
declare
  s heembrock_private.pool; c heembrock_private.cards; j heembrock_private.delivery;
  e heembrock_private.entries; credential text; signer text; token text;
  rc integer; now_at timestamptz:=clock_timestamp(); candidate record; ready boolean;
begin
  if not pg_try_advisory_xact_lock(62727101) then return; end if;
  select * into s from heembrock_private.pool where id;
  if not s.mail_enabled and coalesce((s.worker_status->>'mailCheck')::timestamptz,'-infinity')>now_at-interval '50 seconds' then return; end if;
  select decrypted_secret into credential from vault.decrypted_secrets where name='heembrock_resend_key';
  select decrypted_secret into signer from vault.decrypted_secrets where name='heembrock_mail_signing';
  ready:=coalesce(left(credential,3)='re_' and length(signer)>=32,false);
  -- Record startup and key status without retaining headers or provider responses.
  if (s.worker_status->>'keyReady')::boolean is distinct from ready or
     coalesce((s.worker_status->>'mailCheck')::timestamptz,'-infinity')<now_at-interval '5 minutes' then
    update heembrock_private.pool set worker_status=worker_status||
      jsonb_build_object('keyReady',ready,'mailCheck',now_at) where id;
  end if;
  if not s.mail_enabled or not ready then return; end if;
  if not s.closed and s.cutoff>now_at and s.cutoff<=now_at+interval '24 hours' then
    insert into heembrock_private.delivery(card_id,epoch,kind,deadline)
    select x.id,x.mail_epoch,'reminder',s.cutoff from heembrock_private.cards x
    where x.reminders and x.verified and not x.excluded and x.issued<=now_at-interval '1 hour'
      and not exists(select 1 from heembrock_private.entries ent where ent.id=x.id)
      and not exists(select 1 from heembrock_private.delivery sent where sent.card_id=x.id
        and sent.kind='reminder' and sent.state='accepted')
    on conflict do nothing;
  end if;
  for candidate in select id,card_id from heembrock_private.delivery
    where state='pending' and next_try<=now_at
    order by (kind='reminder'),next_try limit 1 loop
    -- Lock the same way as a profile change or submission. Skip busy cards.
    select * into c from heembrock_private.cards where id=candidate.card_id for update skip locked;
    if not found then continue; end if;
    select * into j from heembrock_private.delivery where id=candidate.id and state='pending' for update;
    if not found then continue; end if;
    select * into e from heembrock_private.entries where id=c.id;
    if not c.verified or c.excluded or c.mail_epoch<>j.epoch or nullif(c.profile->>'email','') is null
      or (j.kind='receipt' and e.id is null)
      or (j.kind='reminder' and (s.closed or not c.reminders or e.id is not null
        or s.cutoff<>j.deadline or s.cutoff<=clock_timestamp()))
    then
      update heembrock_private.delivery set state='cancelled' where id=j.id;
      continue;
    end if;
    if j.created<now_at-interval '23 hours' then
      update heembrock_private.delivery set state='failed',reason='Expired' where id=j.id;
      continue;
    end if;
    token:=left(encode(extensions.hmac(encode(c.key_hash,'hex')||':'||c.mail_epoch::text,signer,'sha256'),'hex'),32);
    update heembrock_private.cards set mail_hash=heembrock_private.hash_key(token) where id=c.id;
    rc:=heembrock_private.send_message(heembrock_private.mail_body(j,c,e,token),j.id,credential);
    update heembrock_private.delivery set attempts=j.attempts+1,
      state=case when rc between 200 and 299 then 'accepted'
        when j.attempts>=6 or (rc between 400 and 499 and rc not in (408,409,429)) then 'failed'
        else 'pending' end,
      reason=case when rc between 200 and 299 then null else 'Delivery status '||coalesce(rc,0)::text end,
      next_try=now_at+interval '1 minute'*(1<<j.attempts)
      where id=j.id;
    if rc in (401,403,429) then exit; end if;
  end loop;
end
$fn$;

-- Only public scoreboard dates and competition groups go to ESPN.
-- An unavailable feed or an uncertain match leaves the game for manual scoring.
create or replace function heembrock_private.fetch_finals(day_et date, division int)
returns jsonb language plpgsql set search_path='' as $fn$
declare r record;
begin
  if division not in (80,81) then return null; end if;
  perform set_config('http.curlopt_timeout_ms','7000',true);
  select * into r from extensions.http(('GET',
    'https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard?limit=100&dates='||
    to_char(day_et,'YYYYMMDD')||'&groups='||division,null,null,null)::extensions.http_request);
  if r.status=200 and octet_length(r.content)<12000000 then return r.content::jsonb->'events'; end if;
  return null;
exception when others then return null;
end
$fn$;

create or replace function heembrock_private.team_matches(team jsonb, target text)
returns boolean language sql immutable set search_path='' as $fn$
  select exists (
    select 1 from unnest(array[team->>'location',team->>'shortDisplayName',team->>'displayName']) nm
    where lower(trim(nm))=lower(target) or lower(trim(nm))=any(case target
      when 'South Carolina State' then array['sc state','south carolina st','s carolina st']
      when 'Prairie View A&M' then array['prairie view','prairie view a&m panthers']
      when 'UConn' then array['connecticut']
      when 'Miami' then array['miami (fl)','miami florida','miami hurricanes']
      when 'Miami (Ohio)' then array['miami (oh)','miami ohio','miami redhawks']
      when 'JMU' then array['james madison']
      when 'Appalachian State' then array['app state','appalachian st']
      when 'Middle Tennessee' then array['middle tennessee state','middle tennessee st']
      when 'Pittsburgh' then array['pitt']
      when 'Louisiana' then array['louisiana-lafayette','louisiana ragin'' cajuns']
      when 'UTSA' then array['utsa roadrunners']
      when 'Ole Miss' then array['mississippi']
      when 'UCF' then array['central florida']
      when 'North Carolina' then array['unc']
      when 'Florida Atlantic' then array['fau']
      when 'Louisiana Tech' then array['la tech']
      else array[]::text[] end)
  )
$fn$;

create or replace function heembrock_private.apply_finals(day_et date, events jsonb)
returns int language plpgsql set search_path='' as $fn$
declare
  s heembrock_private.pool; g record; ev jsonb; comp jsonb; st jsonb;
  team1 jsonb; team2 jsonb; a text; b text; k text; x int; y int;
  matches int; added int:=0; result jsonb; t timestamptz; labels jsonb:='{}';
begin
  if jsonb_typeof(events) is distinct from 'array' then return 0; end if;
  select * into s from heembrock_private.pool where id for update;
  if not s.scores_enabled then return 0; end if;
  for g in select * from heembrock_private.games where kickoff<=clock_timestamp()
    and (kickoff at time zone 'America/Toronto')::date=day_et order by id loop
    k:=g.id::text;
    if s.winners ? k or s.score_holds ? k then continue; end if;
    a:=case when left(g.team_a,1)='@' then s.winners->>substr(g.team_a,2) else g.team_a end;
    b:=case when left(g.team_b,1)='@' then s.winners->>substr(g.team_b,2) else g.team_b end;
    if a is null or b is null then continue; end if;
    matches:=0;
    for ev in select value from jsonb_array_elements(events) loop
      comp:=ev#>'{competitions,0}';
      st:=coalesce(comp#>'{status,type}',ev#>'{status,type}');
      if st->'completed' is distinct from 'true'::jsonb or st->>'state' is distinct from 'post'
        or st->>'name' is distinct from 'STATUS_FINAL'
        or jsonb_typeof(comp->'competitors') is distinct from 'array'
        or coalesce(comp->>'date',ev->>'date','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T'
        then continue; end if;
      if jsonb_array_length(comp->'competitors')<>2 then continue; end if;
      begin t:=coalesce(comp->>'date',ev->>'date')::timestamptz;
      exception when data_exception then continue; end;
      if (t at time zone 'America/Toronto')::date<>day_et or abs(extract(epoch from t-g.kickoff))>21600
        or t>clock_timestamp() then continue; end if;
      team1:=comp#>'{competitors,0}'; team2:=comp#>'{competitors,1}';
      if heembrock_private.team_matches(team2->'team',a) and heembrock_private.team_matches(team1->'team',b) then
        team1:=comp#>'{competitors,1}'; team2:=comp#>'{competitors,0}';
      end if;
      if not heembrock_private.team_matches(team1->'team',a) or not heembrock_private.team_matches(team2->'team',b)
        or coalesce(team1->>'score','') !~ '^[0-9]{1,3}$' or coalesce(team2->>'score','') !~ '^[0-9]{1,3}$'
        then continue; end if;
      x:=(team1->>'score')::int; y:=(team2->>'score')::int;
      if x=y or x+y>300 or team1->'winner' is distinct from to_jsonb(x>y)
        or team2->'winner' is distinct from to_jsonb(y>x) then continue; end if;
      matches:=matches+1;
      result:=jsonb_build_object('a',a,'b',b,'x',x,'y',y,'winner',case when x>y then a else b end);
    end loop;
    if matches=1 then
      s.winners:=s.winners||jsonb_build_object(k,result->'winner');
      s.score_details:=s.score_details||jsonb_build_object(k,result);
      labels:=labels||jsonb_build_object(k,result->'winner');
      if g.id=48 then s.total:=(result->>'x')::int+(result->>'y')::int; end if;
      added:=added+1;
    end if;
  end loop;
  if added>0 and heembrock_private.check_card(s.winners,null,'{}',true) is null then
    update heembrock_private.pool set winners=s.winners,score_details=s.score_details,total=s.total,version=version+1 where id;
    insert into heembrock_private.audit(action,details) values('ESPN finals',labels);
    return added;
  end if;
  return 0;
end
$fn$;

create or replace function heembrock_private.score_tick()
returns void language plpgsql set search_path='' as $fn$
declare
  task record; items jsonb; imported int:=0; checks int:=0; unavailable boolean:=false;
begin
  if not pg_try_advisory_xact_lock(62727102) then return; end if;
  for task in select distinct (g.kickoff at time zone 'America/Toronto')::date as day_et,
    case when g.id=1 then 81 else 80 end as division
    from heembrock_private.games g cross join heembrock_private.pool s
    where s.scores_enabled and not (s.winners ? g.id::text) and not (s.score_holds ? g.id::text)
      and clock_timestamp() between g.kickoff+interval '90 minutes' and g.kickoff+interval '36 hours'
    order by day_et loop
    checks:=checks+1;
    items:=heembrock_private.fetch_finals(task.day_et,task.division);
    if jsonb_typeof(items) is distinct from 'array' then unavailable:=true; continue; end if;
    imported:=imported+heembrock_private.apply_finals(task.day_et,items);
  end loop;
  if checks>0 then
    update heembrock_private.pool set worker_status=worker_status||jsonb_build_object(
      'scoreCheck',clock_timestamp(),'feedError',unavailable,'imported',imported) where id;
  end if;
end
$fn$;

revoke all on all functions in schema heembrock_private from public, anon, authenticated;
grant execute on function heembrock_private.request(jsonb) to anon, authenticated;
update heembrock_private.pool set worker_installed=true where id and not worker_installed;
select cron.schedule('cup-private-mail-2026','10 seconds','select heembrock_private.mail_tick()');
select cron.schedule('cup-finals-2026','*/10 * * * *','select heembrock_private.score_tick()');
commit;
select 'Installed. Refresh Commissioner after a minute to choose email and scoring settings.' as result;
