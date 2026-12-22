-- Rekodi. Everything lives in its own schema, which Supabase's public API does
-- not expose. RLS is also on with no policies, so even if someone exposes the
-- schema later, the anon key reads nothing.
create schema if not exists rekodi;
create extension if not exists pg_trgm;

-- Hansard prints "Ksh36,600", which would index as one word and hide the figure.
create function rekodi.fts(t text) returns tsvector
  language sql immutable parallel safe
  as $$ select to_tsvector('english'::regconfig, regexp_replace(t, '\m(k?shs?)\.?(\d)', '\1 \2', 'gi')) $$;

-- ── The record ──────────────────────────────────────────────────────────
create table rekodi.sources (
  id text primary key,
  name text not null,
  publisher text not null,
  url text not null,
  hosts text[] not null,                  -- the only hosts documents may be fetched from
  is_primary boolean not null,
  proves text not null,                   -- what this source can and cannot establish
  ingest text not null check (ingest in ('auto', 'manual', 'link_only')),
  licence_note text
);

create table rekodi.documents (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references rekodi.sources (id),
  url text not null unique,
  title text not null,
  doc_date date,
  sha256 text not null,
  page_count int not null check (page_count > 0),
  fetched_at timestamptz not null default now()
);
create index on rekodi.documents (source_id, doc_date desc);

create table rekodi.document_files (
  document_id uuid primary key references rekodi.documents (id) on delete cascade,
  bytes bytea not null
);

create table rekodi.document_pages (
  document_id uuid not null references rekodi.documents (id) on delete cascade,
  page int not null,
  text text not null,
  primary key (document_id, page)
);

create table rekodi.passages (
  id bigint generated always as identity primary key,
  document_id uuid not null,
  page int not null,
  ord int not null,
  speaker text,
  constituency text,
  party text,
  text text not null,
  tsv tsvector generated always as
    (rekodi.fts(coalesce(speaker, '') || ' ' || text)) stored,
  foreign key (document_id, page) references rekodi.document_pages (document_id, page) on delete cascade,
  unique (document_id, ord)
);
create index on rekodi.passages using gin (tsv);

-- ── People writing in ───────────────────────────────────────────────────
create table rekodi.contacts (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('whatsapp', 'web')),
  ref text not null,                      -- HMAC of the number or browser id
  address_enc text,                       -- AES-GCM; only needed to reply
  lang text not null default 'en' check (lang in ('en', 'sw')),
  greeted_at timestamptz,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (channel, ref)
);

