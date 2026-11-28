# 13 · Gap analysis: what stops HUSH from winning (Nov 28, 2026)

Sources: the official rules (read Nov 28 at kiroween.devpost.com/rules), the two Devpost judge emails (Nov 23, Nov 26), last year's winners (kiroween-2025.devpost.com), and an audit of this repo at commit f1c64db.

## 1. The bar

**How we are scored.** Stage One is pass/fail: does the project fit the theme and really use Kiro? "Insufficient use of Kiro will result in disqualification." Stage Two has five criteria, 10 points each:

| Criterion | What the rules actually ask |
| --- | --- |
| Potential Impact | A credible case for a real problem and a real audience. Is it useful, intuitive and accessible? "Would someone actually use this?" |
| Technological Implementation | How thoroughly and skilfully Kiro is used. A thoughtful AI strategy, a variety of Kiro tools, deep understanding, experimentation. |
| Design | A complete, coherent product, "not just a technical proof of concept". Intuitive, polished, intentional. |
| Innovation | A creative, new concept that differs from existing ones. Unusual technologies combined in a unique way. |
| Presentation | The video shows it working end to end. The pitch says what problem it solves, for whom, and why it matters. Creative and memorable. |

**What last year's winners did.**

| Winner | Why it won |
| --- | --- |
| **InteractionKit**, 1st overall | A template that makes Kiro better for everyone else: hooks that wire up a new gesture automatically, steering, Context7 MCP, and two apps built on top. It outlives the hackathon. |
| **Faxi**, Best Resurrection | Fax machines for offline seniors in Japan. It solves a real problem for a named audience, and it is live: judges can send a real fax and get one back. It had 16 specs, 4 hooks and 2 custom MCP servers, each described with what it did. |

Both had a working product judges could try, a one-line problem, and a Kiro write-up that lists every surface and what it caught or saved.

## 2. Scorecard

These are honest scores if we submitted today, next to what is reachable by Dec 4.

| Criterion | Today | Reachable | Main reason for today's score |
| --- | --- | --- | --- |
| Impact | 3 | 8 | A party game with no stated problem. No real players yet. Multiplayer over sound is not proven at table distance. |
| Tech (Kiro) | 5 | 9 | Specs and property tests are strong. But there are no hooks and no Powers, MCP use is not shown, the agent has never run, and Kiro has not built the game UI. |
| Design | 1 | 8 | The live product is a placeholder ("WAIL · Environment works"). The whole game lives in `spikes/`, which we ourselves call "not product code". |
| Innovation | 7 | 9 | Strong idea: one sound, heard by everyone, carries a different secret for each phone. Nothing shows it yet. |
| Presentation | 0 | 8 | There is no video, no HUSH description, no screenshots and no cover yet. |

## 3. Showstoppers (each one alone can lose the hackathon)

| # | Gap | Evidence | Fix | Who |
| --- | --- | --- | --- | --- |
| S1 | **No product in `src/`.** | `src/main.tsx` shows a placeholder. HUSH exists only in `spikes/feel.*` and `hush-*.ts` (about 2,000 lines, written by Claude Code). | Kiro builds the real game in `src/` from specs, using the prototype as a design reference only. Copying the spikes into `src/` would break our Kiro-only rule and risk disqualification. | Kiro (credits) |
| S2 | **Steering describes a different product.** | `product.md` says "Wail: Séance". `haunted-ui.md` asks for a green phosphor terminal in IBM Plex Mono, but HUSH uses Cinzel, a 3D candlelit table and bloom. | First Kiro prompt on Dec 1: Kiro rewrites `product.md` and `haunted-ui.md` from doc 12 (it did the same for Séance in prompt 6, so this also counts as Kiro usage). If we skip this, Kiro will build the wrong look. | Kiro (cheap) |
| S3 | **Sound may not reach the table.** | Your own phone test (Samsung, iQOO): messages arrived only at hand distance. The kill test and field-test tables in `docs/field-tests.md` are still empty. | Measure today. It is free and needs no credits. If 1 m fails at full volume, change the design so the limit becomes a ritual: **"Place your phones in a circle around the Ghost."** Phones lie about 20 to 30 cm from it, like a séance circle, and the Ghost speaks to all of them from there. Joining already works at arm's length. | Abhishek + Claude |
| S4 | **No live URL.** | Nothing is deployed. The rules require "a URL to your functional application". | Deploy to Vercel (or GitHub Pages) as soon as Kiro's first screen lands. Then redeploy on every push. | Claude |
| S5 | **Credits are 4,000, not 50, but they arrive late.** | The rules say "one-time allotment of 4,000 Kiro credits", reviewed within 48 business hours. The code is expected Dec 1 or 2 and must be redeemed by Dec 4. | Have every Kiro prompt written and reviewed **before** Dec 1, so build time goes into building. Use the 50 free credits on Dec 1 for steering and specs (CLI + Haiku), and the 4,000 for the UI. Move our own deadline from Dec 3 to **Dec 4, 11 PM IST** (the official deadline is Dec 5, 3:30 AM IST). | Claude (prompts), Abhishek (redeem) |

