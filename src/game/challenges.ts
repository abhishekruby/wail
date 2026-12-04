import type { ChallengeType, RNG } from './types.js';

// Re-export ChallengeType for convenience.
export type { ChallengeType };

/**
 * List of all challenge types (R42).
 */
export const CHALLENGES: ChallengeType[] = ['spell', 'flame', 'sigil', 'lying', 'wisps', 'knocks', 'song'];

/**
 * Data for the song challenge.
 * The sequence is 4 rune indices (0-3).
 */
export type SongData = {
  sequence: number[];
};

/**
 * Data for the knocks challenge.
 * The count is a random number between 4 and 8 inclusive.
 */
export type KnocksData = {
  count: number;
};

/**
 * Data for the spell ritual (R42.1).
 * The word is chosen from a pool, letters are indices 0-25 for A-Z.
 */
export type SpellData = {
  word: string;
  letters: number[];
};

/**
 * Data for the flame ritual (R42.1).
 * The gusts count increases with night difficulty.
 */
export type FlameData = {
  gusts: number;
};

/**
 * Data for the sigil ritual (R42.1).
 * The path is normalized points (0-1), tolerance is in pixels.
 */
export type SigilData = {
  path: Array<{ x: number; y: number }>;
  tolerance: number;
};

/**
 * Data for the lying candle ritual (R42.1).
 * The liar is an index 0..count-1.
 */
export type LyingCandleData = {
  count: number;
  liar: number;
};

/**
 * Data for the wisps ritual (R42.1).
 * The pale count is the target, red is for difficulty.
 */
export type WispsData = {
  pale: number;
  red: number;
};

/**
 * Data for the riddle ritual (R44.3).
 * The question is an eerie arithmetic word problem.
 * The choices are 4 numbers (shuffled), answer is the index (0-3) of the correct choice.
 */
export type RiddleData = {
  question: string;
  choices: number[];
  answer: number;
};

/**
 * Data for the sequence ritual (R44.3).
 * The items are 4-5 elements showing a pattern (numbers or letters).
 * The choices are 4 possible next items (shuffled), answer is the value (not index).
 */
export type SequenceData = {
  items: Array<number | string>;
  choices: Array<number | string>;
  answer: number | string;
};

/**
 * Union of all challenge data types.
 */
export type ChallengeData = SongData | KnocksData | SpellData | FlameData | SigilData | LyingCandleData | WispsData | RiddleData | SequenceData;

/**
 * Generate a song challenge: 4 random rune indices (0-3).
 *
 * @param rng - injected RNG function
 * @returns SongData with a 4-element sequence
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateSong(rng);
 * // data.sequence === [1, 3, 0, 2]
 */
export function generateSong(rng: RNG): SongData {
  const sequence: number[] = [];
  for (let i = 0; i < 4; i++) {
    sequence.push(Math.floor(rng() * 4));
  }
  return { sequence };
}

/**
 * Check if a player's input matches the Ghost's song pattern exactly.
 *
 * @param data - the Ghost's song data
 * @param input - the player's input sequence
 * @returns true if the input matches the sequence exactly, false otherwise
 *
 * @example
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 0, 3]) // true
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 0]) // false (incomplete)
 * checkSong({ sequence: [1, 2, 0, 3] }, [1, 2, 1, 3]) // false (mismatch at index 2)
 */
