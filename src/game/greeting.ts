/**
 * Greeting module for Play alone.
 * Generates personalized Ghost greetings based on memory state.
 */

import type { Memory } from './memory.js';
import type { RNG } from './types.js';

/**
 * Get the greeting pool for a given memory state.
 * Exported for testing.
 */
export function greetingPoolFor(memory: Memory, lang: 'en' | 'hi'): string[] {
  const templates = greetingTemplates(lang);

  if (memory.nights === 0) {
    return templates.firstVisit;
  } else if (memory.streak >= 3) {
    return templates.longStreak;
  } else if (memory.lastRole === 'Possessed') {
    return templates.afterPossessed;
  } else if (memory.lastWinner === 'living') {
    return templates.afterWinning;
  } else {
    return templates.afterLosing;
  }
}

/**
 * Pick a Ghost greeting based on memory state.
 * Never returns the same line as memory.lastGreeting (retries up to 10 times).
 */
export function ghostGreeting(
  memory: Memory,
  names: string[],
  rng: RNG,
  lang: 'en' | 'hi'
): string {
  const pool = greetingPoolFor(memory, lang);

  // Pick a line that's not the last greeting (compare final rendered line, not template)
  let picked: string;
  let attempts = 0;
  do {
    const idx = Math.floor(rng() * pool.length);
    picked = pool[idx]!;
    attempts++;
  } while (picked === memory.lastGreeting && pool.length > 1 && attempts < 10);

  // If after retries we still got the same line and pool has another option, pick the next one
  if (picked === memory.lastGreeting && pool.length > 1) {
    const currentIdx = pool.indexOf(picked);
    const nextIdx = (currentIdx + 1) % pool.length;
    picked = pool[nextIdx]!;
  }

  return picked;
}

function greetingTemplates(lang: 'en' | 'hi'): {
  firstVisit: string[];
  afterWinning: string[];
  afterLosing: string[];
  afterPossessed: string[];
  longStreak: string[];
} {
  if (lang === 'hi') {
    return {
      firstVisit: [
        'तुम नए हो। देखते हैं तुम कितनी देर टिकते हो।',
        'एक और आत्मा आई है। स्वागत है।',
        'पहली रात। ये आख़िरी नहीं होगी।',
      ],
      afterWinning: [
        'तुम फिर आए हो। किस्मत लाए हो या दिमाग़?',
        'पिछली बार जीते थे। अब देखते हैं।',
        'फिर से यहाँ? साहस है।',
      ],
      afterLosing: [
        'हारने के बाद लौट आए। बहादुर हो।',
        'पिछली रात तुम हारे थे। फिर से कोशिश करो।',
        'मैं जीता था। तुम फिर आए हो?',
      ],
      afterPossessed: [
        'पिछली बार तुम भूत थे। अब?',
        'तुमने सबको मूर्ख बनाया था। आज देखते हैं।',
        'भूत से इंसान। अच्छा बदलाव।',
      ],
      longStreak: [
        'तीसरी बार। तुम नहीं थकते?',
        'तुम मुझसे डरते नहीं। अच्छा है।',
        'तुम्हारी लकीर लंबी है। देखते हैं।',
      ],
    };
  }

  return {
    firstVisit: [
      'You are new. Let us see how long you last.',
      'Another soul arrives. Welcome.',
      'First night. It will not be the last.',
    ],
    afterWinning: [
      'You came back. Was it luck or wit?',
      'You won last time. We shall see.',
      'Here again? Brave.',
    ],
    afterLosing: [
      'You lost and yet you return. Brave.',
      'Last night you lost. Try again.',
      'I won. You came back?',
    ],
    afterPossessed: [
      'Last time you were the Possessed. And now?',
      'You fooled them all. Let us see today.',
      'Possessed to Human. A change.',
    ],
    longStreak: [
      'Third time. You do not tire?',
      'You do not fear me. Good.',
      'Your streak is long. We shall see.',
    ],
  };
}
