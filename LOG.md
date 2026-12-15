# Story Studio Portal — LOG

## 2026-05-28: Fixed login loop — switched from magic links to OTP codes

### What was requested
Danielle (RCSI NeuroInsight cohort) reported being stuck in a login loop — she'd get the magic link email, click it, and get redirected back to the login page endlessly.

### Root cause
Microsoft SafeLinks (enterprise email security at RCSI) was doing full GET requests on magic link URLs in emails, consuming the one-time token before the user could click it. When the user then clicked, Supabase returned "Email link is invalid or has expired". The login page didn't display this error, so it looked like a silent loop.

Evidence from Supabase auth logs showed IPs like `178.157.100.205`, `72.145.*`, `48.209.*` consuming tokens seconds after they were sent, before Danielle's IP (`193.1.229.2`) could use them.

A secondary issue: even without scanners, the PKCE `code_verifier` cookie was not being sent to the `/auth/callback` route, causing "PKCE code verifier not found in storage" errors.

### What changed
1. **Switched login from magic links to OTP code entry** — users now get an 8-digit code emailed to them and type it on the login page. No clickable links for scanners to consume.
2. **Added `auth_logs` table** in Supabase for debugging auth issues — logs every step: check-email, callback, middleware session checks.
3. **Added logging to all auth routes** — check-email, accept-terms, direct-login, callback, middleware.
4. **Created `/auth/confirm` page** (intermediate step, kept as fallback but not used in OTP flow).
5. **Updated Supabase email template** (Magic Link) to use `{{ .Token }}` instead of `{{ .ConfirmationURL }}`.

### Files modified
- `app/login/page.tsx` — rewrote login flow with OTP code entry (8 digits, auto-advance, paste support)
- `app/auth/callback/route.ts` — added detailed logging
- `app/auth/confirm/page.tsx` — new intermediate confirm page (fallback)
- `app/api/auth/check-email/route.ts` — added logging
- `app/api/auth/accept-terms/route.ts` — added logging
- `app/api/auth/direct-login/route.ts` — added logging
- `lib/supabase/middleware.ts` — added logging for no-session redirects
- `lib/authLog.ts` — new shared auth logging helper

### What was verified
- OTP login tested by Jonathan — code received, entered, logged in successfully
- Danielle's participant record confirmed active (expires 2027-05-18, terms accepted)

