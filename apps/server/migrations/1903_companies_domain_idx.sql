-- migrate: no transaction
--
-- The email finder reads a domain's known address format by joining emails to
-- companies on `companies.domain` (src/tools/finder.ts `knownPattern`). The
-- only index with the domain leads with `search_id`, so that lookup scanned
-- every company. Built concurrently so the live table is not locked; an index
-- a failed concurrent build left invalid is dropped and built again.

set lock_timeout = '5s';

drop index concurrently if exists companies_domain_idx;
create index concurrently companies_domain_idx on companies (domain);