## 4. Gaps by criterion

### Potential Impact (3 → 8)

1. **State a real problem in one line.** Party games today (Jackbox, Among Us, Werewolf apps) need Wi-Fi or data, a shared TV, an install or an account. At a camp, in a village, on a train, during a power cut, or with a grandparent's basic phone, they fail. HUSH needs one link that loads once and then works fully offline, with no accounts. The phones become private role cards, and the game stays face to face. Put this line at the top of README, Devpost and the video.
2. **Name the audience.** Friends and families in one room, school and college groups, scout camps, travellers. Add one checked fact about low connectivity: offline gatherings in India, or mobile data cost. Keep the source in `docs/research/`.
3. **Prove people use it (the biggest single gain).** Play 2 real games with friends or family before Dec 3. Record one short quote and the score ("5 players, 3 nights, the Possessed won once"). Faxi won because it was real. This is also our video footage.
4. **Accessibility, said plainly.** Everything the Ghost says also appears as text, plus vibration and calm mode (no flashing). Players who are hard of hearing still play, because the phones do the listening. Add basic screen-reader labels to buttons.
5. **Outlives the hackathon (this is what InteractionKit did).** Ship the sound engine as a reusable kit:
   - a "Use it in your app" README section with a 10-line example
   - the in-app explainer "How does the Ghost talk?" (R34)
   - a **Kiro Power or steering pack for data-over-sound**, so other builders can ask Kiro to "send this over sound" and get our frame rules, CRC checks and tests

### Technological Implementation (5 → 9)

| Gap | Fix | Cost |
| --- | --- | --- |
| No hooks (`.kiro/hooks/` does not exist) | Create the 4 hooks in the Kiro IDE (steps already given). Then save a file and screenshot each hook firing. | Free, 15 min |
| No Kiro Powers (named in the rules) | Install one Power in the Kiro IDE that fits our stack (testing, accessibility or web performance), use it once on the UI, and write down what it changed. Stretch goal: package our steering and tests as a data-over-sound Power. | Low |
| MCP configured but never shown | Context7 and Playwright are in `.kiro/settings/mcp.json`. Have Kiro use Playwright MCP to play one full solo game and screenshot each step, and Context7 to check three.js usage. Log both in the write-up. | Low |
| Custom agent never run | Run `protocol-auditor` after the multiplayer specs. Log every finding (file:line → fix). | Low |
| Game UI not built by Kiro | Write new specs: `04-hush-ui` (screens and flow), `05-play-alone` (bots, challenges, clue engine R28–R29, dawn R30), `06-ghost-voice` (R33 errors), `07-multiplayer` (join key exchange, broadcast, per-player boxes). Then Kiro builds them task by task. | Most of the 4,000 credits |
| Kiro Crew app `wail-nightwatch` does not exist | It is still named in doc 10, the blog outline and the video script. **Drop it**: it is worth $1,000 and only for the top 50, and time is better spent on S1. Remove every mention. | Free |
| Kiro Web not tried | If the account has it, run one small task there and compare it with the IDE and CLI in the write-up (the rules ask "how did they differ"). | Low |
| Write-up sections empty | Spec vs vibe-coding table, steering strategy, hooks, MCP and Powers are blank in `docs/kiro-writeup.md`. Fill each with real numbers: credits per spec, which model, what each tool caught. | Claude, Dec 3 |

What we already have and should show proudly: property tests that caught 3 real bugs (signed CRC-32, a ggwave salt that never decodes, clue order giving away the answer), the IDE vs CLI cost comparison, and Kiro reporting a fix it never saved (the "Kiro surprised us" moment the judges asked for).

### Design (1 → 8)

