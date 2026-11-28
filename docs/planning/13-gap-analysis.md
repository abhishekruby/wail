# 13 · Gap analysis: what stops HUSH from winning (Nov 28, 2026)

**Goal: win a cash prize.** Target 10/10 in Impact, Design and Innovation first, Kiro use alongside, and Presentation last.

Sources:
- the official rules (read Nov 28 at kiroween.devpost.com/rules)
- the two Devpost judge emails (Nov 23 and Nov 26)
- last year's winners (kiroween-2025.devpost.com)
- an audit of this repo at commit f1c64db
- checked facts in `docs/research/hush-impact-facts.md`

## 1. The bar

**How we are scored.** Stage One is pass/fail: does the project fit the theme, and does it really use Kiro? "Insufficient use of Kiro will result in disqualification." Stage Two has five criteria, 10 points each:

| Criterion | What the rules actually ask |
| --- | --- |
| Potential Impact | A credible case for a real problem and a real audience. Useful, intuitive, accessible. "Would someone actually use this?" |
| Technological Implementation | How thoroughly and skilfully Kiro is used. A thoughtful AI strategy, a variety of Kiro tools, deep understanding, experimentation. |
| Design | A complete, coherent product, "not just a technical proof of concept". Intuitive, polished, intentional. |
| Innovation | A creative, new concept that differs from existing ones. Unusual technologies combined in a unique way. |
| Presentation | The video shows it working end to end. The pitch says what problem it solves, for whom, and why it matters. Creative and memorable. |

**Cash prizes we can win** (one overall or one category prize, plus any bonuses):
- 1st, 2nd or 3rd overall ($30k, $20k, $10k)
- Best Resurrection ($5k)
- Best Demo ($1k): the best Presentation score among the top 10% overall
- Best Kiro Crew App ($1k): judged only among the top 50

We are not eligible for Startup, Student or Ghost of Kiroween Past: this is Abhishek's first Kiroween, and he is a working professional.

**What last year's winners did:**
- **InteractionKit (1st overall).** A template that makes Kiro better for everyone else: hooks that wire up a new gesture automatically, steering, Context7 MCP, and two apps built on top. It outlives the hackathon.
- **Faxi (Best Resurrection).** Fax machines for offline seniors in Japan. It solves a real problem for a named audience, and it is live: judges can send a real fax and get one back. It had 16 specs, 4 hooks and 2 custom MCP servers, each described by what it did.

## 2. Scorecard

| Criterion | Today | Target | Main reason for today's score |
| --- | --- | --- | --- |
| Impact | 3 | 10 | A party game with no stated problem. Multiplayer over sound is not proven at table distance. |
| Tech (Kiro) | 5 | 10 | Specs and property tests are strong. But there are no hooks and no Powers, MCP use is not shown, the agent has never run, and Kiro has not built the game UI. |
| Design | 1 | 10 | The live product is a placeholder. The game lives only in `spikes/`. |
| Innovation | 7 | 10 | The idea is strong, but sound is only the cable, not part of the play. |
| Presentation | 0 | 10 (last) | Nothing exists yet. |

## 3. Showstoppers (each one alone can lose the hackathon)

| # | Gap | Fix | Who |
| --- | --- | --- | --- |
| S1 | **No product in `src/`.** `src/main.tsx` is a placeholder. HUSH lives only in `spikes/` (about 2,000 lines by Claude Code). | Kiro builds the real game in `src/` from specs. The prototype is a design reference only. Copying the spikes into `src/` would break our Kiro-only rule and risk disqualification. | Kiro (credits) |
| S2 | **Steering describes a different product.** `product.md` says "Wail: Séance". `haunted-ui.md` asks for a green terminal in IBM Plex Mono. | First Kiro prompt on Dec 1: Kiro rewrites `product.md` and `haunted-ui.md` from doc 12. | Kiro (cheap) |
| S3 | **Sound may not reach the table.** Abhishek's phone test worked only at hand distance. The kill test and field tests are empty. | Measure now (free). If 1 m fails at full volume, the rule becomes a ritual: "Place your phones in a circle around the Ghost," 20–30 cm away. | Abhishek + Claude |
| S4 | **No live URL.** It is required. | Deploy to Vercel as soon as Kiro's first screen lands. Redeploy on every push. | Claude |
| S5 | **Credits are 4,000, but they arrive around Dec 1–2** and must be redeemed by Dec 4. | Every Kiro prompt is written and reviewed before Dec 1. The 50 free credits go on steering and specs; the 4,000 go on the UI. Our deadline moves to **Dec 4, 11 PM IST** (the official deadline is Dec 5, 3:30 AM IST). | Claude, Abhishek |

