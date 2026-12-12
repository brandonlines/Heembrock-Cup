-- Run in the SQL Editor of a dedicated Supabase project.
-- Safe to re-run on the 2026-27 pool. Adds shared registration, disabled until
-- the commissioner creates a code. Existing keys, entries and results are kept.
-- The last query returns a new private commissioner key ONLY on first install.
begin;
create schema if not exists heembrock_private;
revoke all on schema heembrock_private from public, anon, authenticated;
grant usage on schema heembrock_private to anon, authenticated;

create table if not exists heembrock_private.pool (
  id boolean primary key default true check (id),
  admin_hash bytea not null,
  cutoff timestamptz not null default '2026-12-18T11:00:00-05:00',
  closed boolean not null default false,
  version integer not null default 0,
  winners jsonb not null default '{}',
  total integer check (total between 0 and 300)
);
create table if not exists heembrock_private.cards (
  id uuid primary key default gen_random_uuid(),
  issued timestamptz not null default clock_timestamp(),
  key_hash bytea unique not null,
  profile jsonb
);
create table if not exists heembrock_private.entries (
  id uuid primary key references heembrock_private.cards,
  receipt uuid unique not null default gen_random_uuid(),
  stamp timestamptz not null,
  picks jsonb not null,
  tie integer not null check (tie between 0 and 300)
);
create table if not exists heembrock_private.archive (
  year integer primary key check(year between 1900 and 2025),
  scores jsonb not null
);
create table if not exists heembrock_private.audit (
  seq bigint generated always as identity primary key,
  stamp timestamptz not null default clock_timestamp(),
  action text not null,
  details jsonb not null
);
create table if not exists heembrock_private.games (
  id integer primary key,
  kickoff timestamptz not null,
  team_a text not null,
  team_b text not null
);
-- A registration and a card have different credentials. Registration never
-- authenticates an existing card, even with the original email and name.
alter table heembrock_private.pool
  add column if not exists code_hash bytea,
  add column if not exists verify_email boolean not null default false,
  add column if not exists registration_salt uuid not null default gen_random_uuid();
alter table heembrock_private.cards
  add column if not exists registration_hash bytea,
  add column if not exists verified boolean not null default false,
  add column if not exists excluded boolean not null default false;
-- Existing submissions stay private unless their owner chooses league sharing.
-- This permission is independent of display on the public standings.
alter table heembrock_private.cards
  add column if not exists league_mode text not null default 'private'
    check (league_mode in ('private','number','name'));
-- Private unsent drafts. A revision belongs to a card, even after link replacement.
alter table heembrock_private.cards
  add column if not exists draft jsonb,
  add column if not exists revision bigint not null default 0,
  add column if not exists mail_hash bytea unique,
  add column if not exists mail_epoch uuid not null default gen_random_uuid(),
  add column if not exists reminders boolean not null default false;
alter table heembrock_private.pool
  add column if not exists worker_installed boolean not null default false,
  add column if not exists mail_enabled boolean not null default false,
  add column if not exists scores_enabled boolean not null default false,
  add column if not exists score_details jsonb not null default '{}',
  add column if not exists score_holds jsonb not null default '{}',
  add column if not exists worker_status jsonb not null default '{}';
-- Jobs refer to a card, never a plaintext address, URL, key or copy of the picks.
create table if not exists heembrock_private.delivery (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references heembrock_private.cards(id),
  epoch uuid not null,
  kind text not null check (kind in ('link','receipt','reminder')),
  deadline timestamptz,
  created timestamptz not null default clock_timestamp(),
  next_try timestamptz not null default clock_timestamp(),
  attempts integer not null default 0,
  state text not null default 'pending' check (state in ('pending','accepted','failed','cancelled')),
  reason text,
  unique(card_id,epoch,kind)
);
alter table heembrock_private.delivery enable row level security;
create index if not exists cup_mail_due on heembrock_private.delivery(next_try) where state='pending';


create unique index if not exists heembrock_registration on heembrock_private.cards (registration_hash);
alter table heembrock_private.pool enable row level security;
alter table heembrock_private.cards enable row level security;
alter table heembrock_private.entries enable row level security;
alter table heembrock_private.archive enable row level security;
alter table heembrock_private.audit enable row level security;
alter table heembrock_private.games enable row level security;
revoke all on all tables in schema heembrock_private from public, anon, authenticated;
revoke all on all sequences in schema heembrock_private from public, anon, authenticated;

