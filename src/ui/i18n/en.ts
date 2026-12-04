export interface Strings {
  title: string;
  tagline: string;
  leadText: string;
  playAlone: string;
  playWithFriends: string;
  howToPlay: string;
  howDoesItWork: string;
  settings: string;
  next: string;
  back: string;
  start: string;
  skip: string;
  gotIt: string;
  sound: string;
  calmMode: string;
  language: string;
  languageToggle: string;
  hearTheGhost: string;
  worksOffline: string;
  multiplayerComingSoon: string;
  loadingGhostLine: string;
  loadingGhostSubline: string;

  // Multiplayer strings (FR3–FR5)
  beTheGhost: string;
  join: string;
  oneAtATime: string;
  begin: string;
  stop: string;
  waitingForGhost: string;
  didntHearYou: string;
  didntHearYouHint: string;
  tryAgain: string;
  tapCandleVotedOut: string;
  cursedNotification: string;
  phonesJoined: string;
  atLeast4ToBegin: string;
  callingGhost: string;
  holdNearGhost: string;
  joined: string;
  yourCandleLit: string;
  tapToWakeGhost: string;
  listening: string;

  howToPlaySlides: readonly {
    title: string;
    text: string;
  }[];

  explainerCards: readonly {
    title: string;
    text: string;
  }[];

  explainerFrameManifest: string;
  explainerFrameData: string;
  explainerFramePrefix: string;
  explainerFrameLegend: string;
  explainerDecoded: string;

  errorMicBlocked: {
    line: string;
    explanation: string;
    button: string;
  };

  errorSoundOff: {
    line: string;
    explanation: string;
    button: string;
  };

  errorNobodyJoined: {
    line: string;
    explanation: string;
    button: string;
  };

  errorOfflineFirstLoad: {
    line: string;
    explanation: string;
    button: string;
  };

  errorNoWebAudio: {
    line: string;
    explanation: string;
    button: string;
  };

  errorNoWebGL: {
    line: string;
    explanation: string;
    button: string;
  };

  stepRole: string;
  stepClue: string;
  stepTalk: string;
  stepVote: string;

  holdToSeeRole: string;
  holdToSeeClue: string;
  envelopeAddress: string; // R39: calligraphic address on envelope flap
  tapSealThreeTimes: string; // Ghost's letter (R39)
  ghostWhispers: string; // Ghost's letter card header (R39)
  iWillRemember: string; // Ghost's letter dismiss button (R39)
  roleHuman: string;
  rolePossessed: string;
  roleHumanSubtitle: string;
  rolePossessedSubtitle: string;

  challengeSongTitle: string;
  challengeSongRule: string;
  challengeKnocksTitle: string;
  challengeKnocksRule: string;
  challengeCatchTitle: string;
  challengeCatchRule: string;
  challengeReady: string;
  challengeWin: string;
  challengeLose: string;
  challengeResultWon: string; // Bug 3 fix
  challengeResultLost: string; // Bug 3 fix
  
  // R42: Ritual challenges
  ritualSpellTitle: string;
  ritualSpellRule: string;
  ritualFlameTitle: string;
  ritualFlameRule: string;
  ritualSigilTitle: string;
  ritualSigilRule: string;
  ritualSigilHint: string;
  ritualLyingTitle: string;
  ritualLyingRule: string;
  ritualWispsTitle: string;
  ritualWispsRule: string;
  
  // R44.3: Brain-game rituals
  ritualRiddleTitle: string;
  ritualRiddleRule: string;
  ritualSequenceTitle: string;
  ritualSequenceRule: string;
  
  ritualSuccess: string;
  ritualFailure: string;
  
  // R44.1: Ritual feedback lines
  ritualFeedbackSpellWon: string;
  ritualFeedbackSpellLost: (input: string, word: string) => string;
  ritualFeedbackFlameWon: string;
  ritualFeedbackFlameLost: (seconds: string, target: string) => string;
  ritualFeedbackSigilWon: string;
  ritualFeedbackSigilLost: (percent: number) => string;
  ritualFeedbackLyingWon: string;
  ritualFeedbackLyingLost: (picked: number, liar: number) => string;
  ritualFeedbackKnocksWon: string;
  ritualFeedbackKnocksLost: (count: number, actual: number) => string;
  
  // R44.3: Brain-game feedback
  ritualFeedbackRiddleWon: string;
  ritualFeedbackRiddleLost: (input: number, answer: number) => string;
  ritualFeedbackRiddleTimeout: (answer: number) => string; // G20: Timeout case
  ritualFeedbackSequenceWon: string;
  ritualFeedbackSequenceLost: (items: string, answer: string) => string;
  ritualFeedbackSequenceChose: (input: string) => string; // G19: Show what player chose
  ritualFeedbackSequenceTimeout: (items: string, answer: string) => string; // G19: Timeout case
  
  // Reward lines
  ritualRewardSharp: string;
  ritualRewardFoggy: string;
  
  ritualNearMissSpell: (correct: number, total: number) => string;
  ritualNearMissFlame: (seconds: number) => string;
  ritualNearMissSigil: (percent: number) => string;
  ritualNearMissWisps: (pale: number, target: number, red: number) => string;
  ritualNearMissSong: (correct: number, total: number) => string; // Task 21: Song near-miss
  ritualWispsScore: string; // Task 20: Wisps score display
  continueBtnLabel: string; // R43.1: Continue button
  nightN: (n: number) => string; // Task 24: Night number display

  clueYour: string;
  clueCursed: string;
  clueEmptyBlackout: string; // Bug 2 fix: empty clue reasons
  clueEmptyLost: string; // Bug 2 fix

  sayAccuse: string;
  sayDefend: string;
  sayShare: string;
  sayFake: string;
  sayVoteNow: string;

  hushTitle: string;
  hushSubtitle: string;
  curseSubtitle: string; // FR9.3: Curse feedback
  curseBtnLabel: string;
  hushMessageComplete: string; // FR11.4
  hushOpeningBox: string; // FR11.4
  
  // FR12.5: Sealed boxes display in HUSH overlay
  sealedBoxOpenedWithKey: string;
  sealedBoxOnlyName: (name: string) => string;
  sealedBoxYourClue: string;

  revealYouWere: string;
  revealHuman: string;
  revealPossessed: string;

  endWinnerLiving: string;
  endWinnerPossessed: string;
  endSubtitleDawn: string;
  endSubtitleCaught: string;
  endXpGain: string;
  endLevel: string;
  endPlayAgain: string;
  
  // FR12.6: End screen "What the Ghost told each phone" section
  endWhatGhostTold: string;
  endRoundN: (n: number) => string;
  endSeatBlackout: string;
  endSeatCursed: string;
  endClueLie: string; // Task 33 fix 2: mark false clues

  badgeFirstWin: string;
  badgeSharpEye: string;
  badgeMasterLiar: string;
  badgePerfectMemory: string;
  badgeGhostFriend: string;

  teaserMultiplayer: string;
  teaserCurse: string;
  teaserEvents: string;

  clueHuman: string;
  clueOneOf2: string;
  clueOneOf3: string;
  clueNextTo: string;
  clueSameSide: string;

  // Clue formatting with names (FR7.3)
  clueHumanName: (name: string) => string;
  clueOneOf2Names: (a: string, b: string) => string;
  clueOneOf3Names: (a: string, b: string, c: string) => string;
  clueNextToName: (name: string) => string;
  clueSameSideNames: (a: string, b: string) => string;
  clueApartNames: (a: string, b: string) => string;
  clueFarFromName: (name: string) => string;

  eventBlackout: string;
  eventTruth: string;
  eventDouble: string;
  eventSilence: string;

  errorLowPowerLine: string;
  errorLowPowerExplanation: string;

  statusYouAreOut: string;
  ghostLineRound: string;
  ghostLineChallenge: string;
  ghostLineTalk: string;
  ghostLineVote: string;
  ghostLineTie: string;

  // Bot line variety (FR7.4)
  botClaimVariants: readonly ((clueText: string) => string)[];
  botAccusePlayerVariants: readonly ((name: string) => string)[];
  botAccuseYouVariants: readonly string[];
  botTrustPlayerVariants: readonly ((name: string) => string)[];
  botTrustYouVariants: readonly string[];
  botDefendBlamePlayerVariants: readonly ((name: string) => string)[];
  botDefendBlameYouVariants: readonly string[];

  // Legacy (kept for backward compatibility)
  botClaim: (clueText: string) => string;
  botAccusePlayer: (name: string) => string;
  botAccuseYou: string;
  botTrustPlayer: (name: string) => string;
  botTrustYou: string;
  botDefendBlamePlayer: (name: string) => string;
  botDefendBlameYou: string;

  // Fix bug 6: add missing strings
  you: string;
  playerN: (n: number) => string;
  botN: (n: number) => string;
  tapNameToVote: string;
  tapNameToAccuse: string;
  tapNameToShiftBlame: string;
  tapNameToFrame: string;
  nameIsHuman: (name: string) => string;
  iThinkIts: (name: string) => string;
  imHumanLookAt: (name: string) => string;
  myClue: (clueText: string) => string;
  clueSameAnd: string;

  // Task 9: Replay hooks strings
  nearMissTied: (name: string) => string;
  nearMissOneVote: (name: string) => string;
  nearMissSawThrough: (name: string) => string;
  nearMissFooled: (name: string) => string;
  ghostScoreLine: (humanWins: number, ghostWins: number, streak: number) => string;
  eventAnnouncedBlackout: string;
  eventAnnouncedDouble: string;
  eventAnnouncedSilence: string;
  nextNightButton: string;
  rankSkeptic: string;
  rankSeeker: string;
  rankMedium: string;
  rankSpiritReader: string;
  rankExorcist: string;

  // R43: Vote tally screen
  votesCast: string;
  tableChosen: (name: string) => string;
  ghostBreaksTie: string;
  continue: string;
}

