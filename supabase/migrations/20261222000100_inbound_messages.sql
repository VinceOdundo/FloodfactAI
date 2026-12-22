-- Webhook de-duplication. Meta and Africa's Talking both redeliver on a slow
-- or failed response; without this one message could create several reports,
-- which would also count as false corroboration.
create table if not exists public.inbound_messages (
  channel text not null check (channel in ('whatsapp', 'sms')),
  provider_message_id text not null,
  received_at timestamptz not null default now(),
  primary key (channel, provider_message_id)
);

create index if not exists inbound_messages_received_idx on public.inbound_messages (received_at);

-- Service role only: RLS on, no policies.
alter table public.inbound_messages enable row level security;
