-- Phase 2. Run once after setup.sql. Re-running preserves entries and consent.
begin;
alter table heembrock_private.cards add column if not exists share_early boolean not null default false;
create table if not exists heembrock_private.day_history(
 signature text primary key, recorded timestamptz not null, winners jsonb not null,
 trials integer not null, counts jsonb not null, splits jsonb not null, ranks jsonb not null
);
alter table heembrock_private.day_history enable row level security;
revoke all on heembrock_private.day_history from public,anon,authenticated;

-- A change in audience or exclusion cancels early consent.
create or replace function heembrock_private.reset_early() returns trigger
language plpgsql set search_path='' as $fn$
begin
 if new.league_mode is distinct from old.league_mode or new.excluded or new.league_mode='private'
 then new.share_early:=false; end if;
 return new;
end
$fn$;
create or replace trigger cup_reset_early before update of league_mode,excluded on heembrock_private.cards
 for each row execute function heembrock_private.reset_early();
revoke all on function heembrock_private.reset_early() from public,anon,authenticated;

-- Extend the existing 50,000-draw job. Counts and conditional estimates use the same finishes.

create or replace function heembrock_private.odds_tick()
returns void language plpgsql set search_path='' as $fn$
declare
  s heembrock_private.pool%rowtype;
  sig text; model jsonb; fixed int[]; prob int[]; names text[]; first_team text[];
  rounds int[]:=array[7,8,9,10,34,39,40,41,46,47,48];
  known bit(48):=0::bit(48);
  keys uuid[]:='{}'; masks bit varying[]:='{}'; bases int[]:='{}'; guesses int[]:='{}';
  entry record; card bit(120); pts int; team text; actual text; pos int; offset_bit int;
  splits jsonb; n int:=50000; finished boolean; counts jsonb;
