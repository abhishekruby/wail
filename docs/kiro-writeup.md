# How Kiro built HUSH (write-up draft)

Fill this in as you build. Judges look for each of these. Add screenshots to `docs/img/`. Sections marked *(after Dec 1)* are filled with real results once the hackathon credits arrive.

## Our AI development strategy

Three AI tools, each with one job, and tests as the referee between them:

| Tool | Job | Why |
| --- | --- | --- |
| **Kiro** (IDE and CLI) | Builds every line of product code in `src/`, from specs, guided by steering | Judges score Kiro; specs give every requirement an ID and a property test |
| **Claude Code** | Plans, reviews every Kiro spec stage and task, runs tests, builds throwaway prototypes in `spikes/` | A second model catches what the first one misses |
| **Gemini (Antigravity)** | Research and outside reviews in `docs/research/` | An independent view of the plan |

The rules that made it work:
1. **Prototype for fun, spec for correctness.** We vibe-coded the game feel fast in `spikes/feel.html` to answer "is it fun?", then wrote what we learned into EARS requirements for Kiro to answer "is it correct?".
2. **Trace every requirement to a property test.** Each test file is named after its requirement (`tests/<area>/<REQ-ID>.<name>.prop.test.ts`), so a failing test points straight at the requirement it breaks.
3. **Least privilege.** In the CLI, Kiro may only read and write files (`--trust-tools=fs_read,fs_write`); it never runs shell commands. Every change is type-checked, tested and reviewed before commit.
4. **Pick the model per job.** Cheap models for pure logic, stronger ones for UI (see the HUSH prompt pack, `docs/kiro-prompts-hush.md`).
5. **Trust tests, not reports.** Twice Kiro reported a fix it had not saved. Review and tests caught both, and Kiro now quotes the changed lines after every task.

## Kiro surfaces used and how they differed

- **Steering update (Nov 26):** when the product changed to Séance, Kiro rewrote `.kiro/steering/product.md` itself (prompt 6), so every later spec starts from the new product.

- **Kiro IDE:** used to create spec 02 (packet protocol) in Spec mode: requirements → design → tasks, with two review rounds that changed the requirements (late-joiner buffering, CRC-before-whitening order) and the design (`resaltFrame` so every broadcast repeat gets a new salt; reassembler lifecycle after success and CRC failure). Planning one spec cost about 13 credits on the default model.
- **Kiro CLI (3.6.0, later 3.6.2):** used for everything after that: executing spec tasks (`kiro-cli chat --no-interactive --trust-tools=fs_read,fs_write`) and creating spec 03 in spec mode (`--mode spec`). We picked `claude-haiku-4.5` (0.40× credits) per run with `--model`; a task cost about 0.5 credits and planning spec 03 cost about 4, roughly a third of spec 02 in the IDE. Limiting trusted tools to file read/write meant Kiro never ran shell commands; every change was then type-checked, tested and reviewed before commit. The CLI and IDE share the same account, specs and steering.
- **How they differed:** the IDE is better for the first spec of a project (approval buttons, visible diffs); the CLI made the build loop scriptable and cheap enough to fit inside the free plan while waiting for hackathon credits.

## Spec-driven development vs vibe coding

| Spec | What Kiro generated | What we changed in review | Vibe-coded parts and why |
| --- | --- | --- | --- |
| `02-packet-protocol` (IDE, Nov 25) | 9 requirements with 47 EARS acceptance criteria, a design, 12 tasks; 11 property-test files | Two review rounds: buffer frames that arrive before the manifest (late joiners); CRC-16 computed before whitening; `resaltFrame` so every broadcast repeat gets a new salt; what the reassembler does after success and after a CRC failure | None in `src/` |
| `03-crypto` (CLI, Nov 25) | 9 requirements with 48 criteria, 9 tasks; 4 property-test files | Prompted for 310,000 PBKDF2 iterations with a test-only override so the suite stays fast; Kiro kept both | None |
| `01-modem-core` (CLI, Nov 25) | 8 requirements with 27 criteria, 6 tasks; modem round-trip, multi-block feed and noise tests | Review found that ggwave decodes only when fed exactly 1,024 samples per call (`docs/field-tests.md`); the design now buffers into exact chunks. Later the round-trip property was changed to match the resalt design (see the PBT table) | None |
| `10-game` (CLI, Nov 26) | 4 requirements (roles, clues, banish, winner), 8 tasks; 3 property-test files | The clue-order tell found in review (see G2 below) | None |

