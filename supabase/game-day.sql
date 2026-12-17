-- Phases 2–4. Run once after setup.sql. Re-running preserves entries and consent.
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

-- Analytics run independently of the scoring and submission code.
create table if not exists heembrock_private.insights(
 id boolean primary key default true check(id), signature text not null, data jsonb not null
);
create table if not exists heembrock_private.honours(
 id uuid primary key references heembrock_private.entries(id), commissioner boolean not null default false,
 archive_ref text unique
);
alter table heembrock_private.insights enable row level security;
alter table heembrock_private.honours enable row level security;
revoke all on heembrock_private.insights,heembrock_private.honours from public,anon,authenticated;
-- Optional SQL Editor link. A roster label is never a login credential.
create or replace function heembrock_private.set_honours(label text, is_commissioner boolean, archive_number text default null)
returns void language plpgsql set search_path='' as $fn$
declare who uuid; ref text;
begin
 select id into strict who from heembrock_private.entries e where heembrock_private.card_label(e.id)=label;
 if archive_number is not null then
   if archive_number !~ '^[0-9]{1,9}$' then raise exception 'Check archive number'; end if;
   select left(encode(heembrock_private.hash_key(registration_salt::text||':archive:'||archive_number),'hex'),24)
    into ref from heembrock_private.pool where id;
   if not exists(select 1 from heembrock_private.archive a cross join lateral jsonb_array_elements(a.scores->'rows') r where r->>2=ref)
    then raise exception 'Unknown archive number'; end if;
 end if;
 insert into heembrock_private.honours values(who,is_commissioner,ref)
 on conflict(id) do update set commissioner=excluded.commissioner,archive_ref=excluded.archive_ref;
end
$fn$;
revoke all on function heembrock_private.set_honours(text,boolean,text) from public,anon,authenticated;

-- Favor or oppose every independent pick simultaneously. Branch on missed
-- unsettled games with rival votes. Never certify a truncated search.
create or replace function heembrock_private.fixed_extremes(card bit varying, field_mask bit varying)
returns table(fav bit varying,opp bit varying) language plpgsql immutable set search_path='' as $fn$
declare a bit(36):=substring(card,1,36); b bit(36):=substring(card,37,36);
 used bit(36):=substring(field_mask,1,36)|substring(field_mask,37,36);
 missing int[]:=array(select j from generate_series(0,35) j where get_bit(used & ~(a|b),j)=1);
 side bit(36);
begin
 if cardinality(missing)>6 then return; end if;
 for k in 0..(1<<cardinality(missing))-1 loop
  side:=0::bit(36);
  for j in 1..cardinality(missing) loop side:=set_bit(side,missing[j],(k>>(j-1))&1); end loop;
  fav:=(a|side)||(~(a|side)); opp:=(b|side)||(~(b|side)); return next;
 end loop;
end
$fn$;
revoke all on function heembrock_private.fixed_extremes(bit varying,bit varying) from public,anon,authenticated;
create or replace function heembrock_private.insights_tick()
returns void language plpgsql set search_path='' as $fn$
declare
  s heembrock_private.pool%rowtype;
  sig text; model jsonb; fixed int[]; prob int[]; names text[]; first_team text[];
  rounds int[]:=array[7,8,9,10,34,39,40,41,46,47,48];
  known bit(48):=0::bit(48);
  keys uuid[]:='{}'; masks bit varying[]:='{}'; bases int[]:='{}'; guesses int[]:='{}';
  entry record; card bit(120); pts int; team text; actual text; pos int; offset_bit int;
  metrics jsonb; bounds jsonb; floors int; n int:=50000; finished boolean;