begin
  if not pg_try_advisory_xact_lock(62727103) then return; end if;
  select * into s from heembrock_private.pool where id;
  if not found then return; end if;
  sig:=heembrock_private.odds_key(s);
  if exists(select 1 from heembrock_private.odds_cache where signature=sig) and exists(select 1 from heembrock_private.day_history where signature=sig)
    or not exists(select 1 from heembrock_private.entries e join heembrock_private.cards c using(id) where not c.excluded)
    then return; end if;
  model:=heembrock_private.odds_model();
  fixed:=array(select jsonb_array_elements_text(model->'fixed')::int);
  prob:=array(select jsonb_array_elements_text(model->'p')::int);
  names:=array(select jsonb_array_elements_text(model->'teams'));
  first_team:=array(select team_a from heembrock_private.games order by id);
  finished:=(s.total is not null or s.winners->>'48'='VOID') is true
      and not exists(select 1 from generate_series(2,48) k where not s.winners ? k::text);
  for j in 1..11 loop
    team:=s.winners->>rounds[j]::text;
    if team is not null and team<>'VOID' then
      offset_bit:=case when j<=4 then 0 when j<=8 then 12 when j<=10 then 24 else 36 end;
      known:=set_bit(known,offset_bit+array_position(names,team)-1,1);
    end if;
  end loop;
  for entry in select e.* from heembrock_private.entries e join heembrock_private.cards c using(id)
        where not c.excluded order by e.id loop
    keys:=array_append(keys,entry.id);
    guesses:=array_append(guesses,entry.tie);
    card:=0::bit(120); pts:=0;
    for i in 2..48 loop
      team:=entry.picks->>i::text;
      if team is null then continue; end if;
      actual:=s.winners->>i::text;
      if actual is not null then
        pts:=pts+(team=actual)::int;
      else
        pos:=array_position(fixed,i);
        if pos is not null then
          offset_bit:=pos-1+case when first_team[i]=team then 0 else 36 end;
        else
          offset_bit:=72+case when i<=10 then 0 when i<=41 then 12 when i<=47 then 24 else 36 end
            +array_position(names,team)-1;
        end if;
        card:=set_bit(card,offset_bit,1);
      end if;
    end loop;
    masks:=array_append(masks,card);
    bases:=array_append(bases,pts);
  end loop;
  if finished then n:=1; end if;
  -- A private cron session. A stable seed avoids jitter on retries.
  perform setseed(0.261212);
  with paths as materialized (
    select play,mass,totals,sum(mass) over(order by play) as hi,sum(mass) over() as full_mass
      from heembrock_private.odds_brackets(known)
  ), draws as materialized (
    select p.play,heembrock_private.odds_draw(prob) as side_a,
      case when s.winners->>'48'='VOID' then null
        else coalesce(s.total,get_byte(p.totals,floor(random()*256)::int)) end as title
    from paths p cross join lateral generate_series(1,
      (round(n*p.hi/p.full_mass)-round(n*(p.hi-p.mass)/p.full_mass))::int) reps
  ), outcomes as materialized (
    select (side_a || (~side_a) || play) as bits,title from draws
  ), best as materialized (
    select array(
      select x.uid from unnest(keys,masks,bases,guesses) x(uid,card_bits,base_pts,prediction)
        order by x.base_pts+bit_count(x.card_bits & d.bits) desc,abs(x.prediction-d.title)
        fetch first 1 row with ties
    ) as ids,d.bits from outcomes d
  ), next_games as materialized (
    -- Condition on known matchups on the next unsettled Eastern game date.
    select id,case when id=any(fixed) then array_position(fixed,id)-1
      else 72 + case when id<=10 then 0 when id<=41 then 12 when id<=47 then 24 else 36 end
        +array_position(names,a)-1 end as bit_index
    from (select g.id,
      case when left(team_a,1)='@' then s.winners->>substr(team_a,2) else team_a end a,
      case when left(team_b,1)='@' then s.winners->>substr(team_b,2) else team_b end b,
      dense_rank() over(order by (kickoff at time zone 'America/New_York')::date) as slate
      from heembrock_private.games g where g.id>1 and not (s.winners ? g.id::text)) games
    where slate=1 and a is not null and b is not null
  ), by_side as (
    select g.id, get_bit(b.bits,g.bit_index) as side_a, u.uid, count(*) as hits
    from best b cross join next_games g
    cross join lateral unnest(array_prepend(null::uuid,b.ids)) u(uid)
    group by 1,2,3
  ), by_game as (
    select id,side_a,jsonb_object_agg(coalesce(uid::text,'n'),hits) as hits
    from by_side group by 1,2
  ), summary as (
    select u.uid, count(*) filter(where cardinality(b.ids)=1) as solo,
           count(*) filter(where cardinality(b.ids)>1) as joint
    from best b cross join lateral unnest(b.ids) u(uid) group by u.uid
  )
  select jsonb_object_agg(z.uid::text,jsonb_build_array(coalesce(t.solo,0),coalesce(t.joint,0)))
    , (select jsonb_object_agg(id::text||':'||side_a::text,hits) from by_game)
    into counts,splits from unnest(keys) z(uid) left join summary t using(uid);
  if not exists(select 1 from jsonb_each(counts) v where v.value<>'[0,0]'::jsonb) then
    raise exception 'No compatible finishes';
  end if;
  -- The signature also prevents serving stale odds during concurrent edits.
  if sig is distinct from (select heembrock_private.odds_key(p) from heembrock_private.pool p where p.id) then return; end if;
  insert into heembrock_private.odds_cache(signature,snapshot)
    values(sig,jsonb_build_object('at',clock_timestamp(),'n',n,'counts',counts))
    on conflict(id) do update set signature=excluded.signature,snapshot=excluded.snapshot;
  insert into heembrock_private.day_history(signature, recorded, winners, trials, counts, splits, ranks)
    select sig, clock_timestamp(), s.winners, n, counts, coalesce(splits,'{}'), jsonb_object_agg(id::text,place)
    from (select e.id, rank() over(order by sum(heembrock_private.points(g.id,e.stamp,g.kickoff,
      e.picks->>g.id::text,s.winners->>g.id::text)) desc,abs(e.tie-s.total)) place
      from heembrock_private.entries e cross join heembrock_private.games g
      where e.id=any(keys) group by e.id,e.tie) ranked
    on conflict(signature) do update set recorded=excluded.recorded, ranks=excluded.ranks,
      counts=excluded.counts, splits=excluded.splits, trials=excluded.trials;