**Dec 2, with the hackathon credits (Kiro CLI, Sonnet 4.5):** specs `04-hush-app` (app shell, 30 tasks), `07-haunted-table` (3D table, 17 tasks) and `06-play-alone` were planned and built in parallel, each in its own folder so the agents never touched the same files. Every spec went back to Kiro once before building; every build was type-checked, tested and play-tested in a browser before commit.

| Where | What review caught | How |
| --- | --- | --- |
| Spec 04 plan | Absolute `/` URLs that break on GitHub Pages (`/wail/`); icons that did not exist; plain error lines where a judge asked for funny ones; `as const` + `typeof en` would have forced the Hindi strings to equal the English ones | Reading the spec against the repo and the deploy target |
| Spec 06 plan | The human player could not speak or curse; real 35 s timers in tests; untyped `any` events; the Curse mixed at half volume (our simulation showed only 3 of 10 decodes blocked at −10 dB, 10 of 10 at equal loudness) | Reading the spec against doc 12 and `spikes/curse-sim.ts` |
| Table build | The low-power check counted 120 frames instead of 3 seconds (a 30 FPS phone switched late); then a float sum of 90 × 1/30 = 2.9999 s; and two of Kiro's own property tests contradicted each other | fast-check found all three in the first run |
| App shell build | Kiro reported done, but a `.ts` file held JSX; the parse error hid 6 more type errors in the table | `npm run typecheck`; lesson: run the type check after every agent, not only the tests |
| Browser play-test | The logo became "हश" in Hindi; letter-spacing broke Devanagari apart; settings switches were invisible to screen readers | Clicking through the built app |
| Play alone controller | A crash when the human is voted out; Possessed bots never cursed; half the Ghost events missing; timers divided by 8 twice (64× in fast mode); vote ties always went to the lowest seat | Reading the code against doc 12 |
| Play alone test | The Ghost's message was sent once instead of 3 salted passes, so a longer message (Double clue) sometimes never arrived | Kiro's own integration test failed; the fix is the same rule the protocol steering states |
| Multiplayer specs (03, 10, 05) | Planned in parallel, they used two different key-exchange APIs and two different "hush" definitions; spec 10's update had replaced its 18 finished tasks | Reading the three specs side by side; spec 03's API made the standard, spec 10's history restored from git |
| Multiplayer session | The Ghost chose clear or foggy clues from each player's challenge result, but challenges run on each player's phone and nothing sends results back | Following the data flow end to end; each sealed box now holds both clues and the phone picks |
| Multiplayer night (in-memory room) | Phones heard the first message and silently dropped every later one: the game RNG returns a float, the frame splitter expects a byte, so `rng() & 0xff` gave every message ID 0 and the replay guard discarded them as repeats | Tracing every event of a simulated night (Ghost + 4 phones mixed in memory); no unit test could see it because each part was right on its own |
| Live explainer | Tapping "Hear the Ghost" turned the page white: a canvas sized from its own width grew to 33 million px; the real cause was an edit that split a CSS rule in two, so the browser dropped every rule after it | Measuring the element chain in the browser, then reading the CSS |
| Multiplayer build | Broadcast produced `Int16Array` while the modem plays `Float32Array`; errors became unhandled rejections; cancel could not stop the first frame; `dispose()` missing; a cross-talk property test took 101 s and timed out | Type check, reading the code, and timing the suite |
| PWA update (Dec 2) | Kiro's first fix used `autoUpdate`, which never calls `onNeedRefresh`, so the "never reload mid-game" guard was dead code | Building two versions locally and watching a cached v1 page reload into v2 |
| Judge-view play-test (Dec 2) | The 3D table never appeared: the loading screen (task 30) replaced the tree that holds the table's container, so `createTable` got `null`. Live for a day; no test renders the UI | Playing the deployed game fresh, as a judge would |
| Clue size (Dec 2) | Measured with the real modem: each clue box was sealed JSON, so one clue broadcast took 97 s for 5 phones and 156 s for 8. Every round. Kiro planned 2-byte clues (spec 10 task 33): now 40 s and 56 s | A throwaway measurement test against `GgwaveModem` |
| Play alone curse (Dec 3) | A bot's curse noise was mixed into the human's decode even when the human did not sit next to the curser: in a 25-game trace, 9 of 34 clue rounds were lost for no reason. Then a human curse never marked anyone cursed | Tracing every `clue-ready` over seeded games |
| Encryption (Dec 3) | While fixing a type error, Kiro changed `ivFor` to write round and seat into a copy of the buffer, so every IV would have been the same (AES-GCM IV reuse) | Kiro's own property test P9d (unique IVs) failed; the change was reverted |
| Icons (Dec 3) | Kiro's hand-drawn SVG icons were not recognisable (a candle like a pen, settings like an asterisk) and the size prop was ignored; the settings icon was black on black | Drawing every icon on one sheet in the browser; Kiro redrew them from Lucide (ISC) reference files |
| HUSH overlay (Dec 3) | The frame chips never rendered (no listener for `frame-heard`), the sealed boxes arrived after the overlay closed, and the spectrogram plotted 0–24 kHz upside down as one block | Headless Chrome with WebGL, screenshots during the broadcast |

