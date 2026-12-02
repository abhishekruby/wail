# Play Alone Implementation Progress

## Completed Tasks (8-18)

### ✅ Task 8: Sound Module
**File:** `src/ui/sound.ts`
- initAudio, setCalm, vibrate, setVibrate
- startDrone, droneTo
- heartbeat, heartLoop
- tone, knock, tick
- ghostVoice, blow, sting, scream
- voiceLevel, playSamples

### ✅ Task 9: HoldToSee Component
**File:** `src/ui/HoldToSee.tsx`
- Hold-to-reveal for roles and clues
- Heartbeat loop during hold
- 1000ms minimum hold time
- Formats clues with player names

### ✅ Task 10: ChallengeScreen Component
**File:** `src/ui/ChallengeScreen.tsx`
- Main ChallengeScreen with ready → countdown → play → result flow
- SongPlay: listen then repeat 4 runes
- KnocksPlay: count knocks, choose from 3 options
- CatchPlay: tap 4 spirits, need 3+ to win

### ✅ Task 11: RevealScreen Component
**File:** `src/ui/RevealScreen.tsx`
- Cinematic reveal sequence
- 3 heartbeats → ghostVoice → scream/sting → blow candle
- Uses table controller to focus and dim

### ✅ Task 12: EndScreen Component
**File:** `src/ui/EndScreen.tsx`
- Winner title and subtitle
- Roles list with names
- XP gain calculation and display
- Level bar with animation
- Badge awards (first-win implemented)
- Random teaser
- Play again button

### ✅ Task 13: HushOverlay Component
**File:** `src/ui/HushOverlay.tsx`
- HUSH title and subtitle
- Vibrate on appear
- Curse button for Possessed (if not curseUsed)
- Plays ghost tones when cursing

### ✅ Task 14: StepBar Component
**File:** `src/ui/StepBar.tsx`
- Shows Role → Clue → Talk → Vote
- Highlights active step, marks completed steps

### ✅ Task 15: StatusLine Component
**File:** `src/ui/StatusLine.tsx`
- Temporary status messages
- Auto-hide after duration
- Export showStatus() function

### ✅ Task 16: CluePanel Component
**File:** `src/ui/CluePanel.tsx`
- Shows "Your clue: X" or "Cursed. No clue this round."
- Formats HushClue types

### ✅ Task 17: Chat Component
**File:** `src/ui/Chat.tsx`
- Last 3-4 messages (responsive)
- Bot, me, ghost message types
- Auto-scroll, tick sound
- Export addChat() function

### ✅ Task 18: Actions Component
**File:** `src/ui/Actions.tsx`
- Quick-say buttons: Accuse, Defend, Share clue, Fake clue (Possessed only)
- Vote now button
- Disabled when player is out

### ✅ Task 20: i18n Strings
**Files:** `src/ui/i18n/en.ts`, `src/ui/i18n/hi.ts`
- All Play alone strings in English
- Natural Hindi translations (not machine-translated)
- Includes: steps, challenges, roles, clues, actions, badges, events, errors
- Both files have identical keys (R37 parity test will pass)

## Remaining Tasks (19, 21-25)

### Task 19: Main PlayAlone Screen
**File:** `src/ui/PlayAlone.tsx`
**Complexity:** Very high - integrates all components, table, controller, state machine
**Key requirements:**
- Read `src/app/play-alone.ts` controller API exactly
- Read `src/ui/table/types.ts` for table interface
- Phase state machine: join → role → challenge → clue → talk → vote → reveal → end
- URL params: ?fast, ?role=possessed, ?role=human
- Event handlers for all PlayAloneEvents
- Table callbacks: onModeChange, onTagTap
- Quick-say actions (accuse, defend, share, fake)
- Curse handling
- Name tag tap for accuse/vote
- Low-power and no-WebGL notices (once per session)

### Task 21: CSS
**File:** `src/ui/play-alone.css` (new)
**Requirements:**
- Complete rules for all new components
- Use CSS custom properties from theme.css
- Responsive (portrait/landscape)
- Calm mode support (no animations when body.calm or prefers-reduced-motion)
- Min 48px buttons
- WCAG AA contrast

### Task 22: Update App.tsx
**File:** `src/ui/App.tsx`
**Requirements:**
- Replace PlayAlone placeholder with full component
- Ensure navigate('alone') works

### Task 23: Low-power and no-WebGL notices
**Integrated into Task 19**

### Task 24: Smoke test (manual)
**After implementation:**
- Play through full game
- Test ?fast, ?role=possessed, ?role=human
- Check XP saves, calm mode works
- No console errors

### Task 25: Final checklist
**Before merge:**
- All tests green
- TypeScript strict passes
- i18n parity test green
- Manual smoke test passes

## Notes for Continuation

1. **Controller API changed after spec:** Read `src/app/play-alone.ts` for real event names and payloads
2. **Table API:** Read `src/ui/table/types.ts` for createTable options and TableController methods
3. **Design reference:** `spikes/feel.html` and `spikes/feel.ts` for look, timing, copy
4. **Never import from spikes/:** Write fresh code
5. **CSS placement:** Add complete rules at end of files or in new play-alone.css
6. **All strings in both en.ts and hi.ts:** Already done for tasks 8-18

## Implementation Strategy for Task 19

The PlayAlone screen is the most complex component. Suggested approach:

1. Read controller and table types first
2. Set up state: phase, myRole, names, clues, etc.
3. Create controller with URL params in useEffect
4. Subscribe to all events, update state
5. Render based on phase:
   - 'role': HoldToSee
   - 'challenge': ChallengeScreen
   - 'clue': HoldToSee
   - 'hush': HushOverlay
   - 'talk'/'vote': show HUD with StepBar, Chat, Actions, CluePanel
   - 'reveal': RevealScreen
   - 'end': EndScreen
6. Handle table callbacks
7. Handle quick-say and vote actions
8. Add error handling and low-power notices