-- A numbered reference advances the corresponding first-round or playoff winner.
insert into heembrock_private.games (id,kickoff,team_a,team_b) values
 (1, '2026-12-12T12:00:00-05:00', 'South Carolina State', 'Prairie View A&M'),
 (2, '2026-12-15T17:30:00-05:00', 'Kennesaw State', 'Tulsa'),
 (3, '2026-12-15T21:00:00-05:00', 'North Texas', 'Buffalo'),
 (4, '2026-12-16T19:30:00-05:00', 'Fresno State', 'South Alabama'),
 (5, '2026-12-18T11:00:00-05:00', 'UConn', 'Florida Atlantic'),
 (6, '2026-12-18T14:30:00-05:00', 'Alabama', 'Cincinnati'),
 (7, '2026-12-18T20:00:00-05:00', 'Indiana', 'BYU'),
 (8, '2026-12-19T12:00:00-05:00', 'Iowa', 'Tennessee'),
 (9, '2026-12-19T15:30:00-05:00', 'Boise State', 'Texas'),
 (10, '2026-12-19T19:30:00-05:00', 'Texas Tech', 'Miami'),
 (11, '2026-12-21T11:00:00-05:00', 'Appalachian State', 'Middle Tennessee'),
 (12, '2026-12-21T14:30:00-05:00', 'Western Michigan', 'Texas State'),
 (13, '2026-12-22T13:30:00-05:00', 'Miami (Ohio)', 'Delaware'),
 (14, '2026-12-22T17:00:00-05:00', 'Toledo', 'Georgia Southern'),
 (15, '2026-12-22T20:30:00-05:00', 'Arizona State', 'Washington'),
 (16, '2026-12-23T14:00:00-05:00', 'Jacksonville State', 'Louisiana'),
 (17, '2026-12-23T17:30:00-05:00', 'UTSA', 'Air Force'),
 (18, '2026-12-23T19:30:00-05:00', 'Stanford', 'Oregon State'),
 (19, '2026-12-23T21:00:00-05:00', 'Liberty', 'New Mexico'),
 (20, '2026-12-24T14:30:00-05:00', 'Wyoming', 'Tulane'),
 (21, '2026-12-24T19:00:00-05:00', 'UNLV', 'San Diego State'),
 (22, '2026-12-26T12:00:00-05:00', 'Virginia', 'Northwestern'),
 (23, '2026-12-26T14:00:00-05:00', 'Pittsburgh', 'JMU'),
 (24, '2026-12-26T15:30:00-05:00', 'North Carolina', 'Illinois'),
 (25, '2026-12-26T17:30:00-05:00', 'Marshall', 'Central Michigan'),
 (26, '2026-12-26T19:30:00-05:00', 'Minnesota', 'UCF'),
 (27, '2026-12-28T14:00:00-05:00', 'Virginia Tech', 'Army'),
 (28, '2026-12-28T17:00:00-05:00', 'Duke', 'Arizona'),
 (29, '2026-12-29T14:00:00-05:00', 'East Carolina', 'South Carolina'),
 (30, '2026-12-29T17:30:00-05:00', 'Clemson', 'Oklahoma State'),
 (31, '2026-12-29T21:00:00-05:00', 'Houston', 'Oregon'),
 (32, '2026-12-30T11:30:00-05:00', 'Louisville', 'Auburn'),
 (33, '2026-12-30T15:00:00-05:00', 'Penn State', 'Kentucky'),
 (34, '2026-12-30T19:30:00-05:00', 'Utah', '@10'),
 (35, '2026-12-31T12:00:00-05:00', 'Florida', 'Nebraska'),
 (36, '2026-12-31T14:00:00-05:00', 'SMU', 'UCLA'),
 (37, '2026-12-31T15:45:00-05:00', 'USC', 'Ole Miss'),
 (38, '2026-12-31T19:30:00-05:00', 'Baylor', 'Missouri'),
 (39, '2027-01-01T12:00:00-05:00', 'Notre Dame', '@8'),
 (40, '2027-01-01T16:00:00-05:00', 'Georgia', '@7'),
 (41, '2027-01-01T20:00:00-05:00', 'Wake Forest', '@9'),
 (42, '2027-01-02T12:00:00-05:00', 'Oklahoma', 'Wisconsin'),
 (43, '2027-01-02T15:30:00-05:00', 'Memphis', 'Louisiana Tech'),
 (44, '2027-01-02T16:30:00-05:00', 'Ohio', 'North Dakota State'),
 (45, '2027-01-02T19:30:00-05:00', 'Iowa State', 'LSU'),
 (46, '2027-01-14T19:30:00-05:00', '@41', '@40'),
 (47, '2027-01-15T19:30:00-05:00', '@39', '@34'),
 (48, '2027-01-25T19:30:00-05:00', '@46', '@47') on conflict (id) do nothing;

create or replace function heembrock_private.sealed() returns trigger
language plpgsql set search_path = '' as $fn$
begin
  raise exception 'Submitted entries are permanent';
end
$fn$;
create or replace trigger sealed before update or delete on heembrock_private.entries
for each row execute function heembrock_private.sealed();

create or replace function heembrock_private.hash_key(secret text) returns bytea
language sql immutable strict set search_path = '' as $fn$
  select sha256(convert_to(secret, 'UTF8'))
$fn$;

create or replace function heembrock_private.new_key() returns text
language sql volatile set search_path = '' as $fn$
  select replace(gen_random_uuid()::text,'-','')
$fn$;

create or replace function heembrock_private.registration(salt uuid, display_name text, mailbox text)
returns bytea language sql immutable strict set search_path = '' as $fn$
  select heembrock_private.hash_key(salt::text || ':' ||
    lower(regexp_replace(trim(display_name),'[[:space:]]+',' ','g')) || chr(10) || lower(trim(mailbox)))