**Spec-driven vs vibe coding, in our experience:** vibe coding was faster for finding what is fun (the prototype went through 5 versions in 3 days). But the bugs that would have broken the game for real players were caught only because the specs forced property tests: the signed CRC-32, the salt ggwave never decodes, and the clue order that gave away the answer. None of them shows up when you click through a demo.

## Steering docs and what worked

Six steering files, split by when Kiro needs them:

| File | Inclusion | Holds |
| --- | --- | --- |
| `product.md` | always | what HUSH is, who it is for, what matters most, in order |
| `tech.md` | always | stack, banned patterns, and **measured facts about ggwave** |
| `structure.md` | always | folders, layer rules (UI → app → pipeline/protocol → modem → audio), test naming |
| `protocol.md` | when editing `src/protocol`, `src/pipeline` or their tests | frame format, sizes, CRC order, salt rules |
| `audio-dsp.md` | when editing `src/audio` or `src/modem` | mic settings, AudioWorklet, sample rates |
| `haunted-ui.md` | when editing `src/ui` | colours, fonts, contrast, calm mode, the Ghost as guide |

**What made the biggest difference:** putting lab measurements in steering, not opinions. `tech.md` says ggwave cuts payloads over 140 bytes without an error, can return wrong bytes with no error, and returns views into WASM memory that must be copied. Kiro never had to guess these. For example, it wrote the "copy every output out of WASM memory" rule into the modem's own design and code comments (`src/modem/ggwave-modem.ts`).

**Second biggest:** file-match inclusion. Protocol rules load only when Kiro touches protocol code, which keeps every run's context small and cheap.

**Steering follows the product.** When the game changed (Séance on Nov 26, and again for HUSH in prompt H1), we asked Kiro to rewrite the steering itself first, so every later spec starts from the new product.

## Agent hooks and what they automated

**How the hooks were made (Dec 2):** Kiro CLI wrote all 5 IDE hooks and the `hush-builder` CLI agent from one prompt. Its first IDE hook files used a schema the IDE rejects (`version` as a number, `when.fileEdited` instead of `when.type`, `then` as a list). We read the real schema from the installed Kiro IDE's own validator, gave it to Kiro, and Kiro rewrote all 5 files; a script then checked each against the validator's rules. The CLI agent's stop hooks also used an old format; Claude Code changed them to the current `{name, trigger, action}` list from the Kiro docs, and `kiro-cli agent validate` passed. Lesson: check generated config against the tool that reads it.

The CLI builder agent (`.kiro/agents/hush-builder.json`) runs typecheck and the test suite every time Kiro stops, so each build task ends with its own results.

| Hook | Trigger | What it caught or saved |
| --- | --- | --- |
| `typecheck-on-stop` (CLI agent `hush-builder`) | every Kiro CLI build stops | Runs `npm run typecheck`; Kiro's own summary then ends with real compiler output. It is why "done" claims with broken code (a variable declared twice, a missing field) were visible before review |
| `tests-on-stop` (CLI agent `hush-builder`) | every Kiro CLI build stops | Runs the full Vitest suite. Seen running on Dec 3 (`npx vitest run --reporter=dot \| tail -15` started by the agent). It also exposed the WASM memory leak: the suite it starts after each build grew past 3 GB until the modem fix |
| Protocol tests on save | save in `src/protocol`, `src/pipeline`, `src/game` (IDE) | Not triggered: after Nov 25 all builds ran in the CLI, where IDE save hooks do not fire. The CLI stop hooks above cover the same checks |
| Typecheck on save | save in `src/**/*.ts` (IDE) | Same as above |
| Write-up sync | change in `.kiro/specs/` (IDE, manual) | Not used; the write-up was kept by hand from each review |
| Hindi sync | save of `src/ui/i18n/en.ts` (IDE) | Not triggered in the CLI; instead every build prompt asks for natural Hindi next to each English string, and the R37 property test fails when a key is missing in `hi.ts` (it caught empty emoji fields on Dec 3) |