export function checkSong(data: SongData, input: number[]): boolean {
  if (input.length !== data.sequence.length) {
    return false;
  }
  for (let i = 0; i < data.sequence.length; i++) {
    if (input[i] !== data.sequence[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Generate a knocks challenge: random count between 4 and 8 inclusive.
 *
 * @param rng - injected RNG function
 * @returns KnocksData with a count in [4, 8]
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateKnocks(rng);
 * // data.count in [4, 5, 6, 7, 8]
 */
export function generateKnocks(rng: RNG): KnocksData {
  const count = 4 + Math.floor(rng() * 5); // 4, 5, 6, 7, or 8
  return { count };
}

/**
 * Check if a player's knock count matches the Ghost's knocks exactly.
 *
 * @param data - the Ghost's knocks data
 * @param input - the player's counted knocks
 * @returns true if the input matches the count exactly, false otherwise
 *
 * @example
 * checkKnocks({ count: 5 }, 5) // true
 * checkKnocks({ count: 5 }, 6) // false
 */
export function checkKnocks(data: KnocksData, input: number): boolean {
  return input === data.count;
}

/**
 * Pick a ritual for the current round (R42.3, Part F, R44.2, R44.3).
 * Rotation is riddle, sequence, spell, flame, lying, knocks (wisps, song, and sigil excluded).
 * Never repeats the same ritual within the last two: exclude both entries of lastTwo
 * when at least 3 rituals remain available.
 *
 * @param night - the night number (1-based)
 * @param lastTwo - array of the previous two ritual types (most recent last)
 * @param rng - injected RNG function
 * @returns a ChallengeType that excludes the last two rituals (if 3+ remain)
 *
 * @example
 * const rng = seededRNG(42);
 * const ritual = pickRitual(1, ['riddle', 'spell'], rng);
 * // ritual !== 'riddle' and ritual !== 'spell'
 */
export function pickRitual(night: number, lastTwo: ChallengeType[], rng: RNG): ChallengeType {
  // R44.3: add riddle and sequence to rotation
  const rotation: ChallengeType[] = ['riddle', 'sequence', 'spell', 'flame', 'lying', 'knocks'];
  
  const excludeSet = new Set(lastTwo);
  const available = rotation.filter((c) => !excludeSet.has(c));
  
  // If fewer than 3 rituals remain after exclusion, ignore all excludes and use all rotation rituals
  const finalAvailable = available.length >= 3 ? available : rotation;
  
  const idx = Math.floor(rng() * finalAvailable.length);
  return finalAvailable[idx]!;
}

/**
 * Word pool for spell ritual.
 */
const SPELL_WORDS = ['VEIL', 'MIST', 'BONE', 'HUSH', 'OMEN', 'GRAVE', 'DUSK', 'ECHO', 'LOST', 'WAIL'];

/**
 * Riddle templates for brain-game ritual (R44.3.1).
 * Placeholders: {a}, {b}, {c} for numbers.
 */
const RIDDLE_TEMPLATES = {
  oneStep: [
    '{a} candles burn. The Ghost snuffs {b}. How many burn now?',
    '{a} spirits gather. {b} depart through the veil. How many remain?',
    'The table holds {a} bones. The Ghost removes {b}. How many are left?',
    '{a} wisps appear. The Ghost banishes {b}. How many linger?',
    'Midnight strikes {a} times. The Ghost counts back {b}. What hour remains?',
  ],
  twoStep: [
    '{a} candles burn. The Ghost snuffs {b}, then lights {c} more. How many burn now?',
    '{a} spirits gather. {b} depart, then {c} more arrive. How many stand at the table?',
    'The séance has {a} participants. {b} leave, then {c} join. How many now?',
    '{a} runes glow. The Ghost dims {b}, then brightens {c}. How many shine?',
    'The clock shows {a}. It loses {b} hours, then gains {c}. What time now?',
  ],
  twoStepMult: [
    '{a} candles burn. The Ghost snuffs {b}, then {m} what remains. How many burn now?',
    '{a} spirits gather. {b} depart, then the Ghost {m} what remains. How many stand now?',
    'The table has {a} skulls. The Ghost takes {b}, then {m} what is left. How many skulls now?',
    '{a} wisps drift. The Ghost banishes {b}, then {m} the rest. How many wisps?',
    'The Ghost counts {a} heartbeats. After {b} stop, the Ghost {m} the rest. How many beats now?',
  ],
};

/**
 * Generate a riddle ritual: arithmetic word problem with 4 answer choices (R44.3.1).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns RiddleData with question, choices, and answer index
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateRiddle(1, rng);
 * // data: { question: "Seven candles burn. The Ghost snuffs 3. How many burn now?", choices: [4, 3, 5, 10], answer: 1 }
 */
export function generateRiddle(night: number, rng: RNG): RiddleData {
  let template: string;
  let correctAnswer: number;
  let wrongOrderResult: number;

  if (night === 1) {
    // One step: simple subtraction, small numbers 5-12
    // G3: Ensure b <= a - 1 so that a - b >= 1 (at least 1 remains)
    const a = 5 + Math.floor(rng() * 8); // 5-12
    const b = 2 + Math.floor(rng() * Math.min(a - 1 - 2 + 1, 6)); // 2 to min(a-1, 7), ensuring a - b >= 1
    correctAnswer = a - b;
    wrongOrderResult = b; // common mistake: just the subtracted number
    const templates = RIDDLE_TEMPLATES.oneStep;
    template = templates[Math.floor(rng() * templates.length)]!
      .replace('{a}', String(a))
      .replace('{b}', String(b));
  } else if (night <= 3) {
    // Two step: subtract then add, numbers 3-10
    // G3: Ensure b <= a - 1 so that a - b >= 1 before adding c
    const a = 5 + Math.floor(rng() * 6); // 5-10
    const b = 2 + Math.floor(rng() * Math.min(a - 1 - 2 + 1, 4)); // 2 to min(a-1, 5), ensuring a - b >= 1
    const c = 2 + Math.floor(rng() * 5); // 2-6
    correctAnswer = a - b + c;
    wrongOrderResult = a + b + c; // common mistake: add all three
    const templates = RIDDLE_TEMPLATES.twoStep;
    template = templates[Math.floor(rng() * templates.length)]!
      .replace('{a}', String(a))
      .replace('{b}', String(b))
      .replace('{c}', String(c));
  } else {
    // Two step with multiplication: subtract then multiply, numbers 3-8
    // G3: Ensure a - b >= 2 so that (a - b) * 2 >= 4
    const a = 5 + Math.floor(rng() * 4); // 5-8
    const b = 2 + Math.floor(rng() * Math.min(a - 2 - 2 + 1, 3)); // 2 to min(a-2, 4), ensuring a - b >= 2
    const mult = 2 + Math.floor(rng() * 2); // 2 or 3
    correctAnswer = (a - b) * mult;
    wrongOrderResult = a - b; // common mistake: forget to multiply
    
    // Use only unambiguous multiplier words: 'doubles' (multiply by 2) or 'triples' (multiply by 3)
    const multWord = mult === 2 ? 'doubles' : 'triples';
    
    const templates = RIDDLE_TEMPLATES.twoStepMult;
    template = templates[Math.floor(rng() * templates.length)]!
      .replace('{a}', String(a))
      .replace('{b}', String(b))
      .replace('{m}', multWord);
  }

  // Generate 4 distinct choices deterministically (no loop that depends on rng)
  // Candidates: [answer, decoy, answer+1, answer-1, answer+2, answer-2, answer+3, answer+4, ...]
  const candidates = [
    correctAnswer,
    wrongOrderResult,
    correctAnswer + 1,
    Math.max(0, correctAnswer - 1),
    correctAnswer + 2,
    Math.max(0, correctAnswer - 2),
    correctAnswer + 3,
    correctAnswer + 4
  ];
  
  // Dedupe and take first 4
  const distinctCandidates = Array.from(new Set(candidates));
  let choices = distinctCandidates.slice(0, 4);

  // Shuffle choices
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
  }

  const answer = choices.indexOf(correctAnswer);
  return { question: template, choices, answer };
}

/**
 * Check if the player chose the correct riddle answer (R44.3).
 *
 * @param data - the Ghost's riddle data
 * @param input - the index (0-3) of the choice the player tapped
 * @returns true if input === answer, false otherwise
 */
export function checkRiddle(data: RiddleData, input: number): boolean {
  return input === data.answer;
}

/**
 * Generate a sequence ritual: find the next item in a pattern (R44.3.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns SequenceData with items, choices, and answer value
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateSequence(1, rng);
 * // data: { items: [2, 4, 6, 8], choices: [10, 9, 11, 7], answer: 10 }
 */
export function generateSequence(night: number, rng: RNG): SequenceData {
  const patternType = Math.floor(rng() * 3);
  let items: Array<number | string>;
  let answer: number | string;
  let wrongPattern: number | string;

  if (night === 1) {
    // Simple steps: +k
    const start = 1 + Math.floor(rng() * 5); // 1-5
    const step = 1 + Math.floor(rng() * 3); // 1-3
    items = [start, start + step, start + step * 2, start + step * 3];
    answer = start + step * 4;
    wrongPattern = start + step * 3 + 1; // off by one
  } else {
    if (patternType === 0) {
      // Alternating steps: +a, -b, +a, -b
      const start = 2 + Math.floor(rng() * 4); // 2-5
      const stepA = 2 + Math.floor(rng() * 2); // 2-3
      const stepB = 1;
      items = [start, start + stepA, start + stepA - stepB, start + stepA - stepB + stepA, start + stepA - stepB + stepA - stepB];
      answer = (items[items.length - 1] as number) + stepA;
      wrongPattern = (items[items.length - 1] as number) + 1;
    } else if (patternType === 1) {
      // Doubling: *2
      const start = 2 + Math.floor(rng() * 2); // 2-3
      items = [start, start * 2, start * 4, start * 8];
      answer = start * 16;
      wrongPattern = (items[items.length - 1] as number) + start * 2; // wrong: add instead of multiply
    } else {
      // Letters skipping: A, C, E, G (every 2nd letter)
      const skip = 1 + Math.floor(rng() * 2); // 1-2
      const startChar = 65 + Math.floor(rng() * 10); // A-J
      items = [
        String.fromCharCode(startChar),
        String.fromCharCode(startChar + skip + 1),
        String.fromCharCode(startChar + (skip + 1) * 2),
        String.fromCharCode(startChar + (skip + 1) * 3),
      ];
      answer = String.fromCharCode(startChar + (skip + 1) * 4);
      wrongPattern = String.fromCharCode(startChar + (skip + 1) * 3 + 1); // wrong: next letter with no skip
    }
  }

  // Generate 4 distinct choices deterministically (no loop that depends on rng)
  const prevItem = items[items.length - 1]!;
  let choices: Array<number | string>;

  if (typeof answer === 'number') {
    // Candidates: [answer, prevItem, wrongPattern, answer+1, answer-1, answer+2, answer-2, ...]
    const candidates = [
      answer,
      prevItem as number,
      wrongPattern as number,
      (answer as number) + 1,
      Math.max(0, (answer as number) - 1),
      (answer as number) + 2,
      Math.max(0, (answer as number) - 2),
      (answer as number) + 3
    ];
    // Dedupe and take first 4
    const distinctCandidates = Array.from(new Set(candidates));
    choices = distinctCandidates.slice(0, 4);
  } else {
    // Letters: [answer, prevItem, wrongPattern, answer+1, answer-1, answer+2, answer-2, ...]
    const candidates = [
      answer,
      prevItem as string,
      wrongPattern as string,
      String.fromCharCode((answer as string).charCodeAt(0) + 1),
      String.fromCharCode((answer as string).charCodeAt(0) - 1),
      String.fromCharCode((answer as string).charCodeAt(0) + 2),
      String.fromCharCode((answer as string).charCodeAt(0) - 2),
      String.fromCharCode((answer as string).charCodeAt(0) + 3)
    ].filter(c => typeof c === 'string' && c.charCodeAt(0) >= 65 && c.charCodeAt(0) <= 90);
    // Dedupe and take first 4
    const distinctCandidates = Array.from(new Set(candidates));
    choices = distinctCandidates.slice(0, 4);
  }

  // Shuffle choices
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j]!, choices[i]!];
  }

  return { items, choices, answer };
}