$fn$;

create or replace function heembrock_private.card_label(card uuid) returns text
language sql immutable set search_path = '' as $fn$
  select 'Card ' || upper(left(card::text,8))
$fn$;

-- The database rejects unknown game IDs, wrong teams, impossible playoff paths,
-- missing future picks, attempts to include past picks and non-integer scores.
create or replace function heembrock_private.check_card(
  choices jsonb, submitted timestamptz, official jsonb, is_result boolean
) returns text language plpgsql stable set search_path = '' as $fn$
declare
  g record; checked jsonb := '{}'; resolved jsonb := '{}'; pick text;
  a text; b text; k text;
begin
  if jsonb_typeof(choices) is distinct from 'object' then return 'Invalid card.'; end if;
  for g in select * from heembrock_private.games order by id loop
    k := g.id::text;
    if not is_result and (g.id=1 or g.kickoff<=submitted) then
      if choices ? k then return 'Game '||k||' is closed. Refresh your card and review it again.'; end if;
      if official ? k then resolved := resolved || jsonb_build_object(k,official->k); end if;
      continue;
    end if;
    if is_result and not (choices ? k) then continue; end if;
    pick := choices->>k;
    if pick is null or jsonb_typeof(choices->k) <> 'string' then return 'Missing pick for game '||k||'.'; end if;
    a := case when left(g.team_a,1)='@' then resolved->>substr(g.team_a,2) else g.team_a end;
    b := case when left(g.team_b,1)='@' then resolved->>substr(g.team_b,2) else g.team_b end;
    if is_result and pick='VOID' then
      if exists(select 1 from heembrock_private.games where team_a='@'||k or team_b='@'||k)
      then return 'A playoff game needs an advancing team.'; end if;
    elsif a is null or b is null or pick not in (a,b) then
      return 'Check the matchup for game '||k||'.';
    end if;
    checked := checked || jsonb_build_object(k,pick);
    resolved := resolved || jsonb_build_object(k,pick);
  end loop;
  if checked<>choices then return 'Invalid game numbers.'; end if;
  return null;
end
$fn$;

create or replace function heembrock_private.points(
  game_id integer, stamp timestamptz, kickoff timestamptz, pick text, winner text
) returns integer language sql immutable set search_path = '' as $fn$
  select case
    when winner='VOID' then 0
    when game_id=1 then 1
    when game_id in (2,3) then 1 + case when stamp < kickoff and pick=winner then 1 else 0 end
    when stamp < kickoff and pick=winner then 1
    else 0 end
$fn$;

-- Queuing is transactional. Only the optional scheduled worker contacts Resend.
create or replace function heembrock_private.enqueue(c heembrock_private.cards, what text, due timestamptz default null)
returns void language plpgsql set search_path='' as $fn$
begin
  if c.verified and not c.excluded and coalesce(c.profile->>'email','')<>'' and
    (select mail_enabled from heembrock_private.pool where id)
  then
    insert into heembrock_private.delivery(card_id,epoch,kind,deadline)
    values(c.id,c.mail_epoch,what,due) on conflict do nothing;
  end if;
end
$fn$;

create or replace function heembrock_private.card_view(c heembrock_private.cards)
returns jsonb language sql stable set search_path='' as $fn$
  select jsonb_build_object('label',heembrock_private.card_label(c.id),'profile',c.profile,
    'verified',c.verified,'excluded',c.excluded,'reminders',c.reminders,'leagueMode',c.league_mode,
    'revision',c.revision,'draft',case when c.excluded then null else c.draft end,
    'mail',coalesce((select jsonb_object_agg(kind,state) from heembrock_private.delivery
      where card_id=c.id and epoch=c.mail_epoch),'{}'::jsonb),
    'entry',(select to_jsonb(e)-'id' from heembrock_private.entries e where e.id=c.id))
$fn$;

-- A missing game is fine in a draft. All included picks must still be possible.
create or replace function heembrock_private.valid_draft(p jsonb, t jsonb, moment timestamptz, official jsonb)
returns boolean language plpgsql stable set search_path='' as $fn$
declare g record; seen jsonb:='{}'; valid jsonb:='{}'; k text; a text; b text;
begin
  if jsonb_typeof(p) is distinct from 'object' or
     (t is not null and t<>'null' and (jsonb_typeof(t)<>'number' or t::text !~ '^[0-9]{1,3}$' or t::text::integer>300))
     then return false; end if;
  for g in select * from heembrock_private.games order by id loop
    k:=g.id::text;
    if g.id=1 or g.kickoff<=moment then
      if official ? k then seen:=seen||jsonb_build_object(k,official->k); end if;
    elsif p ? k then
      a:=case when left(g.team_a,1)='@' then seen->>substr(g.team_a,2) else g.team_a end;
      b:=case when left(g.team_b,1)='@' then seen->>substr(g.team_b,2) else g.team_b end;
      if a is null or b is null or jsonb_typeof(p->k)<>'string' or (p->>k) not in (a,b) then return false; end if;
      valid:=valid||jsonb_build_object(k,p->k);
      seen:=seen||jsonb_build_object(k,p->k);
    end if;
  end loop;
  return valid=p;