begin
  if not pg_try_advisory_xact_lock(62727104) then return; end if;
  select * into s from heembrock_private.pool where id;
  if not found then return; end if;
  sig:=heembrock_private.odds_key(s);
  if exists(select 1 from heembrock_private.insights where signature=sig)
    or not exists(select 1 from heembrock_private.day_history where signature=sig) then return; end if;
  select count(*) into floors from generate_series(1,3) k where s.winners->>k::text is distinct from 'VOID';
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
  ), trial as (
    -- One score unit outranks every possible championship error.
    select ranked.* from draws d cross join lateral (
      select z.*,rank() over w as finish_pos,first_value(uid) over w as leader,
        first_value(val) over w as high,min(val) over() as low
      from (select x.uid,sc.pts,sc.pts*1000-coalesce(abs(x.prediction-d.title),0) as val
        from unnest(keys,masks,bases,guesses) x(uid,card_bits,base_pts,prediction)
        cross join lateral (select x.base_pts+bit_count(x.card_bits & (d.side_a || (~d.side_a) || d.play)) as pts) sc
      ) z window w as (order by val desc)
    ) ranked
  ), bins as (
    select uid,finish_pos,case when finish_pos=2 then leader end as blocker,count(*) as hits,
      count(*) filter(where val=low) as bottom,sum(trial.pts) as points,
      count(*) filter(where val+1000>=high) as extra
    from trial group by 1,2,3
  ), margins as (
    select uid, jsonb_object_agg(blocker::text,hits) filter(where blocker is not null) as rivals,
      sum(bottom) as bottom,sum(points) as points,sum(extra) as extra,
      sum(hits*finish_pos) as ranks,coalesce(sum(hits) filter(where finish_pos<=3),0) as podium,
      coalesce(sum(hits) filter(where finish_pos=1),0) as firsts
    from bins group by uid
  ), histogram as (
    select uid,jsonb_object_agg(finish_pos::text,hits) as dist from
    (select uid,finish_pos,sum(hits) hits from bins group by uid,finish_pos) h group by uid
  )
  select jsonb_object_agg(uid::text,jsonb_build_object('hist',dist,'podium',podium,'last',bottom,
    'avgRank',round(ranks/n,2),'avgPts',round(points/n,2)+floors,
    'extra',extra,'firsts',firsts,'rivals',rivals))
  into metrics from margins join histogram using(uid);

  -- Matching the target guess gives its best tiebreak. At equal points only
  -- guesses on one side can be closer. 0 or 300 maximizes that number.
  with players as materialized (
    select * from unnest(keys,masks,bases,guesses) x(uid,mask,base,guess)
  ), legal as materialized (
    select play from heembrock_private.odds_brackets(known)
  ), options as materialized (
    select p.*,v.fav,v.opp from players p cross join lateral
      heembrock_private.fixed_extremes(p.mask,(select bit_or(mask) from players)) v
  ), duels as materialized (
    select p.uid,p.fav,q.mask,q.base+bit_count(substring(q.mask,1,72)&p.fav)-
      p.base-bit_count(substring(p.mask,1,72)&p.fav) as good,
      q.base+bit_count(substring(q.mask,1,72)&p.opp)-
      p.base-bit_count(substring(p.mask,1,72)&p.opp) as bad,
      coalesce(abs(q.guess-s.total)<abs(p.guess-s.total),false) as closer,
      s.total is null and (s.winners->>'48' is distinct from 'VOID') and q.guess<p.guess as lower_guess,
      s.total is null and (s.winners->>'48' is distinct from 'VOID') and q.guess>p.guess as higher_guess
    from options p cross join players q
  ), outcomes as (
    select p.uid,p.fav,l.play,r.best,r.worst from options p cross join legal l
    cross join lateral (
      select 1+count(*) filter(where good+diff>0 or (good+diff=0 and closer)) as best,
        1+count(*) filter(where bad+diff>0 or (bad+diff=0 and closer))+
        greatest(count(*) filter(where bad+diff=0 and lower_guess),
                 count(*) filter(where bad+diff=0 and higher_guess)) as worst
      from duels d cross join lateral (
        select bit_count(substring(d.mask,73,48)&l.play)-bit_count(substring(p.mask,73,48)&l.play) as diff
      ) z where d.uid=p.uid and d.fav=p.fav
    ) r
  ), limits as (
    select uid,min(best) as best,max(worst) as worst,min((fav||play)::text) filter(where best=1) as route
      from outcomes group by uid
  )
  select jsonb_object_agg(uid::text,jsonb_build_object('best',best,'worst',worst,'route',route)) into bounds from limits;
  if sig is distinct from (select heembrock_private.odds_key(p) from heembrock_private.pool p where p.id) then return; end if;
  insert into heembrock_private.insights(signature,data)
    values(sig,jsonb_build_object('stats',metrics,'limits',bounds,'n',n))
    on conflict(id) do update set signature=excluded.signature,data=excluded.data;
end
$fn$;
revoke all on function heembrock_private.insights_tick() from public,anon,authenticated;
do $job$
begin
 if to_regprocedure('cron.schedule(text,text,text)') is not null then
  perform cron.schedule('cup-insights-2026','* * * * *','select heembrock_private.insights_tick()');
 end if;
end
$job$;
create or replace function public.heembrock_day(payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare
 s heembrock_private.pool%rowtype;
 c heembrock_private.cards%rowtype;
 f heembrock_private.day_history%rowtype;
 h bytea; locked boolean; data jsonb; previous jsonb; guide jsonb; lab jsonb; honours jsonb;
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
 select t.data into lab from heembrock_private.insights t where t.signature=f.signature;
 select jsonb_build_object('commissioner',h0.commissioner,'titles',(
    select count(*) from heembrock_private.archive ar cross join lateral jsonb_array_elements(ar.scores->'rows') e
     where ar.scores->>'final'='true' and e->>2=h0.archive_ref and e->>1=ar.scores->'rows'->0->>1
 )) into honours from heembrock_private.honours h0 where h0.id=c.id;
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
   select a.uid,jsonb_agg(jsonb_build_array(t.recorded,t.trials,t.counts->a.uid,t.ranks->a.uid) order by t.recorded) series
   from active a cross join (select recorded,trials,counts,ranks from heembrock_private.day_history order by recorded desc limit 100) t
   where a.visible and t.counts ? a.uid group by a.uid
 )
 select jsonb_build_object('field',count(*),'winners',s.winners,'total',s.total,'details',s.score_details,
  'edition',4,'honours',honours,
  'lab',case when lab is not null then
    ((lab->'stats'->(c.id::text))-'rivals')||coalesce(lab->'limits'->(c.id::text),'{}')||
    jsonb_build_object('nemesis',(
      select jsonb_build_array(case when v.visible then v.num end, (q.hits)::int)
      from jsonb_each_text(nullif(lab->'stats'->(c.id::text)->'rivals','null'::jsonb)) q(uid,hits)
      join active v on v.uid=q.uid order by q.hits::int desc,v.num limit 1
    )) end,
  'locked',locked,'early',c.share_early,'mode',c.league_mode,'guide',guide,'n',f.trials,'at',f.recorded,
  'rows',jsonb_agg(jsonb_build_object('num',a.num,'mine',a.mine,'name',a.nickname,'picks',a.picks,
    'tie',a.tie,'place',f.ranks->a.uid,'previous',previous->a.uid,'wins',f.counts->a.uid,
    'best',lab->'limits'->a.uid->'best','trend',t.series) order by a.num) filter(where a.visible))
 into data from active a left join trend t using(uid);
 return data;
end
$fn$;
revoke all on function public.heembrock_day(jsonb) from public,anon,authenticated;
grant execute on function public.heembrock_day(jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
select 'Game Day, Herald and analytics installed. Allow up to two minutes for the first forecast.' as status;