## 4. What a 10 looks like, and how we get there

### Impact → 10

A judge gives 10 when the problem is real and checked, the audience is clear, they could use it themselves right now, and it keeps helping after the hackathon.

1. **The problem, with checked facts.** About 1 in 6 people worldwide are lonely, rising to 1 in 4 in low-income countries and 1 in 5 young people (WHO, 2025). Yet 2.2 billion people are offline, and only 58% of rural people use the internet (ITU, 2025). Almost every phone party game (Jackbox, Among Us, Werewolf apps) needs internet, an account or a shared TV. Loneliness is highest exactly where those games fail.
2. **One line:** "HUSH is a ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound, with no internet, no app and no accounts. The phones bring people together instead of pulling them apart."
3. **The audience, named.** Friends and families at gatherings, college hostels, school and youth groups, scout and trek camps, travellers. Groups with kids benefit too: no accounts and no data ever leave the room.
4. **They can use it right now.** Play alone starts in one tap on any laptop. Multiplayer needs any phone with a browser (Android and iPhone), installs as an app, and works in airplane mode after the first load.
5. **Accessible by design:**
   - every sound also appears as text, with vibration
   - calm mode (no flashing, no jump-scare)
   - large tap targets, screen-reader labels, colour-blind-safe roles
   - **Hindi + English**, kept in sync by a Kiro hook (Faxi had an auto-translate hook too)
6. **It outlives the hackathon.** Publish the sound engine as a kit: a "Use it in your app" README section with a 10-line example, the in-app explainer "How does the Ghost talk?" for learners (R34), and a **Kiro steering pack or Power for data-over-sound**, so any builder can ask Kiro to "send this over sound" and get our frame rules and tests.
7. **Proof it works.** Fill in the field-test table with real distances and success rates. Optionally, play one game at home with family (no filming), and log the date, number of players and who won.

### Design → 10

A judge gives 10 when the product is complete, they never wonder what to tap, it feels made with care, and every choice has a reason.

1. **Complete loop, every state designed.** Title → How to play (3 slides) → Play alone or Be the Ghost / Join → role → challenge → clue → talk → vote → reveal → dawn / end → Play again. Plus settings: sound, calm mode, language.
2. **The Ghost is the guide.** It narrates every step in one short line, and the step bar always shows what's next. Round 1 teaches by playing, so nobody has to read rules.
3. **Ghost-voiced errors and empty states (R33).** Mic blocked, sound off, nobody joined, offline first load: each gets one funny line and one button.
4. **"Hush" is the ritual.** When the Ghost speaks, every phone shows **HUSH** and the room goes quiet. There is a real reason: talking in the 2 to 6 kHz band can block the sound. It gives the name a meaning, and it makes the most dramatic moment of every round.
5. **Fix the v4 feedback** (looks, confusing, not fun, too slow) before Kiro builds. Run a 10-minute playtest with someone new, note every "what now?", and change doc 12.
6. **Polish:**
   - 60 FPS on a mid-range Android, with an automatic low-power mode (no bloom) below 40 FPS
   - no layout bugs from 360 px phones to desktop
   - sound design and haptics on every event
   - one type system and colour set
7. **HUSH everywhere.** Page title, icons, favicon, og-card, Devpost cover, GitHub description and README all still say Wail or Séance.

### Innovation → 10

A judge gives 10 when they have never seen it before and the unusual tech *is* the fun, not a hidden cable.

