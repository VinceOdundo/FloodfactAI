# Kenyan political fact-checking on WhatsApp: research and plan

Researched 22 December 2026. The general election is on **Tuesday 10 August 2027**, 231 days later.
Nothing in this plan is built yet. Each claim below links to its source, and section 9 lists what is
still unconfirmed.

## 1. The product in one paragraph

Forward anything political to a WhatsApp number: a text, a screenshot, a voice note or a video. Within
seconds you get either a **published fact-check** that matches it, or **what the official record says**:
an exact quote with the document, page number and link. If neither exists, it says so and sends the claim
to a human checker. It never gives a true/false verdict that a person has not approved.

The gap is speed and evidence. PesaCheck, Africa Check, newsroom desks and CRECO's Hakikisha already do
fact-checking in Kenya, but the response is described as
[reactive and slow](https://hapakenya.com/2026/12/08/how-kenya-can-fight-disinformation-in-the-2027-elections-without-sacrificing-free-speech/).
What we add is an instant, searchable, page-cited record of what officials said, signed and spent.

## 2. Findings that shape everything

| Finding | What it forces |
|---|---|
| Meta [bans political parties, politicians, candidates and campaigns](https://whatsappbusiness.com/policy/) from the WhatsApp Business Platform, along with anyone offering campaign or political-strategy services. | We can never take a campaign as a client, funder or partner. One such link could cost us the number. |
| Meta also [bars AI providers](https://www.facebook.com/legal/Meta-Terms-for-WhatsApp-Business-Platform) (s. 4.7) where AI is the main function. The [countries where general AI assistants are allowed](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing/ai-providers) do not include Kenya. COMESA [opened an investigation](https://www.capitalfm.co.ke/business/2026/02/comesa-probes-meta-over-whatsapp-ai-restrictions/) in February 2026. | No "ask me anything" bot. It must be a fact-checking service with a fixed menu, where AI is incidental. Meta decides what counts, so **this is the biggest platform risk**. |
| Organisations that mainly publish news must be registered as a Facebook News Page, and automated replies need a [clear route to a human](https://whatsappbusiness.com/policy/). | Register the page before launch. Every reply offers "talk to a person". |
| Fact-checker accreditation (IFCN) needs [weekly publishing for 6 months, or 12 if the country already has five signatories](https://ifcncodeofprinciples.poynter.org/application-guidelines.pdf). Processing then takes [6 to 18 months](https://ifcncodeofprinciples.poynter.org/application-process). | **We cannot be accredited before the election.** Launch with an accredited partner, or say plainly that we are not accredited. Follow the code from day one. |
| Kenya Law [prohibits scraping, bulk extraction and AI training](https://kenyalaw.org/) without a licence. | Ask for a licence now. Until then, link to individual documents and do not ingest them. |
| On social-media audio, the deepfake detectors in one benchmark had [40–50% error rates](https://arxiv.org/html/2603.05852v1), close to guessing. | Never tell a user "this is AI-generated" on a detector's word. |
| The best speech recogniser tested gets [34% of words wrong](https://arxiv.org/pdf/2608.26434) on real mixed Swahili-English speech. | Read the transcript back to the user to confirm before checking it. |
| AI models [lack robust fact-verification ability](https://arxiv.org/abs/2604.00706) in African languages. In another study GPT-4o [declined to classify 43% of claims](https://arxiv.org/html/2506.03655v2). | AI finds and transcribes. Rules and people decide. |
| In India's 2019 election, a WhatsApp tipline received [67% of the images shared over 100 times](https://misinforeview.hks.harvard.edu/article/research-note-tiplines-to-uncover-misinformation-on-encrypted-platforms-a-case-study-of-the-2019-indian-general-election-on-whatsapp/) in monitored public groups, and usually got the most viral ones first. | The model works. Image matching matters most and should be built first. |

## 3. What fakes look like here

Reported Kenyan examples include
[counterfeit Standard and Star front pages, a March 2024 clip recirculated in July 2026 as a new defection (488,000+ views), cloned voices, polls with no method or sponsor, and fake voter figures credited to the IEBC](https://hapakenya.com/2026/12/08/how-kenya-can-fight-disinformation-in-the-2027-elections-without-sacrificing-free-speech/).
PesaCheck has debunked a [poll falsely credited to Ipsos](https://pesacheck.org/fake-this-poll-purportedly-on-preferred-governorship-candidates-is-not-from-ipsos-kenya/).

Most of these are **old or doctored material with a false label**, not sophisticated AI. Finding the
original beats detecting the fake.

## 4. How each format gets checked

| Input | Steps | What we may say |
|---|---|---|
| **Text** | Split into single claims → match published checks → search the record | "Hansard, 24 Feb 2026, p. 5: '…'" |
| **Image** | Fingerprint match → read the text in it → reverse image search → compare with the publisher's real front page, poll or letter | "This photo first appeared in 2017" / "The Star did not publish this page" |
| **Voice note** | Transcribe → user confirms → treat as text. Speaker identity goes to a human | "We cannot confirm whose voice this is" |
| **Video** | Extract key frames and audio → match both → find the longest original → compare the cut | "This is a March 2024 clip; full version here" |
| **Suspected deepfake** | Look for the original, ask the person's office, send to specialists such as WITNESS's [rapid response force](https://www.witness.org/ai-detection-global-benchmark-witness-2/) | "No original found" or a named expert's finding |

WhatsApp strips most file metadata, so a missing origin tag proves nothing.

## 5. Primary sources

"Tested" means fetched from this environment on 22 December 2026.

| Source | Settles | Status |
|---|---|---|
| Parliament Hansard | Who said or moved what | **Tested.** Newest listed sitting is 3 Dec 2026. A 53-page PDF parsed cleanly, with speaker, constituency, party and page |
| IEBC results forms (forms.iebc.or.ke) | Polling-station results | **Tested**, site up. IEBC says it will [publish forms again in 2027](https://nation.africa/kenya/news/stop-livestreaming-election-results-iebc-sets-the-record-straight-5542334), but the law is contested |
| Controller of Budget | What was actually spent | **Tested**, reachable |
| Central Bank | Debt, inflation, exchange rate | **Tested**, reachable |
| tenders.go.ke | Contracts | **Tested**, reachable |
| Auditor-General | Misuse, unsupported spending | Returned 503 to us. Reports [are public](https://www.oagkenya.go.ke/wp-content/uploads/2026/05/AUDITOR-GENERALS-SUMMARY-REPORT-ON-NATIONAL-GOVERNMENT-–-2024-2025-2.pdf) |
| KNBS | Jobs, prices, population | Could not connect from here |
| Kenya Law: Gazette, Acts, judgments | Appointments, law, rulings | **Licence needed** |
| Mzalendo | Easier Hansard search | Secondary. Seek a partnership |

Every document is stored with its URL, fetch time, a SHA-256 hash and a copy, so evidence survives if a
page is later changed or removed.

**A primary source proves what was said or recorded, not that it is true.** Hansard proves an MP made a
claim; the budget report tests it. Replies must keep those two apart.

## 6. The trust core

This follows FloodFact's existing rule that the AI never decides.

1. **AI proposes:** it extracts the claim and finds candidate passages.
2. **Code verifies:** each quote must match the stored page character for character. If not, it is dropped.
   This blocks invented quotes and citations.
3. **People decide:** a verdict needs at least one primary document and two editors. Claims about violence,
   results or a named person's crime also need a senior editor.
4. **Everything is logged:** who approved what, when, and on which evidence.

| Reply | When | Needs a human first? |
|---|---|---|
| **Checked** | Matches a published check | Already approved |
| **On the record** | Exact quote found | No, but it carries no verdict |
| **Not checked yet** | Nothing found | Queued |
| **Cannot be checked** | Opinion or prediction | No |

Published labels: *True, Misleading, False, Altered, Old or out of context, Unproven*.

**Neutrality has to be measurable.** Publish monthly counts of claims received, checked and rated by party,
who funds us, and every correction. Staff hold no party role. Corrections go to everyone who received the
original answer.

## 7. The WhatsApp experience

- Kiswahili, English and Sheng, with the reply in the language used. Kikuyu, Dholuo, Kalenjin and Somali
  only after testing with speakers.
- The answer comes first in under 60 words, then the source, then a **small card made to forward** back
  to the group it came from.
- Buttons: *See the source · Check another · Talk to a person*. Voice reply on request.
- Opt-in daily digest through a WhatsApp Channel. SMS fallback uses the existing Africa's Talking code.
- **Cost:** 1,000 free service messages a month per number, [charged after that since 1 October 2026](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing),
  at a reported [KSh 0.52 each](https://tech-ish.com/2026/08/29/kenyan-businesses-to-pay-sh0-52-per-whatsapp-reply-from-october/).
  100,000 replies is about KSh 51,500. Eligible non-profits are exempt through 2027, a strong reason to
  register as one.

## 8. Build plan

**Keep it separate from FloodFact:** its own WhatsApp number, Meta business account, database and brand. If
Meta suspends a political number, flood warnings must not go down with it.

Reusable: webhook and signature check, claim extraction, vector matching, audit log, escalation queue, SMS.
Fix these in the current WhatsApp webhook first:

- Images, voice notes and videos are **silently ignored**; the sender gets no reply.
- Meta's retries are not de-duplicated, so one message can be processed twice.
- If the app secret is not set, unsigned requests are accepted.

New data: `sources`, `documents`, `passages`, `claims`, `media_fingerprints`, `checks`, `check_evidence`,
`reviews`, `corrections`.

| Phase | Dates | Done when |
|---|---|---|
| 0. Foundations | to 31 Jan | Entity, partner and lawyer agreed; Meta's position requested in writing; Kenya Law licence requested |
| 1. The record | Jan–Feb | Hansard and budget searchable; **100% of quotes match the source page** on a 200-question test |
| 2. Text and images | Feb–Mar | Closed pilot, 200 users; at least 95% of auto-matched replies are the right check |
| 3. Voice and video | Apr–May | Transcript confirmation live; public launch before [candidate registration, reported as 29 May–11 June](https://businessradar.co.ke/kenya-election-2027/) |
| 4. Campaign | Jun–7 Aug | Median first reply under 30 s; priority claims reviewed within 4 h; load and attack drills passed |
| 5. Results | 8 Aug onwards | Result claims answered **only** from IEBC forms. We never project a winner |

If time runs short, cut video first, then voice. Do not cut human review.

**Minimum team:** managing editor, three checkers covering Kiswahili and Sheng, one engineer, a retained media lawyer.

## 9. Risks and open questions

| Risk | Response |
|---|---|
| Meta suspends the number | Written pre-clearance, backup provider, SMS, web and Telegram ready |
| Defamation suit | Quote documents, seek a response, legal review, insurance |
| Data law | Register with the data regulator and complete an impact assessment. "Belief" is [sensitive data](https://www.odpc.go.ke/wp-content/uploads/2024/02/TheDataProtectionAct__No24of2019.pdf), so **never infer or store a user's politics**. Delete raw messages after 30 days |
| Criminal law | "False publication" offences (ss. 22–23) were [struck down in March 2026](https://cpj.org/2026/03/kenya-court-strikes-down-fake-news-sections-of-cyber-law-upholds-other-problematic-provisions/), but an appeal to the Supreme Court is [reported](https://takwimu.co.ke/library/computer-misuse-and-cybercrimes-act-kenya) |
| Coordinated fake tips | Rate limits. Volume never affects a verdict |
| Threats to staff | No bylines on sensitive checks, security plan, hardware keys |
| Accused of bias | The published neutrality numbers in section 6 |

**Still unconfirmed:**

- Whether Meta will treat this service's AI as incidental. Only Meta can answer.
- Whether Kenya already has five IFCN signatories (decides 6 or 12 months of publishing).
- The Supreme Court appeal's status, and the final 2027 results-transmission law.
- Any existing Kiswahili tipline's real performance. PesaCheck runs one with Meedan, but Meedan's pages blocked us.
- The KSh 0.52 rate, which comes from press reports, not Meta's rate card.
- Speech accuracy on pure Sheng, Dholuo, Kalenjin and Kikuyu. We found no reliable figures.

This is research, not legal advice. A Kenyan media lawyer should review sections 2 and 9 before launch.
