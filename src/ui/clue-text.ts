/**
 * Unified clue text formatter (FR8.2) with eerie phrase pools (R40)
 * One formatter for all clue display: HoldToSee, CluePanel, bot claims.
 * Seat 0 is formatted as t.you; other seats use names[i].
 */

import type { HushClue } from '../game/types.js';
import type { Strings } from './i18n/en.js';

/**
 * Phrase pools for each clue kind (R40).
 * Each pool has at least 5 eerie phrasings. The picker uses a seed to avoid repetition.
 */
type PhrasePools = {
  human: readonly string[];
  'one-of-2': readonly string[];
  'one-of-3': readonly string[];
  'next-to': readonly string[];
  'same-side': readonly string[];
  apart: readonly string[];
  'far-from': readonly string[];
};

/**
 * English phrase pools (R40, R44.4).
 * Each phrase has {name} placeholders for player names.
 * 2-seat one-of phrasings are accusatory (R44.4).
 */
const PHRASE_POOLS_EN: PhrasePools = {
  human: [
    "{name}'s shadow is their own",
    'A pure heart beats beside you: {name}',
    'The light touches {name}',
    '{name} walks in truth',
    'The Ghost whispers: {name} is not mine',
  ],
  'one-of-2': [
    'One of two hands holds the knife: {a} or {b}',
    'The Ghost whispers two names: {a}… or {b}',
    'Between {a} and {b}, one belongs to me',
    'The Ghost accuses: {a} or {b}',
    'Two faces. One lies. {a} or {b}',
  ],
  'one-of-3': [
    'One of {a}, {b} and {c} is mine',
    'Among {a}, {b} and {c}, the Ghost claims one',
    'One shadow among three: {a}, {b}, {c}',
    'The cold hand touches one of {a}, {b}, {c}',
    'One heart among {a}, {b}, {c} beats for me',
  ],
  'next-to': [
    'A cold hand rests beside {name}',
    "The Possessed sits at {name}'s side",
    "One of {name}'s neighbors is mine",
    'Death brushes against {name}',
    'The darkness sits near {name}',
  ],
  'same-side': [
    '{a} and {b} stand together',
    '{a} and {b} share a fate',
    'The same thread binds {a}, {b}',
    '{a} and {b} walk the same path',
    'One truth unites {a} and {b}',
  ],
  apart: [
    '{a} and {b} stand on opposite sides',
    'One of {a}, {b} is mine, not both',
    'Either {a} or {b}, never both',
    '{a} and {b} face each other across the void',
    'The scale tips: {a} or {b}',
  ],
  'far-from': [
    'The Possessed does not sit beside {name}',
    'No shadow touches {name}',
    "Death avoids {name}'s side",
    '{name} sits far from darkness',
    'The cold does not reach {name}',
  ],
};

/**
 * Hindi phrase pools (R40, R37, R44.4).
 * Parallel translations of the English pools.
 * 2-seat one-of phrasings are accusatory (R44.4).
 */
