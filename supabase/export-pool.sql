-- Optional, read-only snapshot before updating an existing Heembrock Cup.
-- Run in your own Supabase SQL Editor. Select No limit, then export the
-- complete result as CSV. Keep it private. Do not post it to GitHub or chat.
-- Includes personal data, private picks, drafts if present, and credential
-- hashes. Excludes Auth, Vault, email queues, cron, code and derived forecasts.
-- This is a record of the core pool data, not a full project restore file.
with cup as (
  select 'pool' as source_table,to_jsonb(p) as row_data from heembrock_private.pool p
  union all select 'games',to_jsonb(g) from heembrock_private.games g
  union all select 'cards',to_jsonb(c) from heembrock_private.cards c
  union all select 'entries',to_jsonb(e) from heembrock_private.entries e
  union all select 'archive',to_jsonb(a) from heembrock_private.archive a
  union all select 'audit',to_jsonb(l) from heembrock_private.audit l
)
select current_timestamp as exported_at, count(*) over() as expected_rows,
  source_table, row_data
from cup order by source_table, row_data->>'id', row_data->>'seq', row_data->>'year';