/**
 * Check if the player chose the correct sequence answer (R44.3).
 *
 * @param data - the Ghost's sequence data
 * @param input - the value (number or string) the player tapped
 * @returns true if input === answer, false otherwise
 */
export function checkSequence(data: SequenceData, input: number | string): boolean {
  return input === data.answer;
}

/**
 * Generate a spell ritual: 3-5 letters from an eerie word (R42.1, R42.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns SpellData with word and letter indices (0-25 for A-Z)
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateSpell(1, rng);
 * // data.letters.length === 3 (night 1-2)
 */
export function generateSpell(night: number, rng: RNG): SpellData {
  const length = night <= 2 ? 3 : night <= 4 ? 4 : 5;
  const word = SPELL_WORDS[Math.floor(rng() * SPELL_WORDS.length)]!;
  const letters = word.slice(0, length).split('').map((c) => c.charCodeAt(0) - 65);
  return { word, letters };
}

/**
 * Check if a player's spell input matches the Ghost's letters exactly (R42.4).
 *
 * @param data - the Ghost's spell data
 * @param input - the player's tapped letter indices
 * @returns true if input matches data.letters exactly, false otherwise
 */
export function checkSpell(data: SpellData, input: number[]): boolean {
  if (input.length !== data.letters.length) return false;
  for (let i = 0; i < data.letters.length; i++) {
    if (input[i] !== data.letters[i]) return false;
  }
  return true;
}