## Custom agent

`protocol-auditor` (`.kiro/agents/protocol-auditor.json`), created Nov 27 with `kiro-cli agent create` and validated with `kiro-cli agent validate`. Read-only (`fs_read` only) reviewer that loads the protocol, tech and audio steering files and checks changes in `src/protocol`, `src/modem`, `src/pipeline` and `src/game` against nine rules (frame size limits, CRC-16 then CRC-32 before use, a new salt per repeat, constants in one file, no browser APIs in pure layers, `>>> 0` on 32-bit reads, decoders that never throw, clue rules, property tests).

Run on Dec 3 (Kiro CLI, `--agent protocol-auditor`, Sonnet 4.5) over the whole engine plus the new compact clue box (`encodeClueBox`/`decodeClueBox`, `makeClueBox`): all nine rules passed, each with file and line evidence (for example `decodeClueBox` returns `{ ok: false }` on malformed bytes, `manifest.ts` reads the CRC-32 with `>>> 0`). It did not catch the `ivFor` regression above because that change was reverted before the run; the property test P9d caught it. Lesson: the auditor checks rules, the property tests check behaviour; we needed both.

## MCP servers and what they enabled

Configured in `.kiro/settings/mcp.json`, with pinned versions: **Context7** (`@upstash/context7-mcp@4.7.3`), for current library docs, and **Playwright** (`@playwright/mcp@0.0.86`), so Kiro can drive a real browser. Planned uses: Context7 to check every three.js 0.170 API in spec `07-haunted-table`, and Playwright for Kiro to play a full Play alone game and screenshot each step. Results go here.

## Property-based testing and what it caught

Before development (Nov 20, planning, fast-check in Vitest): a property test of ggwave itself found that it can return wrong bytes with no error, for example `[0, 80]` decoded as `[0, 0]`, and 33 zero bytes decoded wrong every time at fastest speed. This shaped the protocol: whitening with a per-repeat salt, CRC-16 per frame, 12-byte minimum frame. Details in `docs/field-tests.md`.

During development (Kiro):

| Property | Failure Kiro found | Shrunk input | Fix |
| --- | --- | --- | --- |
| P10 manifest round-trip (`tests/protocol/R8.manifest-round-trip.prop.test.ts`, Nov 25) | `parseManifest` read the 32-bit CRC with `<< 24`, which JavaScript turns into a signed number. About half of all real CRC-32 values have the top bit set, so the receiver would have rejected roughly every second message as corrupt. Failed after 2 runs. | `crc32: 2147483648` (2³¹), shrunk 24 times | `decodeU32LE(...) >>> 0` in `src/protocol/manifest.ts` |
| Modem round-trip (`tests/modem/R2.ggwave-round-trip.prop.test.ts`, Nov 26) | Failed at random: real ggwave never decodes some whitened frames on one particular salt (2 of 256 salts at NORMAL for one body). The test demanded first-try decode; the product resalts every repeat | body `[239,213,1,114,169,202,32,200,168,219]`, salt 38 | Kiro CLI rewrote the property to "one of 3 salts decodes, never wrong bytes" and added a regression test; Claude Code then tightened the byte check (frames decoded during trailing silence and length mismatches now count) |
| G2 omen clues (`tests/game/R23.true-clues.prop.test.ts`, Nov 26) | In a true clue "one of candles X, Y is possessed" the Possessed candle was always X, so the order gave the answer away (false clues were always ascending, a second tell). Spotted in review; the property `a < b` then failed on the unfixed code because Kiro had reported the fix without saving it | `[4, 0, 16773836]`: clue a = 2, b = 0 | Kiro re-sent with exact instructions: one `oneOf()` helper orders every pair |

## Kiro powers and third-party tools *(after Dec 1)*