end
$fn$;


create or replace function heembrock_private.public_view(secret text)
returns jsonb language sql stable set search_path = '' as $fn$
  with totals as (
    select e.id, c.profile, c.key_hash, c.mail_hash, sum(heembrock_private.points(
      g.id,e.stamp,g.kickoff,e.picks->>g.id::text,s.winners->>g.id::text
    )) as pts,
    case when s.total is not null then abs(e.tie-s.total) end as gap
    from heembrock_private.entries e join heembrock_private.cards c using(id)
    cross join heembrock_private.games g cross join heembrock_private.pool s
    where not c.excluded
    group by e.id,c.profile,c.key_hash,c.mail_hash,e.tie,s.total
  ), places as (
    select *, rank() over(order by pts desc, gap asc nulls last) as pos, count(*) over() as field
    from totals
  )
  select jsonb_build_object(
    'time',floor(extract(epoch from clock_timestamp())*1000),
    'access',jsonb_build_object('enabled',s.code_hash is not null,'verify',s.verify_email),
    'cutoff',s.cutoff, 'closed',s.closed, 'winners',s.winners,'total',s.total,
    'leagueAvailable',true,'syncDrafts',true,'mailEnabled',s.mail_enabled,'autoScores',s.scores_enabled,'details',s.score_details,
    'board',coalesce((select jsonb_agg(jsonb_build_object(
      'name',profile->>'name','points',pts,'gap',gap,'rank',pos
    ) order by pos,profile->>'name') from places where profile->'visible'='true'::jsonb),'[]'::jsonb),
    'mine',(select jsonb_build_object('points',pts,'gap',gap,'rank',pos,'field',field)
      from places where heembrock_private.hash_key(secret) in (key_hash,mail_hash)),
    'archive',coalesce((select jsonb_object_agg(year,scores) from heembrock_private.archive),'{}'::jsonb)
  ) from heembrock_private.pool s
$fn$;

create or replace function heembrock_private.admin_view(invitation text)
returns jsonb language sql stable set search_path = '' as $fn$
  select jsonb_build_object(
    'invite',invitation,'leagueAvailable',true,
    'settings',jsonb_build_object('version',s.version,'cutoff',s.cutoff,'closed',s.closed,
      'winners',s.winners,'total',s.total),
    'access',jsonb_build_object('enabled',s.code_hash is not null,'verify',s.verify_email),
    'automation',jsonb_build_object('installed',s.worker_installed,'mail',s.mail_enabled,
      'scores',s.scores_enabled,'status',s.worker_status,'holds',s.score_holds,
      'pending',(select count(*) from heembrock_private.delivery where state='pending'),
      'failed',(select count(*) from heembrock_private.delivery where state='failed'),
      'accepted',(select count(*) from heembrock_private.delivery where state='accepted')),
    'invites',coalesce((select jsonb_agg(jsonb_build_object(
      'id',c.id,'label',heembrock_private.card_label(c.id),'profile',c.profile,
      'excluded',c.excluded,'registered',c.registration_hash is not null,'verified',c.verified,
      'mail',(select jsonb_object_agg(kind,state) from heembrock_private.delivery where card_id=c.id and epoch=c.mail_epoch)
    ) order by c.issued) from heembrock_private.cards c),'[]'::jsonb),
    'entries',coalesce((select jsonb_agg(to_jsonb(e)||jsonb_build_object(
      'profile',c.profile,'label',heembrock_private.card_label(c.id),'excluded',c.excluded,
      'leagueMode',c.league_mode,
      'points',(select sum(heembrock_private.points(g.id,e.stamp,g.kickoff,e.picks->>g.id::text,s.winners->>g.id::text)) from heembrock_private.games g)
    ) order by e.stamp) from heembrock_private.entries e join heembrock_private.cards c using(id)),'[]'::jsonb),
    'log',coalesce((select jsonb_agg(jsonb_build_object('stamp',to_char(a.stamp at time zone 'UTC','YYYY-MM-DD HH24:MI:SS'),
      'action',a.action,'details',a.details::text) order by a.seq desc)
      from (select * from heembrock_private.audit order by seq desc limit 15) a),'[]'::jsonb)
  ) from heembrock_private.pool s
$fn$;