/**
 * Calculate how many correct letters were entered before the first mistake (R42).
 *
 * @param data - the Ghost's spell data
 * @param input - the player's tapped letter indices
 * @returns count of correct prefix letters
 */
export function checkSpellNearMiss(data: SpellData, input: number[]): number {
  let correct = 0;
  for (let i = 0; i < Math.min(input.length, data.letters.length); i++) {
    if (input[i] === data.letters[i]) correct++;
    else break;
  }
  return correct;
}

/**
 * Generate a flame ritual: 2-6 gusts depending on night (R42.1, R42.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function (unused, included for consistency)
 * @returns FlameData with gusts count
 */
export function generateFlame(night: number, rng: RNG): FlameData {
  const gusts = night <= 2 ? 2 : night <= 4 ? 4 : 6;
  return { gusts };
}

/**
 * Check if a player held the flame for at least 4.8 seconds (R42.4).
 *
 * @param onTimeMs - milliseconds the pointer was on the flame
 * @returns true if >= 4800 ms (allowing 200 ms margin), false otherwise
 */
export function checkFlame(onTimeMs: number): boolean {
  return onTimeMs >= 4800;
}

/**
 * Calculate how many seconds the flame was held (R42).
 *
 * @param onTimeMs - milliseconds the pointer was on the flame
 * @returns seconds held (floored)
 */
