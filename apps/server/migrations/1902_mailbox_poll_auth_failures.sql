-- A refused IMAP login pauses a mailbox only when it keeps being refused
-- (src/sending/poller.ts). Zoho and Gmail now and then refuse a good password
-- once; one refusal paused a working mailbox for nine days.
alter table mailboxes
  add column poll_auth_failures int not null default 0,
  add column poll_auth_failed_since timestamptz;