-- All mutations and their audit entries share the caller's database transaction.
create or replace function heembrock_private.request(payload jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $fn$
declare
  op text := payload->>'action';
  secret text := payload->>'key';
  h bytea := heembrock_private.hash_key(secret);
  s heembrock_private.pool%rowtype;
  c heembrock_private.cards%rowtype;
  join_code text; fingerprint bytea; validated boolean := false;
  submitted timestamptz; new_cutoff timestamptz; invitation text;
  data jsonb; note jsonb; shortname text; email text; msg text;
  num integer; scores jsonb; item jsonb; normalized jsonb := '[]';
begin
  if payload->>'season' is distinct from '2026-27-v2' or octet_length(payload::text)>65000
  then return jsonb_build_object('error','Invalid season or request. Refresh the site.'); end if;
  if op='public' then return heembrock_private.public_view(secret); end if;

  -- The public action never includes a pick. Only a submitted, active card
  -- can open this read-only projection, after the server's entry window shuts.
  -- Acquire locks in the same order as settings, exclusions and submissions.
  if op='league' then
    select * into s from heembrock_private.pool where id for share;
    select x.* into c from heembrock_private.cards x
      join heembrock_private.entries e on e.id=x.id
      where h in (x.key_hash,x.mail_hash) and not x.excluded for share of x;
    if not found then return jsonb_build_object('error','Open an active submitted card to see the league.'); end if;
    if not s.closed and clock_timestamp()<s.cutoff then
      return jsonb_build_object('error','League picks unlock when entries close.');
    end if;
    -- Explicit allowlist. The row number is only for distinguishing entries
    -- in this snapshot. There are no card IDs, receipts, contacts or drafts.
    with active as (
      select row_number() over(order by x.id) as entry_no, x.id=c.id as mine,
          x.league_mode as sharing, x.profile->>'name' as nickname, e.picks, e.tie
        from heembrock_private.entries e join heembrock_private.cards x using(id)
        where not x.excluded
    )
    select jsonb_build_object('winners',s.winners,'total',s.total,'field',count(*),
      'rows',coalesce(jsonb_agg(jsonb_build_object('num',entry_no,'mine',mine,
        'name',case when sharing='name' then nickname end,'picks',picks,'tie',tie)
        order by entry_no) filter(where mine or sharing in ('number','name')),'[]'::jsonb))
      into data from active;
    return data;
  end if;

  if op in ('manage','create','rotate','archive','scores','settings','access','exclude','automation','sendCopy') then
    select * into s from heembrock_private.pool where admin_hash=h for update;
    if not found then return jsonb_build_object('error','Invalid commissioner key.'); end if;
    if op in ('scores','settings','access','exclude','automation') and (payload->>'version')::integer is distinct from s.version
    then return jsonb_build_object('error','Settings changed. Refresh before saving.'); end if;
    if op='sendCopy' then
      if not s.mail_enabled then return jsonb_build_object('error','Enable card emails first.'); end if;
      select * into c from heembrock_private.cards where id=(payload->>'id')::uuid for update;
      if not found or c.excluded or not c.verified then return jsonb_build_object('error','This card needs a verified contact.'); end if;
      shortname:=case when exists(select 1 from heembrock_private.entries where id=c.id) then 'receipt' else 'link' end;
      if exists(select 1 from heembrock_private.delivery where card_id=c.id and epoch=c.mail_epoch and kind=shortname
           and (state='pending' or created>clock_timestamp()-interval '60 seconds'))
        then return jsonb_build_object('error','Already queued or sent recently. Wait at least one minute.'); end if;
      update heembrock_private.delivery set id=gen_random_uuid(),created=clock_timestamp(),next_try=clock_timestamp(),
        attempts=0,reason=null,state='pending' where card_id=c.id and epoch=c.mail_epoch and kind=shortname;
      if not found then perform heembrock_private.enqueue(c,shortname); end if;
      note:=jsonb_build_object('card',heembrock_private.card_label(c.id),'kind',shortname);
    elsif op='automation' then
      if not s.worker_installed or jsonb_typeof(payload->'mail') is distinct from 'boolean'
        or jsonb_typeof(payload->'scores') is distinct from 'boolean'
        then return jsonb_build_object('error','Install the automation SQL and choose both settings.'); end if;
      if (payload->>'mail')::boolean and not coalesce((s.worker_status->>'keyReady')::boolean,false)
        then return jsonb_build_object('error','Add heembrock_resend_key in Vault and wait for the next worker check.'); end if;
      if payload ? 'verify' and jsonb_typeof(payload->'verify') is distinct from 'boolean' then
        return jsonb_build_object('error','Select the verification setting.'); end if;
      update heembrock_private.pool set mail_enabled=(payload->>'mail')::boolean,
        verify_email=case when code_hash is not null and payload ? 'verify' then (payload->>'verify')::boolean else verify_email end,
        scores_enabled=(payload->>'scores')::boolean,version=version+1 where id;
      note:=jsonb_build_object('mail',payload->'mail','scores',payload->'scores','verify',payload->'verify');
    elsif op='access' then
      if jsonb_typeof(payload->'enabled') is distinct from 'boolean'
        or jsonb_typeof(payload->'verify') is distinct from 'boolean'
      then return jsonb_build_object('error','Choose the registration settings.'); end if;
      if (payload->>'enabled')::boolean then
        -- 64 random bits. Only the commissioner receives the plaintext on creation.
        join_code := upper(left(heembrock_private.new_key(),8)||left(heembrock_private.new_key(),8));
      end if;
      update heembrock_private.pool set code_hash=heembrock_private.hash_key(join_code),
        verify_email=join_code is not null and (payload->>'verify')::boolean,
        version=version+1 where id=true;
      note := jsonb_build_object('enabled',join_code is not null,'verify',payload->'verify');
    elsif op='exclude' then
      if jsonb_typeof(payload->'excluded') is distinct from 'boolean'
      then return jsonb_build_object('error','Choose whether to exclude this card.'); end if;
      update heembrock_private.cards set excluded=(payload->>'excluded')::boolean
        where id=(payload->>'id')::uuid returning * into c;
      if not found then return jsonb_build_object('error','Unknown card.'); end if;
      if c.excluded then
        update heembrock_private.delivery set state='cancelled' where card_id=c.id and state in ('pending','failed');
      end if;
      update heembrock_private.pool set version=version+1 where id=true;
      note := jsonb_build_object('card',heembrock_private.card_label(c.id),'excluded',c.excluded);
    elsif op='create' then
      invitation := heembrock_private.new_key();
      insert into heembrock_private.cards(key_hash) values (heembrock_private.hash_key(invitation)) returning * into c;
      note := to_jsonb(heembrock_private.card_label(c.id));
    elsif op='rotate' then
      invitation := heembrock_private.new_key();
      update heembrock_private.cards set key_hash=heembrock_private.hash_key(invitation),mail_hash=null,mail_epoch=gen_random_uuid()
        where id=(payload->>'id')::uuid returning * into c;
      if not found then return jsonb_build_object('error','Unknown card.'); end if;
      note := to_jsonb(heembrock_private.card_label(c.id));
      update heembrock_private.delivery set state='cancelled' where card_id=c.id and state in ('pending','failed');
      perform heembrock_private.enqueue(c,'link');
    elsif op='settings' then
      new_cutoff := (payload->>'cutoff')::timestamptz;
      if new_cutoff is null or not isfinite(new_cutoff)
        or jsonb_typeof(payload->'closed') is distinct from 'boolean'
        or coalesce(length(trim(payload->>'reason')),0) not between 1 and 200
      then return jsonb_build_object('error','Provide a deadline and a reason.'); end if;
      update heembrock_private.pool set cutoff=new_cutoff,closed=(payload->>'closed')::boolean,version=version+1 where id=true;
      note := jsonb_build_object('from',s.cutoff,'to',new_cutoff,'closed',payload->'closed','reason',payload->>'reason');
    elsif op='scores' then
      data := payload->'winners';
      msg := heembrock_private.check_card(data,null,'{}',true);
      if msg is not null then return jsonb_build_object('error',msg); end if;
      if payload->>'total' is not null and (jsonb_typeof(payload->'total')<>'number'
        or (payload->>'total') !~ '^[0-9]{1,3}$' or (payload->>'total')::integer>300
        or coalesce(data->>'48','VOID')='VOID')
      then return jsonb_build_object('error','Check the championship result and total.'); end if;
      -- An intentional commissioner correction or clearance always wins.
      for shortname in select id::text from heembrock_private.games loop
        if (s.winners->shortname) is distinct from (data->shortname) or
           (shortname='48' and s.total is distinct from (payload->>'total')::integer) then
          s.score_holds:=s.score_holds||jsonb_build_object(shortname,true);
          s.score_details:=s.score_details-shortname;
        end if;
      end loop;
      update heembrock_private.pool set score_details=s.score_details,score_holds=s.score_holds,winners=data,total=(payload->>'total')::integer,version=version+1 where id=true;
      note := jsonb_build_object('winners',data,'total',payload->'total');
    elsif op='archive' then
      num := (payload->>'year')::integer;
      scores := payload->'rows';
      if num is null or num not between 1900 and 2025 or jsonb_typeof(payload->'final') is distinct from 'boolean'
        or jsonb_typeof(scores) is distinct from 'array' or jsonb_array_length(scores) not between 1 and 500
      then return jsonb_build_object('error','Check the archive year and entries.'); end if;
      for item in select value from jsonb_array_elements(scores) loop
        if jsonb_array_length(item) not in (2,3) or
          (jsonb_array_length(item)=3 and (jsonb_typeof(item->2)<>'string' or item->>2 !~ '^[0-9]{1,9}$')) or jsonb_typeof(item->0) is distinct from 'string'
          or (item->>0) !~ '^([[:upper:]]\.){1,3}$' or jsonb_typeof(item->1) is distinct from 'number'
          or (item->>1) !~ '^[0-9]{1,3}$'
        then return jsonb_build_object('error','Only initials and a whole number score can be archived.'); end if;
      end loop;
      select jsonb_agg(case when jsonb_array_length(value)=2 then value else
        jsonb_build_array(value->0,value->1,left(encode(heembrock_private.hash_key(
          s.registration_salt::text||':archive:'||(value->>2)),'hex'),24)) end
        order by (value->>1)::integer desc,ord) into normalized
        from jsonb_array_elements(scores) with ordinality as t(value,ord);
      if exists(select 1 from jsonb_array_elements(normalized) e where e->>2 is not null group by e->>2 having count(*)>1)
        then return jsonb_build_object('error','Use each private player number only once per season.'); end if;
      insert into heembrock_private.archive(year,scores) values (num,jsonb_build_object('rows',normalized,'final',payload->'final'))
        on conflict (year) do update set scores=excluded.scores;
      note := jsonb_build_object('year',num,'count',jsonb_array_length(normalized));
    end if;
    if op<>'manage' then insert into heembrock_private.audit(action,details) values(op,note); end if;
    return heembrock_private.admin_view(invitation) ||
      case when join_code is null then '{}'::jsonb else jsonb_build_object('code',join_code) end;
  end if;

  if op in ('join','checkCode') then
    -- Serialize registrations with changes to the code, deadline and card roster.
    join_code := upper(regexp_replace(payload->>'code','[-[:space:]]','','g'));
    select * into s from heembrock_private.pool where code_hash=heembrock_private.hash_key(join_code)
      and join_code ~ '^[0-9A-F]{16}$' for update;
    if not found then return jsonb_build_object('error','Check the shared code or ask the commissioner for the latest one.'); end if;
    if s.closed or clock_timestamp()>=s.cutoff then return jsonb_build_object('error','Entries are closed.'); end if;
    if op='checkCode' then return jsonb_build_object('verify',s.verify_email); end if;
    data := payload->'profile';
    shortname := trim(data->>'name'); email := lower(trim(data->>'email'));
    if jsonb_typeof(data->'name') is distinct from 'string' or length(shortname) not between 1 and 36
      or shortname ~ '[[:cntrl:]]' or jsonb_typeof(data->'email') is distinct from 'string'
      or length(email)>160 or email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      or jsonb_typeof(data->'visible') is distinct from 'boolean'
    then return jsonb_build_object('error','Enter a player name and email address.'); end if;
    if s.verify_email then
      -- Supabase validates the JWT. Never trust a browser claim of verification.
      select exists(select 1 from auth.users u where u.id=auth.uid()
        and u.email_confirmed_at is not null and lower(u.email)=lower(trim(data->>'email'))) into validated;
      if not validated then return jsonb_build_object('error','Verify this email address before joining.'); end if;
    end if;
    fingerprint := heembrock_private.registration(s.registration_salt,shortname,email);
    if exists(select 1 from heembrock_private.cards x where x.registration_hash=fingerprint or
      heembrock_private.registration(s.registration_salt,x.profile->>'name',x.profile->>'email')=fingerprint)
    then return jsonb_build_object('error','This player is already registered. Use your private link or ask the commissioner for a replacement. Family members sharing an email should use different names.'); end if;
    invitation := heembrock_private.new_key();
    insert into heembrock_private.cards(key_hash,registration_hash,verified,reminders,profile)
      values(heembrock_private.hash_key(invitation),fingerprint,validated,validated and coalesce(payload->'reminders'='true'::jsonb,false),
        jsonb_build_object('name',shortname,'email',email,'visible',data->'visible')) returning * into c;
    perform heembrock_private.enqueue(c,'link');
    return heembrock_private.card_view(c)||jsonb_build_object('invite',invitation);
  end if;

  if op is null or op not in ('me','profile','delete','submit','draft','verifyContact')
  then return jsonb_build_object('error','Unknown request.'); end if;
  -- Lock in the same order as the commissioner. An entry cannot race a closure or link rotation.
  if op in ('submit','draft','verifyContact') then select * into s from heembrock_private.pool for share; end if;
  if op='profile' then select * into s from heembrock_private.pool for update; end if;
  select * into c from heembrock_private.cards where h in (key_hash,mail_hash) for update;
  if not found then return jsonb_build_object('error','Open your latest private invitation.'); end if;
  if c.excluded and op not in ('me','delete') then
    return jsonb_build_object('error','The commissioner has excluded this card. Contact them for help.');
  end if;
  if op in ('submit','profile') and payload ? 'leagueMode' and
     (jsonb_typeof(payload->'leagueMode') is distinct from 'string'
        or payload->>'leagueMode' not in ('private','number','name')) then
    return jsonb_build_object('error','Choose who can see your picks.');
  end if;
  if op='verifyContact' then
    if c.profile is null or not exists(select 1 from auth.users u where u.id=auth.uid()
        and u.email_confirmed_at is not null and lower(u.email)=lower(c.profile->>'email'))
      then return jsonb_build_object('error','Verify your saved address first.'); end if;
    update heembrock_private.cards set verified=true where id=c.id returning * into c;
    perform heembrock_private.enqueue(c,'link');
    if exists(select 1 from heembrock_private.entries where id=c.id) then perform heembrock_private.enqueue(c,'receipt'); end if;
  elsif op='draft' then
    submitted:=clock_timestamp();
    if s.closed or submitted>=s.cutoff then return jsonb_build_object('error','Entries are closed.'); end if;
    if exists(select 1 from heembrock_private.entries where id=c.id) then return heembrock_private.card_view(c); end if;
    if payload->'revision' is distinct from to_jsonb(c.revision) then
      return heembrock_private.card_view(c)||jsonb_build_object('conflict',true); end if;
    if not heembrock_private.valid_draft(payload->'picks',payload->'tie',submitted,s.winners) then
      return jsonb_build_object('error','Check the open games and playoff matchups.'); end if;
    update heembrock_private.cards set revision=revision+1,draft=jsonb_build_object(
      'picks',payload->'picks','tie',payload->'tie','stamp',submitted)
      where id=c.id returning * into c;
  elsif op='profile' then
    data := payload->'profile';
    shortname := trim(data->>'name'); email := trim(data->>'email');
    if jsonb_typeof(data->'name') is distinct from 'string' or length(shortname) not between 1 and 36
      or shortname ~ '[[:cntrl:]]' or jsonb_typeof(data->'email') is distinct from 'string'
      or length(email)>160 or (email<>'' and email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
      or jsonb_typeof(data->'visible') is distinct from 'boolean'
    then return jsonb_build_object('error','Check your name, optional email and visibility.'); end if;
    if email<>'' then
      fingerprint := heembrock_private.registration(s.registration_salt,shortname,email);
      if exists(select 1 from heembrock_private.cards x where x.id<>c.id and
        (x.registration_hash=fingerprint or heembrock_private.registration(s.registration_salt,x.profile->>'name',x.profile->>'email')=fingerprint))
      then return jsonb_build_object('error','That player name and email are already used.'); end if;
    end if;
    update heembrock_private.cards set profile=jsonb_build_object('name',shortname,'email',email,'visible',data->'visible'),
      league_mode=coalesce(payload->>'leagueMode',c.league_mode),
      verified=c.verified and lower(email)=lower(coalesce(c.profile->>'email','')),
      reminders=c.verified and lower(email)=lower(c.profile->>'email') and coalesce(payload->'reminders'='true'::jsonb,c.reminders),
      mail_epoch=case when lower(email)<>lower(coalesce(c.profile->>'email','')) then gen_random_uuid() else c.mail_epoch end
      where id=c.id returning * into c;
  elsif op='delete' then
    update heembrock_private.cards set profile=null,league_mode='private',verified=false,reminders=false,mail_epoch=gen_random_uuid() where id=c.id returning * into c;
  elsif op='submit' then
    submitted := clock_timestamp();
    if s.closed or submitted>=s.cutoff then return jsonb_build_object('error','Entries are closed.'); end if;
    if exists(select 1 from heembrock_private.entries where id=c.id)
      then return jsonb_build_object('error','Already submitted. Reopen your link for your receipt.'); end if;
    if coalesce(payload->'revision','0'::jsonb) is distinct from to_jsonb(c.revision) then
      return jsonb_build_object('error','This draft changed on another device. Refresh and review your picks.'); end if;
    if jsonb_typeof(payload->'tie') is distinct from 'number' or (payload->>'tie') !~ '^[0-9]{1,3}$'
      or (payload->>'tie')::integer>300 then return jsonb_build_object('error','Enter the championship tiebreaker.'); end if;
    msg := heembrock_private.check_card(payload->'picks',submitted,s.winners,false);
    if msg is not null then return jsonb_build_object('error',msg); end if;
    insert into heembrock_private.entries(id,stamp,picks,tie)
      values(c.id,submitted,payload->'picks',(payload->>'tie')::integer);
    update heembrock_private.cards set draft=null,revision=revision+1,
      league_mode=coalesce(payload->>'leagueMode','private') where id=c.id returning * into c;
    perform heembrock_private.enqueue(c,'receipt');
  end if;
  -- Do not let an earlier mailbox retain access to a changed contact.
  -- If the user is on that emailed link, give them a fresh primary one.
  if op in ('delete','profile') and not c.verified and c.mail_hash is not null then
    if h=c.mail_hash then invitation:=heembrock_private.new_key(); end if;
    update heembrock_private.cards set mail_hash=null,key_hash=coalesce(heembrock_private.hash_key(invitation),key_hash)
      where id=c.id returning * into c;
  end if;
  if op in ('delete','profile','submit') then
    update heembrock_private.delivery set state='cancelled' where card_id=c.id and state in ('pending','failed')
      and (epoch<>c.mail_epoch or (kind='reminder' and (not c.reminders or op='submit')));
  end if;
  return heembrock_private.card_view(c)||case when invitation is null then '{}'::jsonb else jsonb_build_object('invite',invitation) end;
exception when data_exception then
  return jsonb_build_object('error','Invalid input. Check the fields and try again.');
end
$fn$;

-- Expose one narrow RPC to the Supabase Data API. Never expose the private schema.
create or replace function public.heembrock(payload jsonb) returns jsonb
language sql volatile security invoker set search_path = '' as $fn$
  select heembrock_private.request(payload)
$fn$;
revoke all on all functions in schema heembrock_private from public, anon, authenticated;
revoke all on function public.heembrock(jsonb) from public, anon, authenticated;
grant execute on function heembrock_private.request(jsonb) to anon, authenticated;
grant execute on function public.heembrock(jsonb) to anon, authenticated;

-- A database owner can reissue a lost commissioner key with reset-commissioner.sql.
create or replace function heembrock_private.initialize() returns text
language plpgsql set search_path = '' as $fn$
declare k text := heembrock_private.new_key()||heembrock_private.new_key();
begin
  insert into heembrock_private.pool(admin_hash) values(heembrock_private.hash_key(k)) on conflict do nothing;
  if found then return k; end if;
  return 'Already set up. Shared access is installed. Your commissioner key is unchanged.';
end
$fn$;
revoke all on function heembrock_private.initialize() from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
select heembrock_private.initialize() as private_commissioner_key;