export function checkFlameNearMiss(onTimeMs: number): number {
  return Math.floor(onTimeMs / 1000);
}

/**
 * Helper: calculate distance from point to line segment.
 */
function distanceToSegment(p: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

/**
 * Helper: generate a sigil path based on shape.
 */
function makePath(shape: 'spiral' | 'zigzag' | 'loop', rng: RNG): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [];
  const count = 8 + Math.floor(rng() * 5); // 8-12 points
  
  if (shape === 'spiral') {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 3;
      const radius = 0.15 + (i / count) * 0.3;
      points.push({
        x: 0.5 + Math.cos(angle) * radius,
        y: 0.5 + Math.sin(angle) * radius,
      });
    }
  } else if (shape === 'zigzag') {
    for (let i = 0; i < count; i++) {
      points.push({
        x: 0.2 + (i / (count - 1)) * 0.6,
        y: 0.3 + (i % 2) * 0.4,
      });
    }
  } else { // loop
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      points.push({
        x: 0.5 + Math.cos(angle) * 0.3,
        y: 0.5 + Math.sin(angle) * 0.3,
      });
    }
  }
  
  return points;
}

/**
 * Generate a sigil ritual: path and tolerance based on night (R42.1, R42.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns SigilData with normalized path points and tolerance
 */
export function generateSigil(night: number, rng: RNG): SigilData {
  const tolerance = night <= 2 ? 30 : night <= 4 ? 20 : 15;
  const shape = night <= 2 ? 'spiral' : night <= 4 ? 'zigzag' : 'loop';
  const path = makePath(shape, rng);
  return { path, tolerance };
}

/**
 * Check what percentage of the sigil path was traced correctly (R42.4).
 *
 * @param traced - array of points the player traced (normalized 0-1)
 * @param data - the Ghost's sigil data
 * @returns percent traced (0-100). Win if >= 85%.
 */
export function checkSigil(traced: Array<{ x: number; y: number }>, data: SigilData): number {
  if (traced.length === 0) return 0;
  
  let covered = 0;
  for (let i = 0; i < data.path.length - 1; i++) {
    const a = data.path[i]!;
    const b = data.path[i + 1]!;
    
    // Check if any traced point is within tolerance of this segment
    for (const p of traced) {
      const dist = distanceToSegment(p, a, b);
      if (dist <= data.tolerance / 1000) { // normalize tolerance to 0-1 scale
        covered++;
        break;
      }
    }
  }
  
  return Math.floor((covered / (data.path.length - 1)) * 100);
}

