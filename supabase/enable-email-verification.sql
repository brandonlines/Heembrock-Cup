-- Optional. Run in the SQL Editor after testing external delivery if you have
-- already distributed the shared code. Existing cards and codes are untouched.
-- For a delivery outage, change the single true value below to false and rerun.
with desired(required) as (values (true)),
changed as (
  update heembrock_private.pool p
  set verify_email=d.required, version=p.version+1
  from desired d
  where p.id and p.code_hash is not null and p.verify_email is distinct from d.required
  returning p.verify_email
), logged as (
  insert into heembrock_private.audit(action,details)
  select 'Email verification',jsonb_build_object('required',verify_email) from changed
  returning 1
)
select case
  when (select count(*) from logged)=1 then 'Updated. The shared code is unchanged.'
  when exists(select 1 from heembrock_private.pool where code_hash is not null)
    then 'Already configured. The shared code is unchanged.'
  else 'No active code. Create one under Commissioner and select the verification setting.'
end as result;
