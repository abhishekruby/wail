import type { Strings } from './en';

export const hi: Strings = {
  title: 'HUSH',
  tagline: 'भूत सुन रहा है',
  leadText: 'दोस्तों के लिए एक भूत का खेल। एक फ़ोन भूत बन जाता है और आवाज़ से हर फ़ोन से बात करता है: इंटरनेट नहीं, ऐप नहीं, खाता नहीं।',
  playAlone: 'अकेले खेलें',
  playWithFriends: 'दोस्तों के साथ खेलें',
  howToPlay: 'कैसे खेलें',
  howDoesItWork: 'भूत कैसे बात करता है?',
  settings: 'सेटिंग',
  next: 'आगे',
  back: 'पीछे',
  start: 'शुरू करें',
  skip: 'छोड़ें',
  gotIt: 'समझ गए',
  sound: 'आवाज़',
  calmMode: 'शांत मोड',
  language: 'भाषा',
  languageToggle: 'भाषा',
  hearTheGhost: 'भूत की आवाज़ सुनें',
  worksOffline: 'ऑफ़लाइन काम करता है',
  multiplayerComingSoon: 'मल्टीप्लेयर जल्द आ रहा है। आवाज़ से जुड़ें, भूत की आवाज़ से रोल मिलें।',
  loadingGhostLine: "भूत मोमबत्तियाँ जला रहा है…",
  loadingGhostSubline: "पहली बार थोड़ा समय लगता है। उसके बाद ऑफ़लाइन काम करता है।",

  // Multiplayer strings (FR3–FR5)
  beTheGhost: "भूत बनो",
  join: "जुड़ें",
  oneAtATime: "एक-एक करके: जॉइन दबाएँ और अपना फ़ोन मेरे पास रखें।",
  begin: "शुरू करें",
  stop: "रोकें",
  waitingForGhost: "भूत का इंतज़ार…",
  didntHearYou: "भूत ने तुम्हें नहीं सुना।",
  didntHearYouHint: "अपना फ़ोन भूत के फ़ोन के पास रखो, दोनों की आवाज़ ज़ोर से बढ़ाओ और फिर कोशिश करो।",
  tryAgain: "फिर कोशिश करें",
  tapCandleVotedOut: "जिसे वोट आउट किया गया उसकी मोमबत्ती पर टैप करें।",
  cursedNotification: "भूत के शब्दों पर शाप था।",
  phonesJoined: "फ़ोन जुड़े",
  atLeast4ToBegin: "शुरू करने के लिए कम से कम 4",
  callingGhost: "भूत को बुला रहे हैं…",
  holdNearGhost: "अपना फ़ोन उसके पास रखें",
  joined: "जुड़ गए।",
  yourCandleLit: "आपकी मोमबत्ती जल गई।",
  tapToWakeGhost: "भूत को जगाने के लिए टैप करें",
  listening: "सुन रहे हैं",

  howToPlaySlides: [
    {
      title: 'एक फ़ोन भूत है',
      text: 'इसे बीच में रखें। यह आवाज़ से कमरे के हर फ़ोन से बात करता है। इंटरनेट की ज़रूरत नहीं।'
    },
    {
      title: 'तुम में से एक प्रेतग्रस्त है',
      text: 'भूत चुपके से एक खिलाड़ी चुनता है। सिर्फ़ उसे पता है। बाकी सब इंसान हैं।'
    },
    {
      title: 'भूत की चुनौती जीतो',
      text: 'चुनौती में जीतो तो साफ़ सुराग मिलेगा। हारो तो धुंधला सुराग।'
    },
    {
      title: 'बात करो। शक करो। वोट दो।',
      text: 'सुराग बताओ, झूठों को पकड़ो, किसी को बाहर करो। भोर से पहले सिर्फ़ 2 वोट।'
    }
  ],

  explainerCards: [
    {
      title: 'फ़्रेम',
      text: 'भूत का संदेश छोटे-छोटे टुकड़ों (फ़्रेम) में बंटा है, हर एक 12 से 128 बाइट का।'
    },
    {
      title: 'व्हाइटनिंग और सीआरसी',
      text: 'हर फ़्रेम घुमाया और जाँचा जाता है। अगर ग़लत है तो पकड़ लिया जाता है, कभी नहीं दिखता।'
    },
    {
      title: 'ब्रॉडकास्ट दोहराना',
      text: 'भूत 3 बार अलग-अलग साल्ट के साथ बोलता है। एक फ़ेल हो तो दूसरा पहुँच जाता है।'
    },
    {
      title: 'हर खिलाड़ी की अपनी चाबी',
      text: 'हर फ़ोन की अपनी गुप्त चाबी है। भूत हर खिलाड़ी का हिस्सा अलग से एन्क्रिप्ट करता है।'
    },
    {
      title: 'आवाज़ क्यों?',
      text: 'इंटरनेट नहीं, सर्वर नहीं, खाता नहीं। बस आवाज़। हवाई जहाज़ मोड में काम करता है।'
    }
  ],

  explainerFrameManifest: 'मैनिफ़ेस्ट',
  explainerFrameData: 'डेटा',
  explainerFramePrefix: 'फ़्रेम',
  explainerFrameLegend: 'साल्ट · बॉडी · सीआरसी-16',
  explainerDecoded: 'डिकोड किया:',

  errorMicBlocked: {
    line: "भूत को नज़रअंदाज़ करना अच्छा नहीं।",
    explanation: "माइक्रोफ़ोन की अनुमति दें ताकि मैं आपको सुन सकूँ।",
    button: "फिर कोशिश करें"
  },

  errorSoundOff: {
    line: "मैं ख़ामोशी में फुसफुसाने से इनकार करता हूँ।",
    explanation: "अपना वॉल्यूम बढ़ाएँ।",
    button: "समझ गए"
  },

  errorNobodyJoined: {
    line: "मरे हुओं के भी दोस्त होते हैं। तुम्हारे अभी नहीं हैं।",
    explanation: "सबसे कहें कि जॉइन दबाएँ, फिर फ़ोन भूत के पास रखें।",
    button: "पीछे"
  },

  errorOfflineFirstLoad: {
    line: "मुझे इंटरनेट बस एक बार चाहिए।",
    explanation: "इस पेज को एक बार ऑनलाइन लोड करें। उसके बाद हवाई जहाज़ मोड काम करेगा।",
    button: "दोबारा लोड करें"
  },

  errorNoWebAudio: {
    line: "यह ब्राउज़र भूत नहीं सुन सकता।",
    explanation: "HUSH को क्रोम या सफ़ारी में खोलें।",
    button: "पीछे"
  },

  errorNoWebGL: {
    line: "तुम्हारा डिवाइस मेरी मेज़ नहीं देख सकता। मैं इसे चाक से बनाऊँगा।",
    explanation: "खेल वैसे ही काम करता है, बस चपटा।",
    button: "जारी रखें"
  },

  stepRole: 'रोल',
  stepClue: 'सुराग',
  stepTalk: 'बात',
  stepVote: 'वोट',

  holdToSeeRole: "अपना रोल देखने के लिए दबाएँ रखें",
  holdToSeeClue: "अपना सुराग देखने के लिए दबाएँ रखें",
  envelopeAddress: "उसके लिए जो सुनता है",
  tapSealThreeTimes: "मुहर पर तीन बार टैप करें",
  ghostWhispers: "भूत फुसफुसाता है…",
  iWillRemember: "मुझे याद रहेगा",
  roleHuman: "इंसान",
  rolePossessed: "प्रेतग्रस्त",
  roleHumanSubtitle: "प्रेतग्रस्त को ढूँढो। भोर से पहले उसे बाहर करो।",
  rolePossessedSubtitle: "राज़ रखो। झूठ बोलो। भोर तक बचे रहो।",

  challengeSongTitle: "भूत का गाना दोहराओ",
  challengeSongRule: "सुनो। फिर वही पैटर्न बजाओ।",
  challengeKnocksTitle: "दस्तक गिनो",
  challengeKnocksRule: "ध्यान से सुनो और दस्तकें गिनो।",
  challengeCatchTitle: "आत्मा को पकड़ो",
  challengeCatchRule: "हर आत्मा को दिखने पर छूओ। 4 में से 3 पकड़ो।",
  challengeReady: "तैयार",
  challengeWin: "तुम्हें साफ़ सुराग मिला!",
  challengeLose: "अफ़सोस। तुम्हारा सुराग धुंधला होगा।",
  challengeResultWon: "तुम जीते। तुम्हारा सुराग साफ़ होगा।", // Bug 3 fix
  challengeResultLost: "तुम हारे। तुम्हारा सुराग धुंधला होगा।", // Bug 3 fix
  
  // R42: Ritual challenges
  ritualSpellTitle: "नाम की जादू",
  ritualSpellRule: "प्लैंचेट को देखो",
  ritualFlameTitle: "लौ को स्थिर रखो",
  ritualFlameRule: "लौ पर अपनी उंगली रखो",
  ritualSigilTitle: "निशान खींचो",
  ritualSigilRule: "निशान मिटने से पहले खींचो।",
  ritualSigilHint: "पीतल से रोशनी तक खींचो",
  ritualLyingTitle: "झूठी मोमबत्ती",
  ritualLyingRule: "वह मोमबत्ती ढूँढो जो झूठ बोलती है।",
  ritualWispsTitle: "भूत-प्रेतों को भगाओ",
  ritualWispsRule: "सिर्फ़ पीले भूतों को भगाओ।",
  
  // R44.3: Brain-game rituals
  ritualRiddleTitle: "भूत की पहेली",
  ritualRiddleRule: "ध्यान से सोचो…",
  ritualSequenceTitle: "अगली संख्या क्या है?",
  ritualSequenceRule: "पैटर्न ढूँढो…",
  
  ritualSuccess: "मुहर टूट गई!",
  ritualFailure: "भूत हँस रहा है",
  
  // R44.1: Ritual feedback lines (what the player did vs. what was needed)
  ritualFeedbackSpellWon: "तुमने शब्द सही लिखा।",
  ritualFeedbackSpellLost: (input: string, word: string) => `तुमने ${input} लिखा; शब्द ${word} था।`,
  ritualFeedbackFlameWon: "तुमने लौ को स्थिर रखा।",
  ritualFeedbackFlameLost: (seconds: string, target: string) => `तुमने लौ ${target} में से ${seconds} सेकंड रखी।`,
  ritualFeedbackSigilWon: "तुमने निशान खींचा।",
  ritualFeedbackSigilLost: (percent: number) => `तुमने ${percent}% खींचा। भूत को 85% चाहिए था।`,
  ritualFeedbackLyingWon: "तुमने झूठे को ढूँढा।",
  ritualFeedbackLyingLost: (picked: number, liar: number) => `तुमने ${picked}वीं मोमबत्ती चुनी; झूठी ${liar}वीं थी।`,
  ritualFeedbackKnocksWon: "तुमने सही गिना।",
  ritualFeedbackKnocksLost: (count: number, actual: number) => `तुमने ${count} गिने; ${actual} दस्तकें थीं।`,
  
  // R44.3: Brain-game feedback
  ritualFeedbackRiddleWon: "तुमने सही जवाब चुना।",
  ritualFeedbackRiddleLost: (input: number, answer: number) => `तुमने ${input} चुना; जवाब ${answer} था।`,
  ritualFeedbackRiddleTimeout: (answer: number) => `समय समाप्त हो गया। जवाब ${answer} था।`, // G20
  ritualFeedbackSequenceWon: "तुमने पैटर्न ढूँढा।",
  ritualFeedbackSequenceLost: (items: string, answer: string) => `अनुक्रम ${items} था; जवाब ${answer} था।`,
  ritualFeedbackSequenceChose: (input: string) => `तुमने ${input} चुना।`, // G19
  ritualFeedbackSequenceTimeout: (items: string, answer: string) => `समय समाप्त हो गया। अनुक्रम ${items} था; जवाब ${answer} था।`, // G19
  
  // Reward lines
  ritualRewardSharp: "तुम्हारा सुराग साफ़ होगा।",
  ritualRewardFoggy: "तुम्हारा सुराग धुंधला होगा।",
  
  ritualNearMissSpell: (correct, total) => `बस थोड़ा और: ${total} में से ${correct} सही`,
  ritualNearMissFlame: (seconds) => `बस थोड़ा और: 5 में से ${seconds} सेकंड`,
  ritualNearMissSigil: (percent) => `बस थोड़ा और: ${percent}% खींचा`,
  ritualNearMissWisps: (pale, target, red) => `बस थोड़ा और: ${target} में से ${pale} पीले, ${red} लाल छुए`,
  ritualNearMissSong: (correct, total) => `बस थोड़ा और: ${total} में से ${correct} सही`, // Task 21
  ritualWispsScore: "पीले भूत भगाए गए", // Task 20
  continueBtnLabel: "आगे", // R43.1
  nightN: (n) => `रात ${n}`, // Task 24

  clueYour: "तुम्हारा सुराग:",
  clueCursed: "शाप। इस राउंड में कोई सुराग नहीं।",
  clueEmptyBlackout: "मोमबत्ती बुझ गई। भूत ने तुम्हें इस राउंड में कुछ नहीं बताया।", // Bug 2 fix
  clueEmptyLost: "भूत की आवाज़ टूट गई। इस राउंड में कोई सुराग नहीं।", // Bug 2 fix

  sayAccuse: "शक करो",
  sayDefend: "अपना बचाव",
  sayShare: "सुराग बताओ",
  sayFake: "झूठा सुराग",
  sayVoteNow: "अभी वोट दो",

  hushTitle: "चुप",
  hushSubtitle: "जब भूत बोले तो चुप रहो",
  curseSubtitle: "तुमने भूत की आवाज़ पर शाप डाला। पास वाले सुराग खो गए।", // FR9.3
  curseBtnLabel: "शाप",
  hushMessageComplete: "संदेश पूरा है · CRC-32 ✓", // FR11.4
  hushOpeningBox: "तुम्हारा बंद डिब्बा खुल रहा है…", // FR11.4
  
  // FR12.5: Sealed boxes display
  sealedBoxOpenedWithKey: "तुम्हारी चाबी से खुला",
  sealedBoxOnlyName: (name: string) => `सिर्फ़ ${name} का फ़ोन इसे खोल सकता है`,
  sealedBoxYourClue: "तुम्हारा सुराग: [देखने के लिए दबाएँ रखें]",

  revealYouWere: "तुम…",
  revealHuman: "इंसान",
  revealPossessed: "प्रेतग्रस्त",

  endWinnerLiving: "इंसान जीते",
  endWinnerPossessed: "भूत जीता",
  endSubtitleDawn: "मोमबत्तियाँ बुझ गईं। भूत जीता।",
  endSubtitleCaught: "प्रेतग्रस्त पकड़ा गया। इंसान जीते।",
  endXpGain: "XP मिला",
  endLevel: "लेवल",
  endPlayAgain: "फिर खेलें",
  
  // FR12.6: End screen "What the Ghost told each phone"
  endWhatGhostTold: "भूत ने हर फ़ोन को क्या बताया",
  endRoundN: (n: number) => `राउंड ${n}`,
  endSeatBlackout: "अँधेरा",
  endSeatCursed: "शाप",
  endClueLie: "झूठ", // Task 33 fix 2: mark false clues

  badgeFirstWin: "पहली जीत",
  badgeSharpEye: "तेज़ नज़र",
  badgeMasterLiar: "माहिर झूठा",
  badgePerfectMemory: "पक्की याददाश्त",
  badgeGhostFriend: "भूत का दोस्त",

  teaserMultiplayer: "आगे: दोस्तों के साथ एक कमरे में खेलो। आवाज़ से जुड़ो।",
  teaserCurse: "प्रेतग्रस्त भूत की आवाज़ पर शाप डाल सकता है और पास वाले सुराग रोक सकता है।",
  teaserEvents: "हर राउंड में अचानक घटनाएँ होती हैं।",

  clueHuman: "इंसान है",
  clueOneOf2: "इन दोनों में से एक प्रेतग्रस्त है:",
  clueOneOf3: "इन तीनों में से एक प्रेतग्रस्त है:",
  clueNextTo: "एक प्रेतग्रस्त इनके बगल में बैठा है",
  clueSameSide: "एक ही तरफ़ हैं",

  // Clue formatting with names (FR7.3)
  clueHumanName: (name: string) => `${name} इंसान है।`,
  clueOneOf2Names: (a: string, b: string) => `इनमें से एक प्रेतग्रस्त है: ${a}, ${b}`,
  clueOneOf3Names: (a: string, b: string, c: string) => `इनमें से एक प्रेतग्रस्त है: ${a}, ${b}, ${c}`,
  clueNextToName: (name: string) => `एक प्रेतग्रस्त ${name} के बगल में बैठा है।`,
  clueSameSideNames: (a: string, b: string) => `${a} और ${b} एक ही तरफ़ हैं।`,
  clueApartNames: (a: string, b: string) => `${a} और ${b} विपरीत पक्षों पर खड़े हैं।`,
  clueFarFromName: (name: string) => `प्रेतग्रस्त ${name} के बगल में नहीं बैठा है।`,

  eventBlackout: "अँधेरा",
  eventTruth: "सच का तोहफ़ा",
  eventDouble: "दोहरा सुराग",
  eventSilence: "ख़ामोशी",

  errorLowPowerLine: "भूत अपनी चमक कम कर रहा है तुम्हारी आत्मा बचाने के लिए।",
  errorLowPowerExplanation: "लो-पावर मोड चालू है। दृश्य सरल है पर खेल वैसे ही काम करता है।",

  statusYouAreOut: "तुम बाहर हो। बाकियों को देखो।",
  ghostLineRound: "रोशनी बुझाओ। फ़ोन ऊपर उठाओ। कोई हँसे मत।",
  ghostLineChallenge: "मेरी चुनौती जीतो और मैं तुम्हें दो सुराग दूँगा।",
  ghostLineTalk: "बात करो। शक करो। बचाव करो। झूठ बोलो।",
  ghostLineVote: "प्रेतग्रस्त पर इशारा करो। भूत बराबरी तोड़ता है।",
  ghostLineTie: "वोट बराबर हैं। भूत फ़ैसला करता है।",

  // Bot line variety (FR7.4): at least 4 phrasings each
  botClaimVariants: [
    (clueText: string) => `मेरा सुराग: ${clueText}`,
    (clueText: string) => `मुझे कुछ पता है: ${clueText}`,
    (clueText: string) => `भूत ने मुझे बताया: ${clueText}`,
    (clueText: string) => `सुनो: ${clueText}`,
  ],

  botAccusePlayerVariants: [
    (name: string) => `मुझे लगता है ${name} है।`,
    (name: string) => `${name} अजीब हरकत कर रहे हैं।`,
    (name: string) => `मुझे ${name} पर भरोसा नहीं।`,
    (name: string) => `मेरा शक ${name} पर है।`,
  ],

  botAccuseYouVariants: [
    "मुझे लगता है तुम हो।",
    "तुम अजीब हरकत कर रहे हो।",
    "मुझे तुम पर भरोसा नहीं।",
    "मेरा शक तुम पर है।",
  ],

  botTrustPlayerVariants: [
    (name: string) => `${name} ठीक है, मुझे लगता है।`,
    (name: string) => `मुझे ${name} पर भरोसा है।`,
    (name: string) => `${name} ईमानदार लगते हैं।`,
    (name: string) => `मैं ${name} पर यकीन करता हूँ।`,
  ],

  botTrustYouVariants: [
    "मुझे तुम पर भरोसा है।",
    "तुम ईमानदार लगते हो।",
    "मुझे तुम पर यकीन है।",
    "तुम ठीक हो, मुझे लगता है।",
  ],

  botDefendBlamePlayerVariants: [
    (name: string) => `मैं नहीं! ${name} को देखो।`,
    (name: string) => `मैं इंसान हूँ! ${name} को जाँचो।`,
    (name: string) => `मुझे क्यों? ${name} है!`,
    (name: string) => `तुम ग़लत हो। ${name} है।`,
  ],

  botDefendBlameYouVariants: [
    "मैं नहीं! शायद तुम हो।",
    "मैं इंसान हूँ! खुद को जाँचो।",
    "मुझे क्यों? तुम हो सकते हो!",
    "तुम ग़लत हो। तुम्हारे बारे में क्या?",
  ],

  // Legacy single-phrasing (kept for backward compatibility, but variants are preferred)
  botClaim: (clueText: string) => `मेरा सुराग: ${clueText}`,
  botAccusePlayer: (name: string) => `मुझे ${name} पर भरोसा नहीं।`,
  botAccuseYou: "तुम अजीब हरकत कर रहे हो।",
  botTrustPlayer: (name: string) => `${name} ठीक है, मुझे लगता है।`,
  botTrustYou: "मुझे तुम पर भरोसा है।",
  botDefendBlamePlayer: (name: string) => `मैं नहीं! ${name} को देखो।`,
  botDefendBlameYou: "मैं नहीं! शायद तुम हो।",

  // Fix bug 6: add missing strings
  you: "तुम",
  playerN: (n: number) => `खिलाड़ी ${n}`,
  botN: (n: number) => `बॉट ${n}`,
  tapNameToVote: "किसी नाम पर टैप करके उन्हें बाहर करो",
  tapNameToAccuse: "किसी नाम पर टैप करके शक करो",
  tapNameToShiftBlame: "किसी नाम पर टैप करके दोष डालो",
  tapNameToFrame: "किसी नाम पर टैप करके फँसाओ",
  nameIsHuman: (name: string) => `${name} इंसान है।`,
  iThinkIts: (name: string) => `मुझे लगता है ${name} है।`,
  imHumanLookAt: (name: string) => `मैं इंसान हूँ! ${name} को देखो।`,
  myClue: (clueText: string) => `मेरा सुराग: ${clueText}`,
  clueSameAnd: "और",

  // Task 9: Replay hooks strings
  nearMissTied: (name: string) => `${name} को सबसे ज़्यादा वोट मिले पर बच गए।`,
  nearMissOneVote: (name: string) => `${name} को बाहर किए गए खिलाड़ी से एक वोट कम मिला।`,
  nearMissSawThrough: (name: string) => `तुमने ${name} को पहचान लिया, पर बाकियों ने नहीं।`,
  nearMissFooled: (name: string) => `तुम बेवकूफ़ बने। ${name} प्रेतग्रस्त था।`,
  ghostScoreLine: (humanWins: number, ghostWins: number, streak: number) =>
    streak > 0
      ? `इंसान ${humanWins} · भूत ${ghostWins} · लकीर ${streak}`
      : `इंसान ${humanWins} · भूत ${ghostWins}`,
  eventAnnouncedBlackout: "मोमबत्तियाँ बुझ गईं। इस राउंड में कोई सुराग नहीं।",
  eventAnnouncedDouble: "भूत दो बार बोलता है। इस राउंड में दो सुराग।",
  eventAnnouncedSilence: "भूत चुप है। नए सुरागों के बिना बात करो।",
  nextNightButton: "अगली रात",
  rankSkeptic: "संदेही",
  rankSeeker: "खोजी",
  rankMedium: "माध्यम",
  rankSpiritReader: "आत्मा-पाठक",
  rankExorcist: "भूत-निकाल",

  // R43: Vote tally screen
  votesCast: "वोट डाले गए",
  tableChosen: (name: string) => `मेज़ ने चुना है… ${name}`,
  ghostBreaksTie: "भूत बराबरी तोड़ता है",
  continue: "जारी रखें",
};