create table rekodi.claims (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  status text not null default 'new' check (status in ('new', 'checking', 'checked', 'declined')),
  subject_party text,                     -- set by a checker, for the neutrality report
  submissions int not null default 1,
  viral boolean not null default false,   -- WhatsApp said it was forwarded many times
  decline_reason text,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index on rekodi.claims using gin (text gin_trgm_ops);
create index on rekodi.claims (status, last_seen_at desc);

create table rekodi.media (
  id uuid primary key default gen_random_uuid(),
  sha256 text not null unique,
  kind text not null check (kind in ('image', 'audio', 'video', 'document')),
  mime text not null,
  bytes bytea,                            -- purged after the retention period; hashes stay
  hashes bit(256)[] not null default '{}', -- perceptual hashes: one per image, several per video
  text text,                              -- words read from the picture or heard in the audio
  created_at timestamptz not null default now()
);

create table rekodi.messages (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references rekodi.contacts (id) on delete cascade,
  provider_id text unique,                -- WhatsApp redelivers; this makes it harmless
  direction text not null check (direction in ('in', 'out')),
  kind text not null,
  body text,
  provider_media_id text,
  media_id uuid references rekodi.media (id) on delete set null,
  forwarded boolean not null default false,
  viral boolean not null default false,
  reply jsonb,                            -- what we sent, with its buttons
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index on rekodi.messages (contact_id, created_at desc);
create index on rekodi.messages (created_at);

create table rekodi.claim_askers (
  claim_id uuid not null references rekodi.claims (id) on delete cascade,
  contact_id uuid not null references rekodi.contacts (id) on delete cascade,
  media_id uuid references rekodi.media (id) on delete set null,
  notify boolean not null default false,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (claim_id, contact_id)
);

create table rekodi.human_requests (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references rekodi.contacts (id) on delete cascade,
  message_id uuid references rekodi.messages (id) on delete set null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'closed')),
  reply text,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create index on rekodi.human_requests (status, created_at);

-- ── Newsroom ────────────────────────────────────────────────────────────
create table rekodi.staff (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  role text not null check (role in ('checker', 'editor', 'senior')),
  password_hash text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table rekodi.staff_sessions (
  token_hash text primary key,
  staff_id uuid not null references rekodi.staff (id) on delete cascade,
  expires_at timestamptz not null
);

-- The working copy. The public never sees this table.
create table rekodi.checks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  claim_id uuid references rekodi.claims (id) on delete set null,
  claim_text text not null,
  aliases text[] not null default '{}',
  required_terms text[] not null default '{}',
  verdict text check (verdict in ('true', 'misleading', 'false', 'altered', 'out_of_context', 'unproven')),
  summary_en text not null default '',
  summary_sw text not null default '',
  body text not null default '',
  subject_party text,
  high_impact boolean not null default false,
  media_ids uuid[] not null default '{}',
  revision int not null default 1,
  author_id uuid not null references rekodi.staff (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table rekodi.check_evidence (
  id uuid primary key default gen_random_uuid(),
  check_id uuid not null references rekodi.checks (id) on delete cascade,
  document_id uuid references rekodi.documents (id),
  page int,
  quote text not null check (length(btrim(quote)) >= 12),
  speaker text,
  url text not null check (url ~ '^https://'),
  title text not null,
  is_primary boolean not null default false, -- set by trigger, never by the app
  created_at timestamptz not null default now()
);
create index on rekodi.check_evidence (check_id);

create table rekodi.reviews (
  check_id uuid not null references rekodi.checks (id) on delete cascade,
  revision int not null,
  reviewer_id uuid not null references rekodi.staff (id),
  approved boolean not null,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (check_id, revision, reviewer_id)
);

-- Set when a published check answers the claim.
alter table rekodi.claims add column check_id uuid references rekodi.checks (id) on delete set null;

-- What the public sees: immutable snapshots. A correction is a new row.
create table rekodi.publications (
  id bigint generated always as identity primary key,
  check_id uuid not null references rekodi.checks (id),
  revision int not null,
  slug text not null,
  claim_text text not null,
  aliases text[] not null,
  required_terms text[] not null,
  verdict text not null,
  summary_en text not null,
  summary_sw text not null,
  body text not null,
  subject_party text,
  high_impact boolean not null,
  media_ids uuid[] not null,
  evidence jsonb not null,
  correction_note text,
  published_by uuid not null references rekodi.staff (id),
  published_at timestamptz not null default now(),
  unique (check_id, revision)
);

create view rekodi.live_checks with (security_invoker = true) as
  select distinct on (check_id) *,
    min(published_at) over (partition by check_id) as first_published_at
  from rekodi.publications order by check_id, revision desc;

create table rekodi.check_recipients (
  check_id uuid not null references rekodi.checks (id) on delete cascade,
  contact_id uuid not null references rekodi.contacts (id) on delete cascade,
  revision int not null,
  primary key (check_id, contact_id)
);

-- ── Machinery ───────────────────────────────────────────────────────────
create table rekodi.jobs (
  id bigint generated always as identity primary key,
  kind text not null,
  payload jsonb not null default '{}',
  attempts int not null default 0,
  run_at timestamptz not null default now(),
  locked_at timestamptz,
  done_at timestamptz,
  error text,
  created_at timestamptz not null default now()
);
create index on rekodi.jobs (run_at) where done_at is null;

create table rekodi.rate_hits (key text not null, at timestamptz not null default now());
create index on rekodi.rate_hits (key, at);

create table rekodi.audit (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  entity text not null,
  data jsonb not null default '{}',
  at timestamptz not null default now()
);

-- ── Rules the application cannot bypass ─────────────────────────────────
create function rekodi.squash(t text) returns text
  language sql immutable parallel safe
  as $$ select btrim(regexp_replace(t, '\s+', ' ', 'g')) $$;

create function rekodi.refuse_change() returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = 'RK001';
end $$;

create trigger audit_append_only before update or delete on rekodi.audit
  for each row execute function rekodi.refuse_change();
create trigger publications_append_only before update or delete on rekodi.publications
  for each row execute function rekodi.refuse_change();
create trigger pages_append_only before update on rekodi.document_pages
  for each row execute function rekodi.refuse_change();
create trigger documents_append_only before update on rekodi.documents
  for each row execute function rekodi.refuse_change();

-- A quote must appear word for word on the archived page it cites. Only runs
-- of white space are ignored, because PDF line breaks are not part of a quote.
create function rekodi.verify_evidence() returns trigger language plpgsql as $$
declare
  page_text text;
  doc record;
begin
  if new.document_id is null then
    new.is_primary := false;   -- a bare link was never archived or verified
    new.page := null;
    return new;
  end if;
  select d.url, d.title, s.is_primary into doc
    from rekodi.documents d join rekodi.sources s on s.id = d.source_id where d.id = new.document_id;
  select text into page_text from rekodi.document_pages where document_id = new.document_id and page = new.page;
  if page_text is null or position(rekodi.squash(new.quote) in rekodi.squash(page_text)) = 0 then
    raise exception 'Quote is not on that page' using errcode = 'RK002';
  end if;
  new.quote := rekodi.squash(new.quote);
  new.url := doc.url;
  new.title := doc.title;
  new.is_primary := doc.is_primary;
  return new;
end $$;
create trigger evidence_verified before insert or update on rekodi.check_evidence
  for each row execute function rekodi.verify_evidence();

-- Any change to a check or its evidence starts a new revision, which voids
-- approvals given to the old one.
create function rekodi.bump_revision() returns trigger language plpgsql as $$
begin
  if row(new.claim_text, new.aliases, new.required_terms, new.verdict, new.summary_en, new.summary_sw,
         new.body, new.subject_party, new.high_impact, new.media_ids, new.slug)
     is distinct from
     row(old.claim_text, old.aliases, old.required_terms, old.verdict, old.summary_en, old.summary_sw,
         old.body, old.subject_party, old.high_impact, old.media_ids, old.slug)
  then
    new.revision := old.revision + 1;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger checks_revision before update on rekodi.checks
  for each row execute function rekodi.bump_revision();

create function rekodi.evidence_bumps_revision() returns trigger language plpgsql as $$
begin
  update rekodi.checks set revision = revision + 1 where id = coalesce(new.check_id, old.check_id);
  return null;
end $$;
create trigger evidence_revision after insert or update or delete on rekodi.check_evidence
  for each row execute function rekodi.evidence_bumps_revision();

create function rekodi.review_rules() returns trigger language plpgsql as $$
declare c record; r record;
begin
  select author_id, revision into c from rekodi.checks where id = new.check_id for update;
  select role, active into r from rekodi.staff where id = new.reviewer_id;
  if new.reviewer_id = c.author_id then
    raise exception 'The author cannot review their own check' using errcode = 'RK003';
  end if;
  if not r.active or r.role not in ('editor', 'senior') then
    raise exception 'Only editors can review' using errcode = 'RK003';
  end if;
  if new.revision <> c.revision then
    raise exception 'This check changed since you opened it' using errcode = 'RK004';
  end if;
  return new;
end $$;
create trigger reviews_checked before insert or update on rekodi.reviews
  for each row execute function rekodi.review_rules();

-- Everything still missing before a check may be published. Empty means ready.
create function rekodi.publish_blockers(p_check uuid) returns text[] language plpgsql stable as $$
declare
  c rekodi.checks;
  out text[] := '{}';
  approvals int;
  seniors int;
begin
  select * into c from rekodi.checks where id = p_check;
  if c.id is null then return array['not_found']; end if;
  if c.verdict is null then out := out || 'verdict'::text; end if;
  if length(btrim(c.summary_en)) < 20 then out := out || 'summary_en'::text; end if;
  if length(btrim(c.summary_sw)) < 20 then out := out || 'summary_sw'::text; end if;
  if cardinality(c.required_terms) = 0 then out := out || 'required_terms'::text; end if;
  if not exists (select 1 from rekodi.check_evidence where check_id = c.id and is_primary) then
    out := out || 'primary_evidence'::text;
  end if;
  if exists (select 1 from rekodi.reviews where check_id = c.id and revision = c.revision and not approved) then
    out := out || 'changes_requested'::text;
  end if;
  select count(*), count(*) filter (where s.role = 'senior') into approvals, seniors
    from rekodi.reviews r join rekodi.staff s on s.id = r.reviewer_id
    where r.check_id = c.id and r.revision = c.revision and r.approved
      and s.active and s.role in ('editor', 'senior') and s.id <> c.author_id;
  if approvals < 2 then out := out || 'two_approvals'::text; end if;
  if c.high_impact and seniors < 1 then out := out || 'senior_approval'::text; end if;
  return out;
end $$;

create function rekodi.publication_rules() returns trigger language plpgsql as $$
declare
  c rekodi.checks;
  blockers text[];
begin
  select * into c from rekodi.checks where id = new.check_id for update;
  blockers := rekodi.publish_blockers(new.check_id);
  if cardinality(blockers) > 0 then
    raise exception 'Not ready to publish: %', array_to_string(blockers, ', ') using errcode = 'RK005';
  end if;
  if not exists (select 1 from rekodi.staff where id = new.published_by and active and role in ('editor', 'senior')) then
    raise exception 'Only editors can publish' using errcode = 'RK003';
  end if;
  if exists (select 1 from rekodi.publications where check_id = c.id)
     and length(btrim(coalesce(new.correction_note, ''))) < 10 then
    raise exception 'Not ready to publish: correction_note' using errcode = 'RK005';
  end if;
  -- Copy from the reviewed row, whatever the caller supplied.
  new.revision := c.revision;       new.slug := c.slug;
  new.claim_text := c.claim_text;   new.aliases := c.aliases;
  new.required_terms := c.required_terms;
  new.verdict := c.verdict;         new.summary_en := c.summary_en;
  new.summary_sw := c.summary_sw;   new.body := c.body;
  new.subject_party := c.subject_party;
  new.high_impact := c.high_impact; new.media_ids := c.media_ids;
  select coalesce(jsonb_agg(jsonb_build_object(
      'documentId', e.document_id, 'page', e.page, 'quote', e.quote, 'speaker', e.speaker,
      'url', e.url, 'title', e.title, 'isPrimary', e.is_primary, 'sha256', d.sha256
    ) order by e.is_primary desc, e.created_at), '[]')
    into new.evidence
    from rekodi.check_evidence e left join rekodi.documents d on d.id = e.document_id
    where e.check_id = c.id;
  return new;
end $$;
create trigger publications_checked before insert on rekodi.publications
  for each row execute function rekodi.publication_rules();

create function rekodi.publish_check(p_check uuid, p_staff uuid, p_note text default null)
returns bigint language sql as $$
  insert into rekodi.publications
    (check_id, revision, slug, claim_text, aliases, required_terms, verdict, summary_en, summary_sw,
     body, high_impact, media_ids, evidence, correction_note, published_by)
  values (p_check, 0, '', '', '{}', '{}', '', '', '', '', false, '{}', '[]', p_note, p_staff)
  returning id
$$;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'rekodi' loop
    execute format('alter table rekodi.%I enable row level security', t);
  end loop;
end $$;
revoke all on schema rekodi from public;

insert into rekodi.sources (id, name, publisher, url, hosts, is_primary, proves, ingest, licence_note) values
('hansard', 'Hansard', 'Parliament of Kenya', 'https://parliament.go.ke', '{parliament.go.ke,www.parliament.go.ke}', true,
 'What was said or moved in Parliament. It does not prove that what was said is true.', 'auto',
 'The electronic version is for information only. Certified copies come from the Hansard Editor.'),
('cob', 'Budget reports', 'Controller of Budget', 'https://cob.go.ke', '{cob.go.ke,www.cob.go.ke}', true,
 'What national and county governments reported spending.', 'manual', null),
('oag', 'Audit reports', 'Auditor-General', 'https://www.oagkenya.go.ke', '{oagkenya.go.ke,www.oagkenya.go.ke}', true,
 'What auditors found, including spending without supporting documents.', 'manual', null),
('cbk', 'Economic data', 'Central Bank of Kenya', 'https://www.centralbank.go.ke', '{centralbank.go.ke,www.centralbank.go.ke}', true,
 'Official figures for debt, inflation and exchange rates.', 'manual', null),
('iebc', 'Election records', 'IEBC', 'https://www.iebc.or.ke', '{iebc.or.ke,www.iebc.or.ke,forms.iebc.or.ke}', true,
 'Official registers, notices and result forms.', 'manual', null),
('tenders', 'Public tenders', 'Public Procurement Information Portal', 'https://tenders.go.ke', '{tenders.go.ke}', true,
 'Which contracts were advertised and awarded.', 'manual', null),
('kenyalaw', 'Gazette, Acts and judgments', 'Kenya Law', 'https://kenyalaw.org', '{kenyalaw.org,new.kenyalaw.org}', true,
 'Appointments, laws and court rulings.', 'link_only',
 'Kenya Law prohibits bulk extraction without a licence. Link only until one is granted.');