const PHRASE_POOLS_HI: PhrasePools = {
  human: [
    '{name} की परछाई उनकी अपनी है',
    'एक शुद्ध हृदय आपके पास धड़कता है: {name}',
    'रोशनी {name} को छूती है',
    '{name} सच्चाई में चलते हैं',
    'भूत फुसफुसाता है: {name} मेरा नहीं है',
  ],
  'one-of-2': [
    'दो हाथों में से एक में चाकू है: {a} या {b}',
    'भूत दो नाम फुसफुसाता है: {a}… या {b}',
    '{a} और {b} में से, एक मेरा है',
    'भूत आरोप लगाता है: {a} या {b}',
    'दो चेहरे। एक झूठ। {a} या {b}',
  ],
  'one-of-3': [
    '{a}, {b} और {c} में से एक मेरा है',
    '{a}, {b} और {c} में से, भूत एक को दावा करता है',
    'तीन में से एक परछाई: {a}, {b}, {c}',
    'ठंडा हाथ {a}, {b}, {c} में से एक को छूता है',
    '{a}, {b}, {c} में से एक दिल मेरे लिए धड़कता है',
  ],
  'next-to': [
    'एक ठंडा हाथ {name} के बगल में है',
    'भूत {name} के पास बैठा है',
    '{name} के पड़ोसियों में से एक मेरा है',
    'मृत्यु {name} के खिलाफ ब्रश करती है',
    'अंधेरा {name} के पास बैठा है',
  ],
  'same-side': [
    '{a} और {b} एक साथ खड़े हैं',
    '{a} और {b} एक भाग्य साझा करते हैं',
    'वही धागा {a}, {b} को बांधता है',
    '{a} और {b} एक ही रास्ते पर चलते हैं',
    'एक सच्चाई {a} और {b} को एकजुट करती है',
  ],
  apart: [
    '{a} और {b} विपरीत पक्षों पर खड़े हैं',
    '{a}, {b} में से एक मेरा है, दोनों नहीं',
    'या तो {a} या {b}, कभी दोनों नहीं',
    '{a} और {b} शून्य के पार एक दूसरे का सामना करते हैं',
    'तराजू झुकती है: {a} या {b}',
  ],
  'far-from': [
    'भूत {name} के बगल में नहीं बैठा है',
    'कोई परछाई {name} को नहीं छूती',
    'मृत्यु {name} के पक्ष से बचती है',
    '{name} अंधेरे से दूर बैठे हैं',
    'ठंड {name} तक नहीं पहुंचती',
  ],
};

/**
 * Pick a phrase from a pool using a seed, avoiding the last index used.
 * 
 * @param kind - Clue kind key
 * @param seed - Seed for deterministic selection (game seed XOR round)
 * @param lastIndex - The last index used for this kind in this game (from replay memory), or -1 if first use
 * @param lang - Language ('en' or 'hi')
 * @returns Object with the phrase template and the index used
 */
function pickPhrase(
  kind: keyof PhrasePools,
  seed: number,
  lastIndex: number,
  lang: 'en' | 'hi'
): { phrase: string; index: number } {
  const pools = lang === 'hi' ? PHRASE_POOLS_HI : PHRASE_POOLS_EN;
  const pool = pools[kind];
  
  // Use the seed to pick an index, avoiding lastIndex if possible
  let index = Math.abs(seed) % pool.length;
  
  // If we landed on the last index and there are other options, pick the next one
  if (index === lastIndex && pool.length > 1) {
    index = (index + 1) % pool.length;
  }
  
  return { phrase: pool[index]!, index };
}

/**
 * Replace placeholders in a phrase template with actual names.
 * 
 * @param template - Phrase template with {name}, {a}, {b}, {c} placeholders
 * @param replacements - Map of placeholder keys to replacement values
 * @returns Phrase with all placeholders replaced
 */
function fillTemplate(template: string, replacements: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(replacements)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, 'g'), value);
  }
  return result;
}

/**
 * Format a clue as eerie text using phrase pools (R40).
 * 
 * @param clue - The clue to format
 * @param names - Player names array (index 0 is the human player)
 * @param t - Translation strings
 * @param seed - Seed for phrase selection (game seed XOR round)
 * @param lastIndex - Last index used for this clue kind in this game, or -1
 * @param lang - Language code ('en' or 'hi')
 * @returns Object with eerie phrase and the index used
 */
export function clueText(
  clue: HushClue,
  names: readonly string[],
  t: Strings,
  seed: number = 0,
  lastIndex: number = -1,
  lang: 'en' | 'hi' = 'en'
): { text: string; index: number } {
  const name = (i: number): string => (i === 0 ? t.you : names[i] || t.playerN(i + 1));

  let kind: keyof PhrasePools;
  let replacements: Record<string, string>;

  switch (clue.kind) {
    case 'human':
      kind = 'human';
      replacements = { name: name(clue.a) };
      break;

    case 'one-of':
      if (clue.ids.length === 2) {
        kind = 'one-of-2';
        replacements = { a: name(clue.ids[0]!), b: name(clue.ids[1]!) };
      } else {
        kind = 'one-of-3';
        replacements = {
          a: name(clue.ids[0]!),
          b: name(clue.ids[1]!),
          c: name(clue.ids[2]!),
        };
      }
      break;

    case 'next-to':
      kind = 'next-to';
      replacements = { name: name(clue.a) };
      break;

    case 'same-side':
      kind = 'same-side';
      replacements = { a: name(clue.a), b: name(clue.b) };
      break;
  }

  const { phrase, index } = pickPhrase(kind, seed, lastIndex, lang);
  const text = fillTemplate(phrase, replacements);
  return { text, index };
}