end
$fn$;
revoke all on function heembrock_private.odds_tick() from public,anon,authenticated;

create or replace function public.heembrock_day(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare
 s heembrock_private.pool%rowtype;
 c heembrock_private.cards%rowtype;
 f heembrock_private.day_history%rowtype;
 h bytea; locked boolean; data jsonb; previous jsonb; guide jsonb;
begin
 if payload->>'season' is distinct from '2026-27-v2' or octet_length(payload::text)>2048
   or coalesce(payload->>'action','') not in ('day','early') then
   return jsonb_build_object('error','Invalid Game Day request.');
 end if;
 h:=heembrock_private.hash_key(payload->>'key');
 select * into strict s from heembrock_private.pool where id for share;
 select x.* into c from heembrock_private.cards x join heembrock_private.entries e using(id)
   where h in (x.key_hash,x.mail_hash) and not x.excluded for update of x;
 if not found then return jsonb_build_object('error','Open an active submitted card to use Game Day.'); end if;
 locked:=s.closed or clock_timestamp()>=s.cutoff;
 if payload->>'action'='early' then
   if jsonb_typeof(payload->'enabled') is distinct from 'boolean' or locked or c.league_mode='private'
     or payload->>'mode' is distinct from c.league_mode then
     return jsonb_build_object('error','Refresh Game Day and check your sharing settings.');
   end if;
   update heembrock_private.cards set share_early=(payload->>'enabled')::boolean where id=c.id returning * into c;
 end if;
 select * into f from heembrock_private.day_history where signature=heembrock_private.odds_key(s);
 select ranks into previous from heembrock_private.day_history where recorded<f.recorded and winners<>s.winners
  order by recorded desc limit 1;
 -- Only the caller's conditional counts leave the server. In each pair A comes first.
 select jsonb_object_agg(split_part(k,':',1),jsonb_build_array(
   jsonb_build_array(v->'n',coalesce(v->(c.id::text),'0')),
   jsonb_build_array(other->'n',coalesce(other->(c.id::text),'0'))))
 into guide from jsonb_each(f.splits) a(k,v)
 cross join lateral (select f.splits->(split_part(k,':',1)||':0') as other) b
 where right(k,2)=':1' and other is not null;
 with active as materialized (
   select row_number() over(order by x.id) num,x.id=c.id mine,x.id::text uid,
     case when x.league_mode='name' then x.profile->>'name' end nickname,e.picks,e.tie,
     x.id=c.id or (x.league_mode in ('number','name') and (locked or x.share_early)) visible
   from heembrock_private.entries e join heembrock_private.cards x using(id) where not x.excluded
 ), trend as (
   select a.uid,jsonb_agg(jsonb_build_array(t.recorded,t.trials,t.counts->a.uid) order by t.recorded) series
   from active a cross join (select recorded,trials,counts from heembrock_private.day_history order by recorded desc limit 100) t
   where a.visible and t.counts ? a.uid group by a.uid
 )
 select jsonb_build_object('field',count(*),'winners',s.winners,'total',s.total,'details',s.score_details,
  'locked',locked,'early',c.share_early,'mode',c.league_mode,'guide',guide,'n',f.trials,'at',f.recorded,
  'rows',jsonb_agg(jsonb_build_object('num',a.num,'mine',a.mine,'name',a.nickname,'picks',a.picks,
    'tie',a.tie,'place',f.ranks->a.uid,'previous',previous->a.uid,'wins',f.counts->a.uid,
    'trend',t.series) order by a.num) filter(where a.visible))
 into data from active a left join trend t using(uid);
 return data;
end
$fn$;
revoke all on function public.heembrock_day(jsonb) from public,anon,authenticated;
grant execute on function public.heembrock_day(jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
select 'Game Day installed. Allow up to two minutes for the first forecast.' as status;
