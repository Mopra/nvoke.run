-- The people a launch post names, such as the founders in "Hey HN, we're
-- Ana and Ben from Acme" (feed/founders.ts). A json array of
-- { firstName, lastName?, title? }. Null when the collector found none or
-- ran before this column existed; drops then parse the stored text.
alter table feed_items add column people jsonb;
