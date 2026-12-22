# Rekodi

Checks political claims in Kenya against the official record, on WhatsApp and the web. "Rekodi" (Kiswahili for "record") is a working name.

It sits in the FloodFact repository but shares nothing with it: separate database schema, secrets, phone number and brand. An emergency flood line must never look like part of a political service.

## What someone gets back

| They send | They get |
| --- | --- |
| A claim editors have already checked | The verdict, a summary, the source and page, and a shareable card |
| A claim nobody has checked, with AI on | What the record shows: supports, contradicts, supports part, or does not settle it. Always with context, sources and an AI label |
| The same, with AI off or unavailable | The exact words from the archive, who said them, and a link to the page, labelled "not checked yet" |
| Anything else | "Not checked yet", and it joins the checkers' queue |
| A picture | Compared with published checks, then its words are read and checked |
| A voice note or video | Written out and confirmed by the sender before checking |
| Something we cannot read | A person takes over in the desk inbox |

## Rules held by the database

These are triggers in `db/migrations/0001_init.sql`, so an application bug cannot break them:

- A quote must appear word for word on the archived page it cites.
- A citation opens our copy of the official page as printed, with the quoted words marked on it (`lib/page-view.ts`). If a file cannot be drawn, the page shows its text.
- Publishing needs a verified primary source and two editors who are not the author. High-impact checks also need a senior editor.
- Any edit to a check or its evidence cancels earlier approvals.
- Published versions, archived pages and the audit log cannot be changed or deleted. A correction is a new version with an explanation.

## How AI answers

`lib/reading.ts` researches a claim in the archive and on a fixed list of official and independent sites, then drafts a finding. `settle()` in `lib/core/reading.ts` checks the draft without any AI: each quote must be in its source word for word, each figure must be in the claim or a source, and a finding needs an official quote. A second reading that sees only the evidence then looks for mistakes. A draft that fails is rewritten once, then dropped, and people get plain archive quotes instead.

Answers are stored in `rekodi.readings`, apart from checks. They cannot become a published verdict.

With `ANTHROPIC_API_KEY`, calls go to Anthropic. On Vercel without a key, they go through the account's AI Gateway, which needs a payment card on file even for its free monthly credit. `AI_HOURLY_LIMIT` caps answers per hour. To try one without saving anything: `GET /api/cron/read?q=...` with `Authorization: Bearer $CRON_SECRET`.

## Run it

Needs Node 22, Postgres 15 or newer, and ffmpeg for video.

```sh
npm install
createdb rekodi_dev
npm run migrate
npm run ingest -- 12            # the newest 12 Hansard sittings
npm run staff:add -- you@example.org "Your Name" senior
npm run dev                     # http://localhost:3100
```

Every key is optional locally. `/try` runs the same engine as WhatsApp.

## Test it

```sh
createdb rekodi_test && createdb rekodi_e2e_test
npm run typecheck && npm run lint && npm test
npm run build && npm run e2e
```

Tests erase their database, and refuse any whose name does not end in `_test`.

## Put it live

1. Create a new Supabase project (not FloodFact's). Set the variables in `.env.example`. Run `npm run migrate`.
2. Run two processes from the Docker image: `npm start` (web) and `npm run worker` (replies, clean-up, new Hansard every six hours).
   On a serverless host with no worker, call `/api/cron/tick` every minute and `/api/cron/ingest` daily, with `Authorization: Bearer $CRON_SECRET`. Such hosts often lack ffmpeg and cap uploads, so videos will go to a person.
   On Vercel, set the project's root directory to `rekodi` and use Supabase's "Transaction pooler" address. Each production deploy updates the tables. The first one also loads 12 Hansard sittings and creates a senior editor from `FIRST_STAFF_EMAIL` and `FIRST_STAFF_PASSWORD`, which you can delete afterwards. `vercel.json` runs both jobs once a day, the most a free plan allows. Before connecting WhatsApp, call `/api/cron/tick` every minute from elsewhere, such as Supabase's `pg_cron`. Uploads over 4.5 MB are refused.
3. In Meta's app settings, set the webhook to `https://YOUR-DOMAIN/api/webhooks/whatsapp` with your verify token, and subscribe to `messages`.
4. Add at least three staff: one to write, two to approve.
5. Point an uptime monitor at `/api/health`. It returns 503 when the database is down or replies are stuck.

The host must set `X-Real-IP` or `X-Forwarded-For` itself and discard values sent by visitors, or the website's rate limits can be avoided.

## Before the public uses it

- Register with the Office of the Data Protection Commissioner. Questions about politics are sensitive personal data.
- Take legal advice on defamation and on the publication rules that apply during election periods.
- Have a fluent speaker review the Kiswahili in `lib/core/replies.ts`.
- Test transcription on real Kenyan voice notes before switching it on.
- Check Meta's current policy on political use of the WhatsApp Business Platform.

## Known limits

- The archive holds what has been imported. Hansard is automatic; other official PDFs are added one at a time in the desk. Scanned PDFs without text are refused.
- Kenya Law is link-only until a licence is agreed.
- WhatsApp allows free replies for 24 hours after someone's last message. Later results wait until they write again.
- Look-alike matching finds resized and recompressed pictures, not heavily cropped ones.
- It does not detect AI-made media. That needs a person.