export const en: Strings = {
  title: 'HUSH',
  tagline: 'The ghost is listening',
  leadText: 'A ghost game for friends in one room. One phone becomes the Ghost and speaks to every phone with sound: no internet, no app, no accounts.',
  playAlone: 'Play alone',
  playWithFriends: 'Play with friends',
  howToPlay: 'How to play',
  howDoesItWork: 'How does the Ghost talk?',
  settings: 'Settings',
  next: 'Next',
  back: 'Back',
  start: 'Start',
  skip: 'Skip',
  gotIt: 'Got it',
  sound: 'Sound',
  calmMode: 'Calm mode',
  language: 'Language',
  languageToggle: 'Language',
  hearTheGhost: 'Hear the Ghost',
  worksOffline: 'Works offline',
  multiplayerComingSoon: "Multiplayer coming soon. Join by sound, roles over the Ghost's broadcast.",
  loadingGhostLine: "The Ghost is lighting the candles…",
  loadingGhostSubline: "First visit takes a moment. After this, it works offline.",

  // Multiplayer strings (FR3–FR5)
  beTheGhost: "Be the Ghost",
  join: "Join",
  oneAtATime: "One at a time: tap Join and hold your phone near me.",
  begin: "Begin",
  stop: "Stop",
  waitingForGhost: "Waiting for the Ghost…",
  didntHearYou: "The Ghost didn't hear you.",
  didntHearYouHint: "Hold your phone close to the Ghost phone, turn both volumes up, and try again.",
  tryAgain: "Try again",
  tapCandleVotedOut: "Tap the candle of the player who was voted out.",
  cursedNotification: "The Ghost's words were cursed.",
  phonesJoined: "phones joined",
  atLeast4ToBegin: "at least 4 to begin",
  callingGhost: "Calling the Ghost…",
  holdNearGhost: "hold your phone near it",
  joined: "Joined.",
  yourCandleLit: "Your candle is lit.",
  tapToWakeGhost: "Tap to wake the Ghost",
  listening: "Listening",

  howToPlaySlides: [
    {
      title: 'One phone is the Ghost',
      text: 'Put it in the middle. It talks to every phone in the room with sound. No internet.'
    },
    {
      title: 'One of you is Possessed',
      text: 'The Ghost secretly picks a player. Only they know. Everyone else is human.'
    },
    {
      title: "Win the Ghost's challenge",
      text: 'Beat a quick challenge to get a clear clue. Fail, and your clue is foggy.'
    },
    {
      title: 'Talk. Accuse. Vote.',
      text: 'Share clues, call out liars, vote someone out. Only 2 votes before dawn.'
    }
  ],

  explainerCards: [
    {
      title: 'Frames',
      text: "The Ghost's message is split into small chunks (frames), each 12 to 128 bytes."
    },
    {
      title: 'Whitening and CRC',
      text: "Each frame is scrambled and checked. If it's wrong, it's caught and never shown."
    },
    {
      title: 'Broadcast repeats',
      text: 'The Ghost speaks 3 times with different salts. If one fails, another gets through.'
    },
    {
      title: 'One key per player',
      text: "Each phone has its own secret key. The Ghost encrypts each player's part separately."
    },
    {
      title: 'Why sound?',
      text: 'No internet, no server, no account. Just sound. Works in airplane mode.'
    }
  ],

  explainerFrameManifest: 'manifest',
  explainerFrameData: 'data',
  explainerFramePrefix: 'Frame',
  explainerFrameLegend: 'salt · body · CRC-16',
  explainerDecoded: 'Decoded:',

  errorMicBlocked: {
    line: "It's rude to ignore a ghost.",
    explanation: "Tap Allow microphone so I can hear you.",
    button: "Try again"
  },

  errorSoundOff: {
    line: "I refuse to whisper into silence.",
    explanation: "Turn your volume up.",
    button: "Got it"
  },

  errorNobodyJoined: {
    line: "Even the dead have friends. You don't, yet.",
    explanation: "Ask everyone to tap Join, then hold their phone near the Ghost.",
    button: "Back"
  },

  errorOfflineFirstLoad: {
    line: "I need the internet exactly once.",
    explanation: "Load this page online one time. After that, airplane mode works.",
    button: "Reload"
  },

  errorNoWebAudio: {
    line: "This browser cannot hear ghosts.",
    explanation: "Open HUSH in Chrome or Safari.",
    button: "Back"
  },

  errorNoWebGL: {
    line: "Your device can't see my table. I'll draw it in chalk.",
    explanation: "The game works the same, just flatter.",
    button: "Continue"
  },

  stepRole: 'Role',
  stepClue: 'Clue',
  stepTalk: 'Talk',
  stepVote: 'Vote',

  holdToSeeRole: "Hold to see your role",
  holdToSeeClue: "Hold to see your clue",
  envelopeAddress: "For the one who listens",
  tapSealThreeTimes: "Tap the seal three times",
  ghostWhispers: "The Ghost whispers…",
  iWillRemember: "I will remember",
  roleHuman: "HUMAN",
  rolePossessed: "POSSESSED",
  roleHumanSubtitle: "Find the Possessed. Vote them out before dawn.",
  rolePossessedSubtitle: "Keep it secret. Lie. Survive until dawn.",

  challengeSongTitle: "Repeat the Ghost's song",
  challengeSongRule: "Listen. Then play the same pattern.",
  challengeKnocksTitle: "Count the knocks",
  challengeKnocksRule: "Listen carefully and count the knocks.",
  challengeCatchTitle: "Catch the spirit",
  challengeCatchRule: "Tap each spirit as it appears. Catch 3 out of 4.",
  challengeReady: "Ready",
  challengeWin: "You win a clear clue!",
  challengeLose: "Too bad. Your clue will be foggy.",
  challengeResultWon: "You won. Your clue will be clear.", // Bug 3 fix
  challengeResultLost: "You lost. Your clue will be foggy.", // Bug 3 fix
  
  // R42: Ritual challenges
  ritualSpellTitle: "Spell the Name",
  ritualSpellRule: "Watch the planchette",
  ritualFlameTitle: "Steady the Flame",
  ritualFlameRule: "Keep your finger on the flame",
  ritualSigilTitle: "Trace the Sigil",
  ritualSigilRule: "Trace the sigil before it fades.",
  ritualSigilHint: "Trace from brass to light",
  ritualLyingTitle: "The Lying Candle",
  ritualLyingRule: "Find the candle that lies.",
  ritualWispsTitle: "Banish the Wisps",
  ritualWispsRule: "Banish the pale wisps only.",
  
  // R44.3: Brain-game rituals
  ritualRiddleTitle: "The Ghost's Riddle",
  ritualRiddleRule: "Think carefully…",
  ritualSequenceTitle: "What Comes Next?",
  ritualSequenceRule: "Find the pattern…",
  
  ritualSuccess: "The seal breaks!",
  ritualFailure: "The Ghost laughs",
  
  // R44.1: Ritual feedback lines (what the player did vs. what was needed)
  ritualFeedbackSpellWon: "You spelled the word correctly.",
  ritualFeedbackSpellLost: (input: string, word: string) => `You spelled ${input}; the word was ${word}.`,
  ritualFeedbackFlameWon: "You held the flame steady.",
  ritualFeedbackFlameLost: (seconds: string, target: string) => `You held the flame ${seconds} s of ${target} s.`,
  ritualFeedbackSigilWon: "You traced the sigil.",
  ritualFeedbackSigilLost: (percent: number) => `You traced ${percent}%. The Ghost needed 85%.`,
  ritualFeedbackLyingWon: "You found the liar.",
  ritualFeedbackLyingLost: (picked: number, liar: number) => `You picked the ${picked} candle; the liar was the ${liar}.`,
  ritualFeedbackKnocksWon: "You counted correctly.",
  ritualFeedbackKnocksLost: (count: number, actual: number) => `You counted ${count}; there were ${actual} knocks.`,
  
  // R44.3: Brain-game feedback
  ritualFeedbackRiddleWon: "You chose the right answer.",
  ritualFeedbackRiddleLost: (input: number, answer: number) => `You chose ${input}; the answer was ${answer}.`,
  ritualFeedbackRiddleTimeout: (answer: number) => `Time ran out. The answer was ${answer}.`, // G20
  ritualFeedbackSequenceWon: "You found the pattern.",
  ritualFeedbackSequenceLost: (items: string, answer: string) => `The sequence was ${items}; the answer was ${answer}.`,
  ritualFeedbackSequenceChose: (input: string) => `You chose ${input}.`, // G19
  ritualFeedbackSequenceTimeout: (items: string, answer: string) => `Time ran out. The sequence was ${items}; the answer was ${answer}.`, // G19
  
  // Reward lines
  ritualRewardSharp: "Your clue will be sharp.",
  ritualRewardFoggy: "Your clue will be foggy.",
  
  ritualNearMissSpell: (correct, total) => `So close: ${correct} of ${total} correct`,
  ritualNearMissFlame: (seconds) => `So close: ${seconds} of 5 seconds`,
  ritualNearMissSigil: (percent) => `So close: ${percent}% traced`,
  ritualNearMissWisps: (pale, target, red) => `So close: ${pale} of ${target} pale, ${red} red struck`,
  ritualNearMissSong: (correct, total) => `So close: ${correct} of ${total} correct`, // Task 21
  ritualWispsScore: "Pale wisps banished", // Task 20
  continueBtnLabel: "Continue", // R43.1
  nightN: (n) => `Night ${n}`, // Task 24

  clueYour: "Your clue:",
  clueCursed: "Cursed. No clue this round.",
  clueEmptyBlackout: "The candle went out. The Ghost told you nothing this round.", // Bug 2 fix
  clueEmptyLost: "The Ghost's voice broke apart. No clue this round.", // Bug 2 fix

  sayAccuse: "Accuse",
  sayDefend: "Defend me",
  sayShare: "Share clue",
  sayFake: "Fake a clue",
  sayVoteNow: "Vote now",

  hushTitle: "HUSH",
  hushSubtitle: "Stay silent while the Ghost speaks",
  curseSubtitle: "You cursed the Ghost's voice. Nearby clues are lost.", // FR9.3
  curseBtnLabel: "Curse",
  hushMessageComplete: "The message is whole · CRC-32 ✓", // FR11.4
  hushOpeningBox: "Opening your sealed box…", // FR11.4
  
  // FR12.5: Sealed boxes display
  sealedBoxOpenedWithKey: "Opened with your key",
  sealedBoxOnlyName: (name: string) => `Only ${name}'s phone can open this`,
  sealedBoxYourClue: "Your clue: [hold to see]",

  revealYouWere: "You were…",
  revealHuman: "HUMAN",
  revealPossessed: "POSSESSED",

  endWinnerLiving: "HUMANS WIN",
  endWinnerPossessed: "THE GHOST WINS",
  endSubtitleDawn: "The candles burn out. The Ghost wins.",
  endSubtitleCaught: "The Possessed is caught. The humans win.",
  endXpGain: "XP gained",
  endLevel: "Level",
  endPlayAgain: "Play again",
  
  // FR12.6: End screen "What the Ghost told each phone"
  endWhatGhostTold: "What the Ghost told each phone",
  endRoundN: (n: number) => `Round ${n}`,
  endSeatBlackout: "Blackout",
  endSeatCursed: "Cursed",
  endClueLie: "lie", // Task 33 fix 2: mark false clues

  badgeFirstWin: "First win",
  badgeSharpEye: "Sharp eye",
  badgeMasterLiar: "Master liar",
  badgePerfectMemory: "Perfect memory",
  badgeGhostFriend: "Ghost friend",

  teaserMultiplayer: "Next: Play with friends in one room. Join by sound.",
  teaserCurse: "The Possessed can curse the Ghost's voice to block nearby clues.",
  teaserEvents: "Random events shake up each round.",

  clueHuman: "is human",
  clueOneOf2: "One of these two is Possessed:",
  clueOneOf3: "One of these three is Possessed:",
  clueNextTo: "A Possessed sits next to",
  clueSameSide: "are on the same side",

  // Clue formatting with names (FR7.3, R40)
  clueHumanName: (name: string) => `${name} is human.`,
  clueOneOf2Names: (a: string, b: string) => `One of them is Possessed: ${a}, ${b}`,
  clueOneOf3Names: (a: string, b: string, c: string) => `One of them is Possessed: ${a}, ${b}, ${c}`,
  clueNextToName: (name: string) => `A Possessed sits next to ${name}.`,
  clueSameSideNames: (a: string, b: string) => `${a} and ${b} are on the same side.`,
  clueApartNames: (a: string, b: string) => `${a} and ${b} stand on opposite sides.`,
  clueFarFromName: (name: string) => `The Possessed does not sit beside ${name}.`,

  eventBlackout: "Blackout",
  eventTruth: "Gift of truth",
  eventDouble: "Double clue",
  eventSilence: "Silence",

  errorLowPowerLine: "The ghost dims its glow to save your soul.",
  errorLowPowerExplanation: "Low-power mode enabled. The scene is simpler but the game works the same.",

  statusYouAreOut: "You are out. Watch the others.",
  ghostLineRound: "Lights off. Phones up. Nobody laughs.",
  ghostLineChallenge: "Win my challenge and I give you two clues.",
  ghostLineTalk: "Talk. Accuse. Defend. Lie.",
  ghostLineVote: "Point at the Possessed. The Ghost breaks ties.",
  ghostLineTie: "The votes are tied. The Ghost decides.",

  // Bot line variety (FR7.4): at least 4 phrasings each
  botClaimVariants: [
    (clueText: string) => `My clue: ${clueText}`,
    (clueText: string) => `I know something: ${clueText}`,
    (clueText: string) => `The Ghost told me: ${clueText}`,
    (clueText: string) => `Listen: ${clueText}`,
  ],

  botAccusePlayerVariants: [
    (name: string) => `I think it's ${name}.`,
    (name: string) => `${name} is acting strange.`,
    (name: string) => `I don't trust ${name}.`,
    (name: string) => `My suspicion falls on ${name}.`,
  ],

  botAccuseYouVariants: [
    "I think it's you.",
    "You're acting strange.",
    "I don't trust you.",
    "My suspicion falls on you.",
  ],

  botTrustPlayerVariants: [
    (name: string) => `${name} is fine, I think.`,
    (name: string) => `I trust ${name}.`,
    (name: string) => `${name} seems honest to me.`,
    (name: string) => `I believe ${name}.`,
  ],

  botTrustYouVariants: [
    "I believe you.",
    "You seem honest to me.",
    "I trust you.",
    "You're fine, I think.",
  ],

  botDefendBlamePlayerVariants: [
    (name: string) => `Not me! Look at ${name}.`,
    (name: string) => `I'm human! Check ${name}.`,
    (name: string) => `Why me? It's ${name}!`,
    (name: string) => `You're wrong. It's ${name}.`,
  ],

  botDefendBlameYouVariants: [
    "Not me! Maybe it's you.",
    "I'm human! Check yourself.",
    "Why me? Could be you!",
    "You're wrong. What about you?",
  ],

  // Legacy single-phrasing (kept for backward compatibility, but variants are preferred)
  botClaim: (clueText: string) => `My clue: ${clueText}`,
  botAccusePlayer: (name: string) => `I don't trust ${name}.`,
  botAccuseYou: "You're acting strange.",
  botTrustPlayer: (name: string) => `${name} is fine, I think.`,
  botTrustYou: "I believe you.",
  botDefendBlamePlayer: (name: string) => `Not me! Look at ${name}.`,
  botDefendBlameYou: "Not me! Maybe it's you.",

  // Fix bug 6: add missing strings
  you: "You",
  playerN: (n: number) => `Player ${n}`,
  botN: (n: number) => `Bot ${n}`,
  tapNameToVote: "Tap a name to vote them out",
  tapNameToAccuse: "Tap a name to accuse them",
  tapNameToShiftBlame: "Tap a name to shift blame",
  tapNameToFrame: "Tap a name to frame them",
  nameIsHuman: (name: string) => `${name} is human.`,
  iThinkIts: (name: string) => `I think it's ${name}.`,
  imHumanLookAt: (name: string) => `I'm human! Look at ${name}.`,
  myClue: (clueText: string) => `My clue: ${clueText}`,
  clueSameAnd: "and",

  // Task 9: Replay hooks strings
  nearMissTied: (name: string) => `${name} was tied for most votes but survived.`,
  nearMissOneVote: (name: string) => `${name} had one vote less than the banished player.`,
  nearMissSawThrough: (name: string) => `You saw through ${name}, but others didn't.`,
  nearMissFooled: (name: string) => `You were fooled. ${name} was the Possessed.`,
  ghostScoreLine: (humanWins: number, ghostWins: number, streak: number) =>
    streak > 0
      ? `Humans ${humanWins} · Ghost ${ghostWins} · Streak ${streak}`
      : `Humans ${humanWins} · Ghost ${ghostWins}`,
  eventAnnouncedBlackout: "The candles go out. No clues this round.",
  eventAnnouncedDouble: "The Ghost speaks twice. Two clues this round.",
  eventAnnouncedSilence: "The Ghost falls silent. Talk without new clues.",
  nextNightButton: "Next night",
  rankSkeptic: "Skeptic",
  rankSeeker: "Seeker",
  rankMedium: "Medium",
  rankSpiritReader: "Spirit-reader",
  rankExorcist: "Exorcist",

  // R43: Vote tally screen
  votesCast: "The votes are cast",
  tableChosen: (name: string) => `The table has chosen… ${name}`,
  ghostBreaksTie: "The Ghost breaks the tie",
  continue: "Continue",
};