/**
 * Generate a lying candle ritual: 5-7 candles with one liar (R42.1, R42.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns LyingCandleData with count and liar index
 */
export function generateLyingCandle(night: number, rng: RNG): LyingCandleData {
  const count = night <= 2 ? 5 : night <= 4 ? 6 : 7;
  const liar = Math.floor(rng() * count);
  return { count, liar };
}

/**
 * Check if the player tapped the lying candle (R42.4).
 *
 * @param data - the Ghost's lying candle data
 * @param tapped - the index of the candle the player tapped
 * @returns true if tapped === liar, false otherwise
 */
export function checkLyingCandle(data: LyingCandleData, tapped: number): boolean {
  return tapped === data.liar;
}

/**
 * Generate a wisps ritual: 4-8 pale wisps with extra red (R42.1, R42.2).
 *
 * @param night - the night number (1-based)
 * @param rng - injected RNG function (unused, included for consistency)
 * @returns WispsData with pale target count and red count
 */
export function generateWisps(night: number, rng: RNG): WispsData {
  const pale = night <= 2 ? 4 : night <= 4 ? 6 : 8;
  const red = pale + 2;
  return { pale, red };
}

/**
 * Check if the player tapped enough pale wisps with no red (R42.4).
 *
 * @param paleTapped - count of pale wisps tapped
 * @param redTapped - count of red wisps tapped
 * @param data - the Ghost's wisps data
 * @returns true if paleTapped >= pale && redTapped === 0, false otherwise
 */
export function checkWisps(paleTapped: number, redTapped: number, data: WispsData): boolean {
  return paleTapped >= data.pale && redTapped === 0;
}

/**
 * Calculate near-miss feedback for wisps (R42).
 *
 * @param paleTapped - count of pale wisps tapped
 * @param redTapped - count of red wisps tapped
 * @returns object with pale and red counts
 */
export function checkWispsNearMiss(paleTapped: number, redTapped: number): { pale: number; red: number } {
  return { pale: paleTapped, red: redTapped };
}

/**
 * Calculate near-miss feedback for knocks (R42.4).
 *
 * @param data - the Ghost's knocks data
 * @param input - the player's counted knocks
 * @returns how many correct (1 if exact match, 0 otherwise)
 */
export function checkKnocksNearMiss(data: KnocksData, input: number): number {
  return input === data.count ? 1 : 0;
}

/**
 * Calculate near-miss feedback for song (R42.4).
 *
 * @param data - the Ghost's song data
 * @param input - the player's input sequence
 * @returns count of correct notes in correct positions
 */
export function checkSongNearMiss(data: SongData, input: number[]): number {
  let correct = 0;
  for (let i = 0; i < Math.min(data.sequence.length, input.length); i++) {
    if (data.sequence[i] === input[i]) correct++;
  }
  return correct;
}

/**
 * Generate challenge data for a given ritual kind (R42, R44.3).
 * This is a unified entry point used by both play-alone and multiplayer modes.
 *
 * @param kind - the ritual type
 * @param night - the night number (1-based)
 * @param rng - injected RNG function
 * @returns ChallengeData matching the kind
 *
 * @example
 * const rng = seededRNG(42);
 * const data = generateRitual('spell', 1, rng);
 * // data: SpellData
 */
export function generateRitual(kind: ChallengeType, night: number, rng: RNG): ChallengeData {
  if (kind === 'song') {
    return generateSong(rng);
  } else if (kind === 'knocks') {
    return generateKnocks(rng);
  } else if (kind === 'spell') {
    return generateSpell(night, rng);
  } else if (kind === 'flame') {
    return generateFlame(night, rng);
  } else if (kind === 'sigil') {
    return generateSigil(night, rng);
  } else if (kind === 'lying') {
    return generateLyingCandle(night, rng);
  } else if (kind === 'wisps') {
    return generateWisps(night, rng);
  } else if (kind === 'riddle') {
    return generateRiddle(night, rng);
  } else {
    // kind === 'sequence'
    return generateSequence(night, rng);
  }
}
