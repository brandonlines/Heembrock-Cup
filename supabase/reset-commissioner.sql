-- Optional recovery only. Run as project owner. This invalidates the prior commissioner key.
with fresh as materialized (
  select heembrock_private.new_key() || heembrock_private.new_key() as secret
), changed as (
  update heembrock_private.pool set admin_hash=heembrock_private.hash_key(fresh.secret)
    from fresh returning fresh.secret
), logged as (
  insert into heembrock_private.audit(action,details) select 'Commissioner key replaced','{}'::jsonb from changed
)
select secret as private_commissioner_key from changed;
