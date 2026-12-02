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
  multiplayerComingSoon: string;

  howToPlaySlides: readonly {
    emoji: string;
    title: string;
    text: string;
  }[];

  explainerCards: readonly {
    emoji: string;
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
  multiplayerComingSoon: 'Multiplayer coming soon. Join by sound, roles over the Ghost\'s broadcast.',

  howToPlaySlides: [
    {
      emoji: '👻',
      title: 'One phone is the Ghost',
      text: 'Put it in the middle. It talks to every phone in the room with sound. No internet.'
    },
    {
      emoji: '🤫',
      title: 'One of you is Possessed',
      text: 'The Ghost secretly picks a player. Only they know. Everyone else is human.'
    },
    {
      emoji: '🧩',
      title: 'Win the Ghost\'s challenge',
      text: 'Beat a quick challenge to get a clear clue. Fail, and your clue is foggy.'
    },
    {
      emoji: '🗳️',
      title: 'Talk. Accuse. Vote.',
      text: 'Share clues, call out liars, vote someone out. Only 2 votes before dawn.'
    }
  ],

  explainerCards: [
    {
      emoji: '📦',
      title: 'Frames',
      text: "The Ghost's message is split into small chunks (frames), each 12 to 128 bytes."
    },
    {
      emoji: '✅',
      title: 'Whitening and CRC',
      text: "Each frame is scrambled and checked. If it's wrong, it's caught and never shown."
    },
    {
      emoji: '🔁',
      title: 'Broadcast repeats',
      text: 'The Ghost speaks 3 times with different salts. If one fails, another gets through.'
    },
    {
      emoji: '🔑',
      title: 'One key per player',
      text: "Each phone has its own secret key. The Ghost encrypts each player's part separately."
    },
    {
      emoji: '📡',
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
    explanation: 'Tap Allow microphone so I can hear you.',
    button: 'Try again'
  },

  errorSoundOff: {
    line: 'I need sound to speak.',
    explanation: 'Turn up your volume and unmute your device.',
    button: 'Try again'
  },

  errorNobodyJoined: {
    line: 'The room is empty.',
    explanation: 'Tap Join on every phone and hold it near the Ghost for 3 seconds.',
    button: 'Got it'
  },

  errorOfflineFirstLoad: {
    line: 'You need the internet once.',
    explanation: 'After that, airplane mode works. I promise.',
    button: 'Reload'
  },

  errorNoWebAudio: {
    line: 'Your browser is too old for ghosts.',
    explanation: 'Web Audio is not supported. Try Chrome, Firefox, or Safari.',
    button: 'Got it'
  },

  errorNoWebGL: {
    line: 'I cannot light the candles.',
    explanation: 'WebGL is not available. The 3D scene needs it.',
    button: 'Got it'
  }
};