## Work done outside Kiro (disclosure)

Before Kiro credits arrived (Nov 20, 2026): planning docs in `docs/planning/`, first drafts of `.kiro/steering/`, the lab baseline test, the kill-test spike, and two research pieces in `docs/research/` (a phone-codec simulation and an outside review of the plan) were prepared with Claude and Gemini (Antigravity). None of it is product code. Everything in `src/` is built through Kiro specs; any exception is listed here.

- Nov 26: Claude Code fixed two test-harness bugs in Kiro's `tests/game/R23.true-clues.prop.test.ts` (an `await` and `require()` inside a non-async test helper, and a helper that could end the game before checking clues). No change to `src/`.
- Nov 26: Claude Code built `spikes/feel.html` and `spikes/feel.ts`, a one-device feel prototype of the game, now HUSH v3 (3D table in three.js, clue challenges, bots, voting, XP; plus `spikes/hush-clues.ts`, `hush-bots.ts`, `hush-challenges.ts`, and from v4 `hush-scene.ts` (first-person table, hooded figures, bloom) and `hush-audio.ts`), a design reference for specs 08 and 10. It reuses Kiro's game rules and modem but is not product code; Kiro builds the real screens from it.
- Nov 28: Claude Code wrote `examples/hello-sound.test.ts` (a runnable "use the engine in your app" example that calls Kiro's `src/protocol` and `src/modem` only), `spikes/curse-sim.ts` (jamming simulation for the Curse design), the HUSH icons in `public/icons/`, and rewrote `README.md` for HUSH. No change to `src/`.
- Dec 2: Claude Code made the share image `public/og.png` (rendered from an HTML page with headless Chrome) and saved Lucide reference icons (ISC licence) in `docs/assets/lucide/` for Kiro to copy paths from.
- Dec 3: Claude Code changed one assertion in Kiro's `tests/modem/ggwave-module-cache.test.ts` (count modules in the pool, not new loads; the earlier test in the file leaves a module loaded) after Kiro twice kept the order-dependent version, and set `maxWorkers: 2` for Vitest in `vite.config.ts` so the suite fits in a 7.4 GB laptop. Claude Code also restored `src/pipeline/keyx.ts` from git after a Kiro edit broke IV uniqueness. No other change to `src/`.
- Dec 3 (evening): Claude Code installed the three OFL font packages for spec 11 (`@fontsource/im-fell-english-sc`, `im-fell-english`, `cormorant-garamond`) and removed one line from Kiro's `tests/app/play-alone-night.test.ts` (a `controller.removeListener` call to a method the controller does not have, which crashed the test worker; `dispose()` on the next line already stops the game). No change to `src/`.
- Dec 4: a Kiro spec 13 batch (vote tally) inserted a new block into the middle of the vote-highlighting `useEffect` in `src/ui/PlayAlone.tsx`, cutting off 17 lines and breaking the parse. Claude Code restored those 17 lines verbatim from the previous commit; Kiro fixed its remaining type errors itself.
- Dec 4: two Kiro ritual-polish batches replaced the new ritual components at the top of `src/ui/ChallengeScreen.tsx` but left the old copies at the bottom (an orphaned SigilPlay body, duplicate helpers, and second `LyingCandlePlay` and `WispsPlay` functions), so the file did not parse. Claude Code deleted that stale block (lines 1374-1966, nothing new in it) and added the one missing `name` prop to the multiplayer `<RevealScreen>` in `src/ui/PlayerScreen.tsx` that Kiro's reveal change required. Later the same day Claude Code removed one stray `});` at the end of Kiro's `tests/game/ranks.test.ts` (a block appended after the outer `describe` had closed) so the file parsed; the tests themselves are Kiro's.
- Dec 5: Claude Code made the demo video outside Kiro (`video/`): the script (`script.json`), AI voice-over lines (Microsoft neural voices via edge-tts), a motion-graphics composition (`comp.html`) rendered frame by frame with headless Chrome, a soundtrack (`mix.py`: synthesized drone and effects plus the game's own ggwave scream from `sfx.cjs`), and a capture bot (`capture.mjs`) that plays Play alone and screenshots the real app. Every app screen in the video is a real capture; the character scenes are labelled as a dramatisation. No change to `src/`; the two UI bugs the capture exposed (clipped POSSESSED, pale clue text) were fixed by Kiro.
