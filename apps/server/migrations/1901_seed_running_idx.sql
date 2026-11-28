-- migrate: no transaction
--
-- The seed tick (src/leads/seed/tick.ts) resets stale claims once a minute:
--   update seed_domains ... where status = 'running' and claimed_at < $1
-- No index covered status = 'running', so every tick read the whole table
-- (about 950,000 rows). Only a handful of rows are running at a time, so a
-- partial index on claimed_at is tiny. Built concurrently so the live table
-- is not locked; `if not exists` makes a rerun after a failed build safe
-- once the invalid index is dropped.
create index concurrently if not exists seed_domains_running_idx
  on seed_domains (claimed_at) where status = 'running';
