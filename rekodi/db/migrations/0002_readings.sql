-- What the AI made of a claim, kept apart from checks: nothing here can become a
-- published verdict. Deleted with the claim.
create table rekodi.readings (
  id uuid primary key default gen_random_uuid(),
  claim_id uuid not null references rekodi.claims (id) on delete cascade,
  finding text not null check (finding in ('supported', 'contradicted', 'partly', 'unsettled')),
  reading jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);
create index on rekodi.readings (claim_id, created_at desc);
alter table rekodi.readings enable row level security;