1. **One scream, a different secret on every phone.** Per-player AES-GCM boxes inside one public sound broadcast. Show it on screen as it happens: the Ghost's spectrogram, then each phone opening only its own box.
2. **Joining by sound.** Each phone chirps its public key (ECDH over the air): no codes, no QR, no Wi-Fi.
3. **New: the Curse (sound as a weapon).** Once per game, the Possessed can secretly make their own phone play ghost-like tones while the Ghost speaks. Phones near them lose that clue. Everyone hears that something interfered, but not exactly from where, so the room has to work out who sat near the gap. Nobody has done this: real-world radio jamming as a social-deduction move.
   - **Simulated Nov 28** (`spikes/curse-sim.ts`, 64 B frame, NORMAL, 10 tries per cell):
     - ghost-like tones as loud as the Ghost block the clue **10 out of 10** times
     - at one tenth of the Ghost's loudness they still block 3 in 10
     - white noise needs 10 times the Ghost's power to block half, and 30 times to block all
   - So a quiet, disguised jam works, and it hits only nearby phones. A real-room test is still needed (see `docs/field-tests.md`).
   - The rules stay fair: the jammed players see "The Ghost's words were cursed." Humans can still win with the clues of the players further away.
4. **Resurrection, told clearly.** It opens with a real 1990s dial-up handshake sound that turns into the Ghost's voice: "The modem died 20 years ago. We made it a ghost."
5. **Prior art named** (ggwave, Chirp, Nedagram), and one line on why HUSH is different.

### Technological Implementation → 10 (runs alongside)

| Gap | Fix | Cost |
| --- | --- | --- |
| No hooks | The 4 hooks in the Kiro IDE (steps given), plus a 5th that keeps the Hindi strings in sync. Screenshot each one firing. | Free / low |
| No Kiro Powers | Install one that fits the stack (testing, accessibility or web performance), use it on the UI, and write down what it changed. Stretch goal: our data-over-sound steering pack as a Power. | Low |
| MCP not shown | Playwright MCP: Kiro plays one full solo game and screenshots each step. Context7: three.js API checks. Log both. | Low |
| Custom agent never run | Run `protocol-auditor` after the multiplayer specs and log each finding. | Low |
| Game UI not built by Kiro | Specs `04-hush-ui`, `05-play-alone`, `06-ghost-voice` (R33), `07-multiplayer` (join, broadcast, per-player boxes, Curse). | Most of the 4,000 |
| Kiro Crew app missing | Not planned. Remove every mention unless the main build finishes early (it is worth $1k, top 50 only). | Free |
| Kiro Web untried | If the account has it, run one small task and compare it with the IDE and CLI. | Low |
| Write-up gaps | Fill every section with real numbers on Dec 3. | Claude |

### Presentation (last, after the product is done)

The video is **AI-made story scenes + real recordings of the app**: AI characters around a table and an AI voice-over tell the story. The rules still say the video "should include footage that shows the Project functioning on the device for which it was built", and judges score whether it shows the project "working end to end". So every scene where the app works must be a real screen recording (the phone screens, Play alone on a laptop, Kiro on screen), not AI-generated UI. Label the AI scenes as a dramatisation, and never present AI characters as real users. Use no music we don't own.

Also:
- a Devpost page that passes the 30-second test
- a dev.to blog post (credits prize, low effort)
- a social post starting with `#KiroweenHackathon26`, in Abhishek's own words

## 5. Plan to Dec 4

| Day | Abhishek | Claude | Kiro |
| --- | --- | --- | --- |
| **Sat Nov 28** | Range test (S3). Create the hooks. | Curse simulation (done). Write the HUSH Kiro prompts: steering refresh plus specs 04–07. | none |
| **Sun Nov 29** | 10-minute playtest of v4 with a new person. Real-room Curse test with 2 phones. | Fold the playtest fixes, the Hush ritual and the Curse into doc 12 (v5). Add the Curse to the prototype. Set up Vercel. | none |
| **Mon Nov 30** | Install and try one Kiro Power. | HUSH branding assets, README rewrite, the "Use it in your app" kit doc. | none |
| **Tue Dec 1** | Redeem credits the moment they arrive. | Review and test every Kiro output. Deploy. | Steering refresh, then specs 04–05 (free credits). |
| **Wed Dec 2** | Phone tests. | Auditor runs, write-up, Hindi strings review. | Build 04–06 (4,000 credits). |
| **Thu Dec 3** | Make the AI video scenes and voice-over. Record real screen footage. | Video edit plan, Devpost text, blog. | Build 07 (multiplayer + Curse), fixes. |
| **Fri Dec 4** | Social post. Submit by 11 PM IST. | Final checklist (doc 10). | Last fixes only. |

**If the 4,000 credits are late (not here by Dec 2 noon):** Kiro builds Play alone only (spec 05 plus a minimal 04) on the free credits. Multiplayer stays an honestly labelled demo page.