### Open items
- Danielle needs to try the new OTP flow (she's been notified)
- The `/auth/callback` and `/auth/confirm` routes are still present but no longer part of the primary login flow — could be cleaned up later
- Supabase access token (`sbp_...`) is expired — can't update auth config via API, only via dashboard

## 2026-08-19: Drafted UCD Ag & Food Science programme summary email (Georgina Dwyer)

- **Requested:** Email to Georgina Dwyer (UCD) explaining Story Studio, its offerings and the portal, opening with proposed October morning dates.
- **Changed:** Created a branded HTML Gmail draft as a reply in the existing "Introduction - Research and storytelling" thread (msg 1a0191124f140bec). No code changes.
- **Content:** 3 episodes, 7/14/21 Oct mornings, 2 in person + 1 online, €3,500, 12–16 participants (max 20), portal access for 1 year.
- **Open risks:** Participant cap (12–16/20) was a judgement call — the Research Ireland proposal states 8–10; recent cohorts ran at 17 (TCD) and 23 (RCSI). No live portal URL included as none is confirmed in the repo.

## 2026-08-19: Created Story Studio design briefing doc

- **Requested:** Full briefing doc for Claude.ai/design covering product, audience, design style, facilitator, outcomes, wording style, slide design.
- **Created:** `Story Studio - Design Briefing.md` in the project root (11 sections).
- **Sources used:** Story_Studio_Knowledgebase.docx, story_studio_complete.docx, Research Ireland proposal PDF, Episode 3 Walkers deck (pages rendered and inspected), storystudio-web/app/globals.css brand tokens, logo PNGs.
- **Noted discrepancy:** deck navy is #0D1B4A, portal globals.css uses #0F1A3E. Briefing names #0D1B4A canonical and flags aligning the portal.

## 2026-08-19: Sourced and built client logo set

- **Requested:** Logos for the client strip in the Claude.ai/design redesign (SFI, RCSI, Trinity, UCD, Galway, MTU, Teagasc, British Council), 1:1 plus a ratio matching the design's upload boxes.
- **Created:** `Client Logos/` with colour and white-knockout sets at 800x800 (1:1) and 1040x400 (2.6:1), plus `_source/` originals, contact-sheet previews and README.
- **Verified:** every logo rendered and visually checked against the official mark; sources are the institutions' own site assets or the official Wikipedia files.
- **Open risks:** white versions are generated, not officially supplied. Teagasc and Galway sources are ~450px wide so are upscaled. Client permission for logo use may need confirming.

## 2026-08-19: Built slide-materials collage for the PRACTICE image slot

- **Requested:** Replace the stock workshop photo in the website's PRACTICE section with a collage of slide materials.
- **Created:** `Website Images/story-studio-materials-navy.png` and `-cream.png`, 3000x1260 (2.38:1, matching the image slot), plus `make-collage.py` to regenerate.
- **Built from:** real Episode 3 Walkers slides, the printable Content Tool and a worksheet page, rendered from the PDFs and composed with rotation and shadows.
- **Excluded deliberately:** the INTERVIEW QUESTIONS slide (names the client "Walkers"), the ADAPTIVE STRATEGY slide (first letter of each bullet missing in the flattened PDF), the closing RECAP slide (labels Episode 2 as "EPISODE 3").

## 2026-09-01: Session report system (block library + builder + skill)

- **Requested:** Stop retyping recurring advice. A master block library in Jonathan's language, plus a skill that turns a spoken session description into a branded PDF session report.
- **Created:** `Session Reports/SESSION-BLOCKS.md` (64 advice blocks), `build_report.py` (JSON -> branded A4 PDF via headless Chrome), `sessions/`, `out/`, bundled Montserrat and Inter, and `.claude/skills/session-report/SKILL.md`.
- **Sources mined:** 36 docs in the session notes archive, the Story Studio Knowledgebase frameworks, How to Be Interviewed.pdf, and the EURETINA media training course notes (secondary source, rewritten in Jonathan's voice, contradictions rejected).
- **Rejected from the secondary source:** "don't over-prepare", the "10% naturals / 10% no-hopers" claim (contradicts "communication is a skill, not a talent"), and all agency-specific references.
- **First output:** Maria Pobre (J&J), 6 pages, marked confidential.
- **Open item:** the intro paragraph is neutral because Jonathan has not yet said how she performed.

## 2026-09-01: María Pobre session report + tone rules

- **Verified:** name and title from J&J's own announcement of 27 Aug 2026: María Pobre, General Manager, Johnson & Johnson Innovative Medicine Ireland, Commercial Operations. Session was IIEA event prep, briefed via Ogilvy (Amy Pilgrim) and Carmel Mulroy (J&J).
- **Skill updated:** added a "who actually reads this" tone section (participant + manager + PR): support and suggest, never patronise, lead with what works, never frame a cultural or personal characteristic as a deficiency, say the development point once.
- **Blocks added:** `opening`, `humanity-pass`, `register` (70 blocks total).
- **Builder:** added optional `role` field to the masthead, two-column covered list so it stays on page one.
- **Output:** 6-page confidential report.

## 2026-09-01: Language corrections and library rewrite

- **Requested:** stop rephrasing Jonathan's advice; where a session note already covers a topic, use his exact words. Banned phrases: "land/lands/landing", "where I'd push", "that's on me", "honest/honestly" as filler.
- **Recorded:** banned-phrase list and the "use his exact sentences" rule added to the global CLAUDE.md Language section and to the session-report skill.
- **Rewritten:** 30 blocks now carry his verbatim wording from the archive and the Walkers deck (blocking and quick responses lifted from slides 30 and 31).
- **Bug found and fixed:** the first rewrite pass used re.S in a regex that then matched to end of file, so the new bodies were appended as orphan text instead of replacing the blocks. The file reported success while nothing changed. Truncated the orphans, rewrote in place with a split-on-headers approach, verified block count at 70 and checked the rendered output.
- **Report:** María Pobre intro now uses Jonathan's own sentences from his session description.

## 2026-09-01: PDF rendered blank in some viewers (Type 3 fonts)

- **Symptom:** Jonathan's viewer showed the navy masthead, swatches and the confidential chip, but no text at all.
- **Cause:** the build used variable font files (Inter[opsz,wght], Montserrat[wght]). Chrome cannot embed variable faces directly, so Skia fell back to Type 3 fonts, one object per style per page, 60+ in total. Poppler and macOS Quick Look render Type 3, other viewers draw nothing.
- **Fix:** generated static instances with fontTools (Inter Regular 400 opsz 18, Inter SemiBold 600, Montserrat ExtraBold 800) and referenced those per weight. Fonts now embed as CID TrueType, 3 faces. File size dropped from 1.5MB to 69KB.
- **Guard added:** build_report.py now runs pdffonts after every build and fails the build if any Type 3 font appears.
- **Verified in three engines:** poppler (pdftoppm), macOS PDFKit (qlmanage) and Chrome PDFium.

## 2026-09-01: Editable draft step before PDF

- **Requested:** a way to edit the notes before printing to PDF.
- **Built:** `build_report.py <session.json> --draft` writes `drafts/<date>-<name>.md`, the whole report as plain markdown (front matter, intro, covered list, every section expanded, follow up, closing). Jonathan edits it, then `build_report.py drafts/<file>.md` renders the PDF from the edited draft.
- **Also:** slugify now strips accents, so María gives maria-pobre rather than mar-a-pobre.
- **Verified:** round trip tested by editing the draft and confirming the change appeared in the PDF text layer.
- **Skill updated:** the draft is now the deliverable at step 5; the PDF is built from the draft, not the JSON. If a block edit is a general improvement, it gets copied back into SESSION-BLOCKS.md.

## 2026-09-01: Jonathan's draft edits folded back in

- **Diffed** his edited draft against the generated one and applied the changes in three places.
- **Library:** 9 blocks updated with his wording (opening, humanity check, personal stories, body language, voice, smiling, blocking, disclaimer, register). "The humanity pass" renamed "The humanity check".
- **Style guide (skill):** new section "What his edits change, every time", covering fewer and fuller paragraphs, only sections actually covered, no blanket reassurance, describe the environment not the person, never "less natural", state that a trait is not a problem then give the audience-side reason, keep conversational asides, protect the reader's autonomy with comfort-zone qualifiers.
- **Two typing slips fixed** in his draft: "Yyou" and "audience relate".
- **Printed:** 5 pages, CID TrueType fonts, Type 3 guard passed.

## 2026-09-14: RCSI Scholars cohort added to portal, closing email sent

- **Requested:** read Laura Anderson's email with participant addresses, add them to the portal, send the usual thank-you email with portal access and an explanation of what is in it.
- **Source:** Laura Anderson, 14 Sept, six addresses: RachelGrainger, gozieoffiah, clairetimon, aoife.gallagher, Fdoyle4, jenniferryan (all @rcsi.ie). Session was Friday 11 September.
- **Portal:** inserted six rows into `participants` on Supabase project fftvpz**** as cohort "RCSI Scholars 2026", organisation "RCSI", status active, expires 2027-09-14. Verified none existed beforehand and all six returned after insert. Names left null, consistent with every other cohort.
- **Verified before sending:** portal returns HTTP 200 at https://storystudio-omega.vercel.app/, and the six rows exist, so the access promised in the email is real.
- **Email sent** (not drafted, as instructed) to the six participants, cc Laura Anderson and Aileen Moon as Jonathan had promised them. Branded HTML following the established pattern, with the OTP login explained, the three episodes, the six tools and the downloads.
- **Open risks:** no cohort Dropbox folder link was included, as none exists for this group. The portal's own downloads cover the handbook, worksheet and Content Tool.

## 2026-09-23: Academic brochure (HTML draft)

- **Requested:** rebuild the 2023 Story Studio brochure for an academic audience, in the current brand system, portal instead of PDF handbook, his original brochure wording.
- **Built:** `Brochure/Story Studio for Researchers.html` (9 A4 pages, Montserrat/Inter static fonts, assets in `Brochure/assets/`). Added a learning outcomes page and "at a glance" table. New pricing: €4,500 for up to 22, one day in person or two days online.
- **Testimonials:** mined from Gmail (read only). Only Catriona Boyle (Teagasc) and Lydia Lynch are cleared for public use; Goljanek-Whysall, O'Meara and Offiah came from private emails and need permission.
- **Open:** awaiting approval before printing to PDF.
- **Later same day:** switched to Montserrat throughout (embedded in the HTML), replaced the stat boxes with the 8 years / 1,200+ / 40+ / 30+ / 700+ Research Ireland sentence, rewrote learning outcomes in formal descriptor style, updated delivery to one day in person or blended (1 x 3hr in person + 2 x 2.5hr online), replaced bio with Jonathan's newer bio verbatim plus a credentials strip (Futureproof, Ten Things, SCI:COM, POI2 Governance Committee, SMC Ireland advisory board). Still awaiting approval, evaluation files, and a decision on formalising the other headings.
- **Evaluations read:** Teagasc Aug 2022 survey (5 responses) and UCD Conway Sept 2024 form (10 responses). CPO-CY05625 PDF is a UCD purchase order, not feedback. Added a Conway evaluation panel (9/10 recommend, 9/10 trainer 5/5, 10/10 prefer multi-session) to the testimonials page. One Conway respondent criticised a Repeal-the-8th remark as partisan; flagged to Jonathan privately.
- **Evaluations anonymised** (no institution named). **Recognition panel** added under the bio photo: 25 awards (24 on storystudiocourse.com/kudos + IMRO Specialist Speech 2026), six Specialist Speech wins, NYF Gold, European Science TV Gold, ATU Fellowship 2022. Removed the outdated '11 awards' line.
- **Fees** now per participant: €220 (group of 22) to €450 (minimum 6), sliding scale; €4,500 headline removed. **Delivery** wording set to Jonathan's: three sessions one week apart, online, hybrid or single full day in person (page 3 kept consistent). Recognition band expanded (ATU Fellowship, NYF three wins and a Silver, six Specialist Speech, European Science TV Gold). Images and fonts embedded in the HTML so they render in any viewer. Awaiting final approval to print PDF.
- **Printed:** 'Story Studio Brochure AC 2026.pdf' (9 pages A4, 1.7MB, Montserrat Bold/Regular embedded as CID TrueType, images 200-300 ppi). Private-email quotes now attributed by role and institution only; evaluation unattributed.

## 2026-09-23: Alt version from external feedback brief
- **Source:** ~/Downloads/brochure-update-prompt.md (buyer-focused rewrite). Applied to a copy: `Brochure/Story Studio for Researchers alt version.html` -> 'Story Studio Brochure AC 2026 alt version.pdf' (9 pages, 1.8MB). Original untouched.
- **Changed:** cover tag, page 2 headline + four buyer situations, page 3 copy and delivery (2.5hr sessions), page 4 buyer line [TO CONFIRM], page 5 benefits as moments, page 7 scale tiles + small eval note, page 8 bio cut to five sentences (Get Started With AI removed), page 9 booking CTA (storystudiocourse.com/contact-1).
- **Deviation from brief:** avoided 'land' (banned phrase).

## 2026-10-08: Portal AI tools moved to Sonnet 5.5

- **Requested:** move the portal's AI tools from Sonnet 4.6 to Sonnet 5.5 and fix the pricing constants.
- **Changed** (`app/api/ai/route.ts`): default model `claude-sonnet-4-6` -> `claude-sonnet-5-5`; usage_log pricing 3/15 -> 2/10; thinking turned off via `between_tools` (Sonnet 5.5 runs it by default and these are short JSON calls); `max_tokens` 1024 -> 4096; `parseJSON` now extracts the first balanced JSON object if the model wraps it in commentary. SDK 0.78.0 -> 0.132.1, needed for the new parameters.
- **Two latent bugs found by testing, not by reading:** prepInterview needs ~3000 output tokens and was truncating at 1024, which failed JSON.parse and surfaced to users as an error. structureStory, analyseLanguage and generateMetaphors were also over 1024. Both fixed by the max_tokens raise.
- **Verified:** all 13 prompt types against the live API twice, 26 of 26 parsed and matched the expected shape (cost $0.26 total). `tsc --noEmit` clean. Live portal `/api/auth/check-email` returns `allowed:true` for an RCSI participant, so the deployment and the participant rows both work.
- **Deploy:** the project is GitHub-connected, so `git push` deployed to production automatically (dpl_GJpeCCWsRaf8yhsa4Kn5zKJPDG9G, Ready, 11:10). I had expected to deploy manually and said production was untouched; that was wrong.
- **Local build is broken for an environmental reason:** `.next` is a symlink to `~/AI-Tools-external/...` and Next 16.1.6 throws `InvariantError` prerendering `/_global-error` from there. Same failure with my change reverted, and the Vercel build from git succeeds, so it is the symlink, not the code. A CLI `vercel` deploy fails for the same reason because it uploads the symlink.
- **Open risks:** two Vercel projects build from this repo. `storystudio-web` is live at portal.storystudiocourse.com; `storystudio` is a 223-day-old build aliased to storystudio-omega.vercel.app, where `/login` 404s. The RCSI closing email of 14 September pointed at the omega URL, so those six participants could not log in. Correction email drafted, awaiting Jonathan.
- **Old Vercel app archived (8 Oct):** project `storystudio` paused (prj_J4bru...TMXe), so storystudio-omega.vercel.app now returns 503. Verified portal.storystudiocourse.com still returns 200. Note that none of the Portal, Site or Book repos should reference the old URL added to AI Tools/CLAUDE.md, AI Tools/LESSONS.md and each repo's own CLAUDE.md. Pause is reversible with `vercel api /v1/projects/<id>/unpause --method POST`.

## 2026-10-22: Anthropic key replaced after the Railway security incident
- **Changed:** old `ANTHROPIC_API_KEY` was disabled by Anthropic. New key `story-studio-portal-usd10` (own workspace "Story Studio Portal", USD 10 a month cap) set in `.env.local` and Vercel production (project `storystudio-web`); production redeployed (portal.storystudiocourse.com).
- **Verified:** Anthropic accepts the key (200); portal.storystudiocourse.com answers with a 307 redirect (login page), which is its normal behaviour. Not tested: the Content Tool `/api/ai` route end to end.
- **Open:** `SUPABASE_ACCESS_TOKEN` in `.env.local` is dead (deploy and migration tooling only, not read by the live app); `GMAIL_APP_PASSWORD` cannot be tested; `PORTAL_SESSION_SECRET` is read but not defined in any env file.
- 2026-10-22 (later): removed the unused `GMAIL_APP_PASSWORD` line from `.env.local` (no code reads it). CORRECTION: do NOT revoke the matching Google app password. Google lists a single app password, named "Supabase" (created 21 May, last used 10 October), which Supabase most likely uses for sending auth emails through Gmail. Revoking it would stop those emails until a new one is pasted into the Supabase project's SMTP settings. Optional later rotation: create "Supabase 2", paste it into Supabase SMTP settings, confirm an email sends, then delete the old one.

## 2026-10-30: Review of all six portal tools
- **Requested:** test every tool, review the output, suggest improvements before expanding the portal.
- **Verified:** 15 of 15 calls succeeded against the live portal (13 prompt types, two personas), 2 to 17 s each. Outputs saved in the session scratchpad. No code changed.
- **Found:** Content Tool lacks the WHO and WATCHOUT boxes of the printable version; later steps lose earlier context (placeholders like "[your city]"); no autosave; tool screens fail silently; "land"/"honest" in prompts' output; invented facts in Interview Prep and Prisming; `/api/ai` needs no login; `PORTAL_SESSION_SECRET` not set on Vercel production; usage_log shows 23 calls since April, none for Language Analyser, Story Coach or Prisming.

## 2026-10-30: Quick fixes from the tool review
- **Requested:** the quick fixes: error messages, house rules and no invented facts, login on the AI route, login secret on Vercel. Later: the portal now lives at portal.storystudio.ie.
- **Changed:** `/api/ai` returns 401 unless signed in; shared system prompt gains a FACTS section (placeholders in [brackets], never invent) and HOUSE STYLE (UK English, no em/en dashes, banned words); Language Analyser no longer quotes jargon as examples; Prisming voices grounded in given facts and labelled as imagined; usage log no longer uses shared module variables; every tool and Content Tool step shows an error box with Try again (or Sign in again) and "Thinking..." while it works; unused `/api/auth/direct-login` removed (it signed anyone in from an email address alone, never used per auth_logs); `PORTAL_SESSION_SECRET` set on Vercel production (local `.env.local` has its own); footer and exports say storystudio.ie.
- **Verified locally:** signed out 401, cookie forged with the old fallback secret 401, direct-login 404; 15 of 15 tool calls OK signed in, zero "land", "honest" down from 5 outputs to 2, no dashes; error box seen in the browser; a real emailed-code login in the browser passed the new check.
- **Open:** Content Tool work still lives only in the browser tab (lost on refresh).
- Deployed 30 Oct 14:56 (dpl storystudio-fl0u6bw6d), live at portal.storystudio.ie (portal.storystudiocourse.com now redirects there). Live check: login 200, signed-out /api/ai 401, direct-login 404, check-email OK.

## 2026-10-30: Portal expansion (all review suggestions)
- **Requested:** complete every suggestion from the review; mid-weight model for the complicated asks; ground the tools in Jonathan's own material.
- **Models (`lib/ai/models.ts`):** quick = Claude Haiku 5.5, thinking off (summaries, soundbite comments); standard = Sonnet 5.5, thinking off; deep = Sonnet 5.5 with adaptive thinking at medium effort (interview prep and practice, plan review, story structure, metaphors, audience planner). Override with CLAUDE_MODEL / CLAUDE_MODEL_QUICK. System prompt cached.
- **Method:** a subagent digested SESSION-BLOCKS, the Handbook, Knowledgebase, Content Tool Guide, How to Be Interviewed and Media Training Basics into `lib/ai/method-notes.md` (with source tags); the cleaned version (`lib/ai/method.ts`) goes into every call. Conflicts resolved towards SESSION-BLOCKS: PEP = Past, Event, Present; five barriers incl. messenger; three-part answer = Past/Present/Future or Micro/Macro/Global. Episode 2, Episode 3 and Walkers PDFs are slide images, not yet read (needs OCR).
- **Code:** prompts moved to `lib/ai/prompts.ts` (24 jobs); `/api/ai` is a dispatcher; `lib/ai/style.ts` tidies dashes, "land" (about messages) and filler "honestly" in every answer; refusals and cut-off answers get a plain-language message.
- **Content Tool:** 10 steps (new Who and Watchout); every step sends the plan so far; autosave to the participant's account with a browser copy; resume or start new; plan review (deep); Who and Watchout in the .txt and Word exports.
- **Existing tools:** Metaphor (audience, More like this, save); Language Analyser (colour-coded text, rewrite before/after, save); Story Coach (best-fit framework with reason, 30-second version, save); Prisming (opening from a chosen angle, imagined-voices note, save); Interview Prep (key messages, import from Content Tool, live practice, save).
- **New tools:** Opposites Device (Ep1), Should Statement Builder (Ep2), Audience & Persuasion Planner and Q&A Drill (Ep3), shared PracticeSession component; Story Bank page in the nav. Built partly by two subagents on separate files.
- **Verified locally:** tsc clean; production build passes; all 24 AI jobs 200 signed in (2 style slips caught, now tidied); all 15 pages 200; Content Tool Who step and save status checked in the browser.
- **Open:** `supabase/migrations/20261030_create_saved_work.sql` NOT applied (auto-mode blocked a production DDL); until it is, Save buttons and autosave say saving is not switched on. Next.js 16.4.0 build warns of a known security vulnerability; upgrade not run. Pre-existing: `participants` and `auth_logs` are readable with the public anon key.
- Deployed 30 Oct 15:24 (storystudio-8ii466sae), live at portal.storystudio.ie. Live check: login 200; new tool pages and Story Bank redirect to login when signed out; /api/ai and /api/saved return 401 signed out. Not checked live: a signed-in AI call (needs a real participant login).
- .com sweep: no visible storystudiocourse.com on storystudio.ie (home, book, privacy), portal login, portal downloads or email templates. Site code mentions are redirects and the origin allow-list only. Episode 2/3 PDFs carry old Whipsmart contact details (whipsmartmedia.com). Asked Jonathan where he saw .com.

## 2026-11-02: Opposites Device rework
- **Requested:** the tool was flipping framings (big to small, researcher to audience) rather than the message itself; Jonathan wants the exact opposite of the usual message, pushed to a provocative or comic extreme with the irony unmistakable, and the "spice, not a meal" line gone.
- **Changed:** `generateOpposites` prompt rewritten around his worked examples (climate, antibiotics, manuscripts, self-driving cars, dark matter); each opposite now names what it flips ("The opposite of hope"), is a sayable opening, states where it lands, and carries a "handle with care" note on sensitive subjects. No placeholders; worked examples are for register only. Screen intro, labels and Story Bank text updated. "Spice, not a meal" removed from screen, prompt and method digest (it came from SESSION-BLOCKS.md).
- **Verified locally:** tsc clean; prompt run three times via `output/try-opposites.mts` (climate, childhood obesity, bridge sensors): fresh jokes, right register, care notes aimed at systems not people.
- **Open:** every run so far picks "the opposite of the expert being right" as its sincere one; fine but a little formulaic. Not checked in the browser signed in (OTP login). Tag `backup-2026-11-02-before-opposites-rework`.
- Deployed 2 Nov (storystudio-63z9yt4ap, commit f8d6b61), live at portal.storystudio.ie. Live check: opposites page redirects to login signed out, /api/ai 401 signed out, login 200. Not checked live: a signed-in Opposites run.
- Story Bank status checked live: `saved_work` table still does not exist on Supabase fftvpzembbaxaoqwjtgy (tables: participants, usage_log, auth_logs). Turning it on = apply `supabase/migrations/20261030_create_saved_work.sql` (creates one table with RLS; nothing destructive).

## 2026-11-02: Story Bank switched on
- **Requested:** turn on Story Bank (Jonathan confirmed the Supabase org is on Pro, USD 25 a month, so no extra cost).
- **Changed:** applied `supabase/migrations/20261030_create_saved_work.sql` to project fftvpzembbaxaoqwjtgy through the Supabase connector (migration name `create_saved_work`). No code change.
- **Verified:** `saved_work` listed with RLS on, 0 rows; REST read with the anon key returns 200 `[]` (schema cache sees it); live `/api/saved` returns 401 signed out. Not verified: a signed-in save and read-back (needs an OTP login).

## 2026-11-03: Episode cards harmonised
- **Requested:** the three episode cards on the portal home page looked ugly; harmonise them.
- **Changed (`app/(portal)/page.tsx`):** cards are now equal height with the ideas/downloads line pinned to the bottom; flat episode colours from the theme tokens (`bg-ep1/2/3`) replace three hand-picked gradients; navy text instead of faint white on pastel; tool rows are solid white/50 with navy text; hover lift and shimmer removed (the lift made one card sit higher than the others). "Six AI tools" corrected to ten.
- **Verified locally:** rendered on a temporary public route (deleted before commit) at 1280px: all three cards 351px tall, text legible. tsc clean. Tag `backup-2026-11-03-before-card-harmonise`.

## 2026-11-04: Home walkthrough, Story intro copy, real logo in the nav
- **Requested:** a short tour for new users on the home page (three cards: Language, Story, Audience, explaining each episode's tools); new Story episode intro text; replace the imitation logo in the top-left with the real one, twice as big.
- **Changed:** `components/portal/Walkthrough.tsx` opens once per browser on the home page (remembered in localStorage, a convenience only) and reopens from "Take the tour" under the subtitle; tool names come from `lib/episodes/data.ts`, icons now shared via `lib/episodes/icons.ts`. Story `description` in `data.ts` replaced with Jonathan's wording. `PortalNav` now shows `public/brand/story-studio-logo-white.png` (trimmed from `../story_studio_logo_navy.png`) at 36px tall on desktop, 18px on phones so the episode links still fit; nav bar 64px tall. Commits 5a58b05 and 0da70a3; tag `backup-2026-11-04-before-walkthrough` is the state before.
- **Verified:** previewed locally through throwaway login-free routes (deleted before commit) at desktop and phone width: tour opens, steps through all three cards, closes, stays closed on reload, reopens from the link; logo fits on both widths. tsc clean. Vercel production deploys of 5a58b05 and 0da70a3 READY; live portal serves the logo file (200), /login 200.
- **Login page (follow-up, commit 744b081):** the login page now shows the same real logo, 340px wide and centred; previewed at desktop and phone width, live /login serves it.
- **Open:** none for these changes. The portal has no analytics; treated as exempt because it is a private, login-only participant tool.
## 2026-10-30: Next.js security upgrade (16.4.0 to 16.4.3)
- **Requested:** fix the "known security vulnerability" warning printed by `npm run build`.
- **Advisories (all fixed in 16.4.1, published 22 Oct):** GHSA-2464-fhr4-w9xw (critical, image optimiser RCE via SVG, needs `sharp` below 0.35.5 on Linux), GHSA-673q-mjm6-r5xr (critical, RCE in `use cache` functions returning typed arrays), GHSA-p3m5-59mp-jv5r (high, CPU denial of service via Server Actions). Went to 16.4.3, the latest stable, which adds only bug fixes.
- **Exposure:** low. The portal has no Server Actions, no `use cache` and no `next/image`; the lockfile already pinned `sharp` 0.35.5; on Vercel the image endpoint is served by Vercel's own optimiser. No sign it was exploited, but this is reasoning, not a log audit.
- **Verified locally (worktree, branch `upgrade-next-16.4.3`):** `tsc --noEmit` clean; production build passes with no security warning; dev server: login, home, Content Tool, Metaphor Generator and Story Bank load signed in and redirect to login signed out; `/api/ai` 401 signed out. Story Bank shows "Saving is not switched on yet" because the `saved_work` migration is still not applied (unchanged).
- **Open:** not merged or deployed. Build warns that `middleware.ts` should be renamed `proxy.ts` (works as is). `npm audit` still lists four non-Next issues (ws, nanoid in docx, source-map-js, baseline-browser-mapping), all fixable with `npm audit fix`.
## 2026-10-30: Close the open participant and login-log policies (branch `fix/rls-participant-data`, not live)
- **Requested:** stop anyone holding the public Supabase key (it ships in the browser) from reading or changing participant records and the login log, without breaking login.
- **Found on the live database:** `participants` had open read ("Allow email check for login"), open update ("Allow terms acceptance") and open insert ("Allow participant insert"); `auth_logs` had open read. So anyone could list all 70 participants' emails, names, cohorts and expiry dates, extend an expiry, un-revoke someone, add themselves as a participant, and read emails and IP addresses from the login log. `/api/admin/import-participants` also let anyone add themselves, with no login. Separately, 4 participants (1 Teagasc, 3 RCSI NeuroInsight) were stored with capital letters and the exact-match check had turned them away 3 times.
- **Changed:** two SQL files. Step 1 (`20261030170000_add_login_check_functions.sql`) adds `check_participant_login(email)`, which answers only allowed / needs_terms / revoked / expired / not_found and ignores case, and `accept_my_terms()`, which only a signed-in user can call and only for their own record. Step 2 (`20261030170100_close_open_participant_policies.sql`) drops the four open policies and limits "read own record" to signed-in users. `check-email` uses the function; the fair use agreement is now recorded straight after the emailed code is accepted (tied to a verified email) instead of before; a failed email check now says "try again" instead of "not registered"; the unused import route is removed (participants are added in the Supabase dashboard).
- **Verified on a local copy of the database** (live structure and policies, made-up participants, Docker): before step 2 the public key could list, edit, un-revoke, self-add and read logs; after step 2 all of that fails, log writes still work. Full browser login with emailed 8-digit codes: capital-letters participant typed in lower case gets terms then code then portal, terms recorded only after the code; returning participant goes straight to code then portal; revoked sees "Access not found"; expired, unknown and blank refused; signed-in participant sees only their own record and can change nothing. `tsc` clean, production build passes.
- **Order for going live:** apply step 1, deploy the code, apply step 2. Neither has been applied to the live database; needs Jonathan's yes.
- **Open:** any Supabase login gets into the portal (the participant check only runs on the login page; someone calling Supabase directly could sign up and get in), and a revoked participant keeps an existing session. Not fixed here.
- 2026-10-31: **Step 1 applied to the live database** with Jonathan's yes (migration `add_login_check_functions` on fftvpz****). Backup tag `backup-2026-10-31-before-rls-step1` on the live code. Verified: the function gives the same answer as the current check for all 70 participants (26 allowed, 44 needs_terms, 0 differences; the 4 capital-letter participants now match); public key gets `not_found` for an unknown email and is refused `accept_my_terms`; live login page 200 and live check-email still answers. Supabase advisor flags the two functions as callable, which is intended. Nothing else changed: open policies still in place until step 2. Rollback if ever needed: `drop function public.check_participant_login(text); drop function public.accept_my_terms();`. Reminder: `saved_work` table still not created on live, so Save buttons say saving is not switched on.
## 2026-12-14: Tool redesign (all nine tools), from "Story Studio Portal tool redesign proposals.md"
- **Requested:** build the redesign in the proposals doc and push to main. Decisions in the doc: no audio out, microphone in, Story Structure Coach dropped, Content Tool lets the participant choose who drafts first.
- **Before starting:** tag `backup-2026-12-14-before-tool-redesign`; merged the two waiting branches (Next.js upgrade, participant data fix code step). Database step 2 of the participant fix is still NOT applied: needs Jonathan's yes.
- **Shared groundwork:** answers stream in as they are written (`/api/ai` with `stream: true`); My work page (`/my-work`) fills every tool; every tool autosaves its state (rows in `saved_work` with tool `profile` and `draft:<tool>`, plus a browser copy); "Use this in..." carries a line to another tool; shared kit in `components/tool/kit.tsx` (two-pane layout, microphone, examples, edit / shorter / plainer / bolder, coaching line). Prompts split per tool group in `lib/ai/jobs/`.
- **Tools:** Content Tool is four stages with a live plan on a page, "draft it for me" or "write it myself", review notes pinned to plan parts, cue card, print, practise links. Interview Prep and Q&A Drill share a new practice engine (spoken or typed answers, countdown ring, marked-up transcript, technique named, try again, comparison with last session). Metaphor Generator follows the v2 spec (six candidates, mapping drawn). Language Analyser counts its balance bar in the browser. Opposites, Should Statement (four checks), Audience Planner (five barriers, timeline, pocket card), Prisming (new layout, same prompt) rebuilt. Story Bank hides internal rows and gains "My best lines". Home page gains a suggested route. Story Structure Coach removed (old link redirects).
- **Also:** Next.js 16.4.3 to 16.4.6 (the build stopped on a new moderate advisory covering 16.0.0 to 16.4.4). `/api/ai` now repairs an answer that stops one bracket short.
- **Verified locally:** `tsc` clean; production build passes; each tool run once in the preview with a real AI answer; Content Tool phone layout; signed-out pages redirect to login; login email check answers against the live database. NOT verified: anything that needs a real participant login (saving to the account, Story Bank lists, My work saving), the microphone, printing.
- **Not built:** Story Bank projects and reopening a saved item inside its tool; the Prisming prism view (distance groups, add your own person), held until Jonathan's two comments on it are answered. Examples in `lib/examples.ts` and the answer-length limits for TV, print, podcast, panel and Q&A are drafts for Jonathan to approve.
- 2026-12-14: **Deployed** (commit 360c3f4, Vercel `storystudio-web` READY, tag `working-2026-12-14-tool-redesign`). Live checks signed out: login page 200, tool pages redirect to login, login email check refuses an unknown address, `/api/ai` 401. Signed-in behaviour on the live site not checked (needs a participant login code). Rollback: Vercel's previous deployment or tag `backup-2026-12-14-before-tool-redesign`.

- 2026-12-14: Applied step 2 of the participant data fix (`close_open_participant_policies`) to the live Supabase database, on Jonathan's yes. Verified with the public key: participants and login log return nothing, adding a participant is refused, editing changes nothing; the login check still answers and all 70 participants still pass it (26 allowed, 44 need to accept terms). Not verified: a real signed-in login on the live site. Note: participants can now only be added from the Supabase dashboard or with the admin key.

- 2026-12-14: **One design system across the portal** (Jonathan: "the design is a bit of a mess and not cohesive"). Cause: home, episode, login and tour screens were still in the old style while the tools used the new kit. Added `PageHeader`, `WRAP` and `LINK_CARD` to `components/tool/kit.tsx`; every page now uses one width (aligned under the logo), one header (navy for portal pages, episode colour for episodes, light tint for tools), one card style, navy text, 14px minimum, no shadows, gradients, grey text or capital-letter labels. New `components/portal/AuthShell.tsx` for the sign-in screens. Verified in the local preview on desktop and phone; `tsc` and production build clean. Not verified: the code-entry and terms steps of sign-in on screen (they need a real emailed code). `EpisodeHeader`, `ToolCard`, `CoreIdeaCard` are unused and left in place.

- 2026-12-14: **Design rebuilt to the brand system** (Jonathan: "really ugly", "where did that brown come from", icons floating, banners different sizes, fonts awful). Cause: the previous pass ignored `design-source/Story Studio Brand System.dc.html`. Now follows it: Montserrat 800 caps headings with the brand tracking, Inter 400/600 only at 17px, cream page with white cards, cards with a 2px navy border and 8px episode bar, 4px corners, 2px rules, links on a pastel rule. One navy banner of fixed height on every page with the episode pastel as an edge and slant stack (no more full pastel banners, which made the peach read as brown). Type and card rules live in `app/globals.css` (`ss-h1`, `ss-title`, `ss-label`, `ss-say`, `ss-link`, `ss-card`). Verified in the local preview on desktop and phone; `tsc` and build clean. Not verified: sign-in code and terms steps on screen; tool result screens beyond the Metaphor Generator were not all re-opened.

- 2026-12-14: **Pastels now taken from the logo** (Jonathan: "this brown is not in our style at all"). The brand sheet's peach #F2C4A8 reads as tan on screen, and two faded banner slants over navy turned it muddy. `app/globals.css` now uses the logo file's own colours: lilac #D9CBED, pink #FFC9DA, peach #FFCEBC; banner slants are solid. This departs from the hexes in the brand sheet and on storystudio.ie (still the duller set). Verified in the local preview; build clean.

- 2026-12-15: **Custom icons** (Jonathan: the stock icons "all have a background and they're on white"). He generated 15 icons in ChatGPT (originals in the parent folder, `tools/`); each was cleaned up and traced to an SVG in exact brand colours in `public/icons/`, drawn by `components/portal/Icon.tsx`. Used on the home page (episodes and tool lists), episode tool cards, tour, navigation (white versions) and PDF download links; coloured slants behind icons removed. `lib/episodes/icons.ts` removed. Small working icons (arrows, copy, bin, microphone button) are still lucide. Verified in the local preview on desktop and phone; `tsc` and build clean.

- 2026-12-15: **How to Be Interviewed PDF rebranded** (Jonathan's request) and swapped in at `public/downloads/How-to-Be-Interviewed.pdf` (same address, 7.6 MB down to about 2 MB). A4, 8 pages, matching the Content Tool Guide. Source and `build.py` in the parent folder, `How to Be Interviewed Guide/`; the 2021 original is still `How to Be Interviewed.pdf` there. His wording kept, except typos and two unfinished phrases removed ("an eye-catching photo", "or the content only"). Stock and celebrity photos dropped. Open: the text still recommends Skype, which has closed, and mentions Twitter.

- 2026-12-15: Interview guide wording updated on Jonathan's yes: Skype is now "video calls", "twitter page" is now "social media pages". This closes the open point in the entry above.

## 2026-12-15: Interview guide photos and checklist
- Requested: Unsplash photos in the How to Be Interviewed guide, plus a printable pre-interview checklist page including "Content Tool filled out?".
- Changed: five free black and white photos (credits in `../How to Be Interviewed Guide/PHOTO-CREDITS.md`), "How do I look?" now has its own page, new checklist on page 8. Guide is 10 pages, about 1.5 MB.
- Verified: every page viewed, no overruns, existing wording unchanged against the previous version. Not checked: download from a signed-in participant account.