/**
 * Format a clue as plain wording (R40.1).
 * This is the unambiguous, logical version shown below the eerie phrasing.
 * 
 * @param clue - The clue to format
 * @param names - Player names array
 * @param t - Translation strings
 * @returns Plain wording of the clue
 */
export function clueTextPlain(clue: HushClue, names: readonly string[], t: Strings): string {
  const name = (i: number): string => (i === 0 ? t.you : names[i] || t.playerN(i + 1));

  switch (clue.kind) {
    case 'human':
      return t.clueHumanName(name(clue.a));

    case 'one-of':
      if (clue.ids.length === 2) {
        return t.clueOneOf2Names(name(clue.ids[0]!), name(clue.ids[1]!));
      } else {
        return t.clueOneOf3Names(name(clue.ids[0]!), name(clue.ids[1]!), name(clue.ids[2]!));
      }

    case 'next-to':
      return t.clueNextToName(name(clue.a));

    case 'same-side':
      return t.clueSameSideNames(name(clue.a), name(clue.b));
  }
}

/**
 * Format a clue from a specific seat's perspective (for end screen display).
 * Seat 0 uses t.you; other seats use their actual names.
 * 
 * @param clue - The clue to format
 * @param names - Player names array
 * @param selfSeat - The seat this clue belongs to (0-N)
 * @param t - Translation strings
 * @param seed - Seed for phrase selection (game seed XOR round)
 * @param lastIndex - Last index used for this clue kind, or -1
 * @param lang - Language code ('en' or 'hi')
 * @returns Object with eerie phrase and the index used
 * 
 * @example
 * // Seat 1 (Mia) has a clue "Lena and Sam are on the same side"
 * clueTextForSeat({ kind: 'same-side', a: 2, b: 3 }, ['You', 'Mia', 'Lena', 'Sam', 'Ravi'], 1, t)
 * // returns eerie phrasing with Lena and Sam (third person, no "You")
 * 
 * @example
 * // Seat 0 (You) has a clue "Mia is human"
 * clueTextForSeat({ kind: 'human', a: 1 }, ['You', 'Mia', 'Lena', 'Sam', 'Ravi'], 0, t)
 * // returns eerie phrasing with Mia (keeps "You" as t.you, not shown in names)
 */
export function clueTextForSeat(
  clue: HushClue,
  names: readonly string[],
  selfSeat: number,
  t: Strings,
  seed: number = 0,
  lastIndex: number = -1,
  lang: 'en' | 'hi' = 'en'
): { text: string; index: number } {
  // For seat 0, keep t.you; for others, use actual names (never "You")
  const name = (i: number): string => {
    if (selfSeat === 0 && i === 0) {
      return t.you;
    }
    return names[i] || t.playerN(i + 1);
  };

  let kind: keyof PhrasePools;
  let replacements: Record<string, string>;

  switch (clue.kind) {
    case 'human':
      kind = 'human';
      replacements = { name: name(clue.a) };
      break;

    case 'one-of':
      if (clue.ids.length === 2) {
        kind = 'one-of-2';
        replacements = { a: name(clue.ids[0]!), b: name(clue.ids[1]!) };
      } else {
        kind = 'one-of-3';
        replacements = {
          a: name(clue.ids[0]!),
          b: name(clue.ids[1]!),
          c: name(clue.ids[2]!),
        };
      }
      break;

    case 'next-to':
      kind = 'next-to';
      replacements = { name: name(clue.a) };
      break;

    case 'same-side':
      kind = 'same-side';
      replacements = { a: name(clue.a), b: name(clue.b) };
      break;
  }

  const { phrase, index } = pickPhrase(kind, seed, lastIndex, lang);
  const text = fillTemplate(phrase, replacements);
  return { text, index };
}