1. **One complete loop, no dead ends.** Title → "How to play" (3 slides) → Play alone → role → challenge → clue → talk → vote → reveal → dawn/end → Play again. Plus Be the Ghost / Join for multiplayer. Every screen has one obvious next tap.
2. **Fix what you already flagged on v4:** looks, confusing, not fun, too slow. Before Kiro builds, run one 10-minute playtest with someone who has never seen HUSH. Write down where they stop or ask "what now?" and fix those spots in the design doc.
3. **Ghost-voiced errors (R33).** Judge Floor Mesters asked for exactly this. Mic blocked, sound off, nobody joined, offline first load: each gets one funny line and one button.
4. **Speed on cheap Android.** The 3D table with bloom may stutter on a budget phone. Measure FPS on your phones. Add an automatic low-power mode (no bloom, fewer particles) below 40 FPS.
5. **Offline PWA.** Installable, works in airplane mode after the first load. That is our whole pitch, so it must be true.
6. **Rebrand everything to HUSH.** Today the page title, icons, favicon, og-card, Devpost cover, GitHub description ("Send short messages…") and README (Séance) all say Wail. Keep the repo name `wail`, and explain it once in the README.

### Innovation (7 → 9)

1. Make the hero moment visible: **everyone hears the same scream, yet each phone shows a different secret.** One 2-second animation in the app (the "How does the Ghost talk?" screen) and in the video.
2. Lean into Resurrection: open with a real 1990s dial-up handshake sound that turns into the Ghost's voice. Then say "the modem died 20 years ago; we made it a ghost."
3. Keep the "Prior art" paragraph (ggwave, Chirp, Nedagram) so judges see we know the field, and say in one line why HUSH is different.

### Presentation (0 → 8)

1. **Video (under 3 min, on YouTube).** It must show the working product in the first 10 seconds. Film real friends at a real table on **Dec 2 evening**: phones lighting up at the same second, someone's face reading POSSESSED, the reveal scream. Then show Play alone on a laptop, then Kiro on screen (a spec, a hook firing, a property test shrinking the CRC bug). Captions on every line, no music we don't own. Rewrite the Séance script in doc 10 for HUSH.
2. **Devpost page passes the 30-second test.** Use the first two lines for what it is and who it is for, then a GIF. Name every Kiro feature, add Kiro to "Built With", and start the testing instructions with "On one laptop, tap Play alone."
3. **Easy bonus prizes.** Write a blog post on dev.to: 100 entries win 2,000 credits each, so we only need to publish one that says "written for Kiroween 2026". Also a social post starting with `#KiroweenHackathon26`: 5 winners, judged on original thoughts, so it should be in your own words.

## 5. Plan to Dec 4

| Day | Abhishek | Claude | Kiro |
| --- | --- | --- | --- |
| **Sat Nov 28** | Range test (S3): Ghost at full volume, phones at 0.3, 0.5, 1 and 1.5 m. Create the 4 hooks. | Run the range test with you. Write the HUSH Kiro prompts (steering refresh plus specs 04–07). Remove Crew mentions. Fix credits in doc 10. | none |
| **Sun Nov 29** | 10-minute playtest of v4 with a new person. | Fold the playtest fixes into doc 12. Final review of the prompts. Vercel project set up with the placeholder. | none |
| **Mon Nov 30** | Install and try one Kiro Power. Line up friends for filming on Dec 2. | HUSH branding assets (icon, cover, og-card), README rewrite, video script. | none |
| **Tue Dec 1** | Redeem the credit code the moment it arrives. | Review every Kiro output and test it. Deploy. | Steering refresh, then specs 04 and 05 on the 50 free credits. |
| **Wed Dec 2** | Evening: real game night, filmed. | Phone testing, auditor runs, write-up. | Build specs 04–06 (4,000 credits). |
| **Thu Dec 3** | Record the voice-over, post on social. | Edit the video, write the Devpost text and the blog. | Build spec 07 (multiplayer), fixes. |
| **Fri Dec 4** | Submit by 11 PM IST. | Final checklist (doc 10). | Last fixes only. |

**If the 4,000 credits do not arrive by Dec 2 noon:** Kiro builds Play alone only (spec 05 plus a minimal 04) on the free credits. Multiplayer stays a working demo page in `spikes/`, honestly labelled. The video still shows the real-room game from that page.

## 6. Questions for Abhishek

1. Did you register for **Kiroween 2025**? If yes, we can claim "Best Ghost of Kiroween Past" ($2,000, and few people qualify).
2. Are you currently a **student**? If yes, "Best Student Project" (1-year Kiro Pro Max) is open to us.
3. Who can play and be filmed on Dec 2 (4 or more people)?
