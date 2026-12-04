/**
 * Property tests for riddle and sequence generators (R44.3.3, G7).
 * Tests the brain-game ritual generators to ensure they always produce valid data.
 */

import { describe, test } from 'vitest';
import * as fc from 'fast-check';
import { generateRiddle, generateSequence, checkRiddle, checkSequence } from '../../src/game/challenges.js';
import type { RNG } from '../../src/game/types.js';

/**
 * Property test: riddle data is always valid.
 * - question is a non-empty string
 * - choices is an array of 4 numbers
 * - answer is 0-3
 * - all choices are distinct
 * - all numbers < 100
 */
describe('generateRiddle property tests', () => {
  test('riddle data is always valid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);

          // question is non-empty string
          if (typeof data.question !== 'string' || data.question.length === 0) {
            throw new Error(`Expected non-empty question, got: ${data.question}`);
          }

          // choices is an array of 4 numbers
          if (!Array.isArray(data.choices) || data.choices.length !== 4) {
            throw new Error(`Expected 4 choices, got: ${data.choices.length}`);
          }

          if (!data.choices.every((c) => typeof c === 'number')) {
            throw new Error(`Expected all choices to be numbers, got: ${data.choices}`);
          }

          // answer is 0-3
          if (typeof data.answer !== 'number' || data.answer < 0 || data.answer > 3) {
            throw new Error(`Expected answer 0-3, got: ${data.answer}`);
          }

          // all choices are distinct
          const uniqueChoices = new Set(data.choices);
          if (uniqueChoices.size !== 4) {
            throw new Error(`Expected all choices to be distinct, got: ${data.choices}`);
          }

          // all numbers < 100
          if (!data.choices.every((c) => c < 100)) {
            throw new Error(`Expected all choices < 100, got: ${data.choices}`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('checkRiddle returns true for correct answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);
          const result = checkRiddle(data, data.answer);

          if (!result) {
            throw new Error(`Expected checkRiddle to return true for correct answer`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('checkRiddle returns false for wrong answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);
          const wrongIdx = (data.answer + 1) % 4;
          const result = checkRiddle(data, wrongIdx);

          if (result) {
            throw new Error(`Expected checkRiddle to return false for wrong answer`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Property test: sequence data is always valid.
 * - items is an array of 4-5 elements (numbers or strings)
 * - choices is an array of 4 elements (numbers or strings)
 * - answer is among the choices
 * - all choices are distinct
 * - if items are numbers, they are < 100
 */
describe('generateSequence property tests', () => {
  test('sequence data is always valid', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateSequence(night, rng);

          // items has 4-5 elements
          if (!Array.isArray(data.items) || data.items.length < 4 || data.items.length > 5) {
            throw new Error(`Expected 4-5 items, got: ${data.items.length}`);
          }

          // choices has 4 elements
          if (!Array.isArray(data.choices) || data.choices.length !== 4) {
            throw new Error(`Expected 4 choices, got: ${data.choices.length}`);
          }

          // answer is among choices
          if (!data.choices.includes(data.answer)) {
            throw new Error(`Expected answer to be among choices, got: ${data.answer}`);
          }

          // all choices are distinct
          const uniqueChoices = new Set(data.choices);
          if (uniqueChoices.size !== 4) {
            throw new Error(`Expected all choices to be distinct, got: ${data.choices}`);
          }

          // if items are numbers, they are < 100
          if (data.items.every((item) => typeof item === 'number')) {
            if (!data.items.every((item) => (item as number) < 100)) {
              throw new Error(`Expected all number items < 100, got: ${data.items}`);
            }
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('checkSequence returns true for correct answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateSequence(night, rng);
          const result = checkSequence(data, data.answer);

          if (!result) {
            throw new Error(`Expected checkSequence to return true for correct answer`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('checkSequence returns false for wrong answer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 5 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateSequence(night, rng);
          // Find a wrong choice (not the answer)
          const wrongChoice = data.choices.find((c) => c !== data.answer);
          if (!wrongChoice) {
            // All choices are the same (shouldn't happen), skip this test
            return true;
          }

          const result = checkSequence(data, wrongChoice);

          if (result) {
            throw new Error(`Expected checkSequence to return false for wrong answer`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});


/**
 * Property tests for riddle bug fixes (G2, G3).
 * Tests that riddle questions match the computed answer and b < a always.
 */
describe('riddle bug fix tests (G2, G3)', () => {
  test('riddle questions contain no unresolved placeholders', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);

          // Question should not contain any unresolved placeholders
          if (data.question.includes('{')) {
            throw new Error(`Question contains unresolved placeholder: ${data.question}`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('all choices are non-negative', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);

          // All choices should be >= 0
          if (!data.choices.every((c) => c >= 0)) {
            throw new Error(`Found negative choice: ${data.choices}`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('G3: riddle always has b < a (at least 1 remains after subtraction)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);

          // Parse integers from question text (first two are a and b for all templates)
          const numbers = data.question.match(/\d+/g)?.map(Number) || [];
          
          if (numbers.length < 2) {
            throw new Error(`Expected at least 2 numbers in question: ${data.question}`);
          }

          const a = numbers[0]!;
          const b = numbers[1]!;

          // G3: b must be < a (not equal, so at least 1 remains)
          if (b >= a) {
            throw new Error(
              `G3 violation: b >= a in question="${data.question}", a=${a}, b=${b}`
            );
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('riddle answer matches computed result from question (night 1)', () => {
    fc.assert(
      fc.property(
        fc.integer(), // seed
        (seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(1, rng);
          const correctChoice = data.choices[data.answer]!;

          // Parse integers from question text
          const numbers = data.question.match(/\d+/g)?.map(Number) || [];
          
          if (numbers.length < 2) {
            throw new Error(`Expected at least 2 numbers in night 1 question: ${data.question}`);
          }

          // Night 1: answer = n0 - n1
          const computedAnswer = numbers[0]! - numbers[1]!;

          if (correctChoice !== computedAnswer) {
            throw new Error(
              `Night 1 answer mismatch: question="${data.question}", parsed=[${numbers}], computed=${computedAnswer}, actual=${correctChoice}`
            );
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('riddle answer matches computed result from question (nights 2-3)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2, max: 3 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);
          const correctChoice = data.choices[data.answer]!;

          // Parse integers from question text
          const numbers = data.question.match(/\d+/g)?.map(Number) || [];
          
          if (numbers.length < 3) {
            throw new Error(`Expected at least 3 numbers in night ${night} question: ${data.question}`);
          }

          // Nights 2-3: answer = n0 - n1 + n2
          const computedAnswer = numbers[0]! - numbers[1]! + numbers[2]!;

          if (correctChoice !== computedAnswer) {
            throw new Error(
              `Night ${night} answer mismatch: question="${data.question}", parsed=[${numbers}], computed=${computedAnswer}, actual=${correctChoice}`
            );
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('riddle answer matches computed result from question (nights 4+)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 4, max: 6 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);
          const correctChoice = data.choices[data.answer]!;

          // Parse integers from question text
          const numbers = data.question.match(/\d+/g)?.map(Number) || [];
          
          if (numbers.length < 2) {
            throw new Error(`Expected at least 2 numbers in night ${night} question: ${data.question}`);
          }

          // Nights 4+: answer = (n0 - n1) * m where m depends on the word
          // Check which multiplier word is in the question (only 'doubles' or 'triples')
          let mult = 2;
          if (data.question.includes('triples')) {
            mult = 3;
          } else if (data.question.includes('doubles')) {
            mult = 2;
          } else {
            throw new Error(`Expected multiplier word (doubles/triples) in question: ${data.question}`);
          }

          const computedAnswer = (numbers[0]! - numbers[1]!) * mult;

          if (correctChoice !== computedAnswer) {
            throw new Error(
              `Night ${night} answer mismatch: question="${data.question}", parsed=[${numbers}], mult=${mult}, computed=${computedAnswer}, actual=${correctChoice}`
            );
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  test('sequence answer is one of the 4 distinct choices', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 6 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateSequence(night, rng);

          // Answer must be in choices
          if (!data.choices.includes(data.answer)) {
            throw new Error(`Answer ${data.answer} not in choices: ${data.choices}`);
          }

          // Choices must all be distinct
          const uniqueChoices = new Set(data.choices);
          if (uniqueChoices.size !== 4) {
            throw new Error(`Expected 4 distinct choices, got: ${data.choices}`);
          }

          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Critical property test for infinite loop bug fix (G2.1).
 * Tests that both generators always return exactly 4 distinct choices, with no infinite loop.
 * This test caught the bug where the while loop could run forever when the decoy equals one of the answer offsets.
 */
describe('infinite loop bug fix (G2.1)', () => {
  test('generateRiddle always returns exactly 4 distinct choices (nights 1-8, 500 runs)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateRiddle(night, rng);

          // Must have exactly 4 choices
          if (data.choices.length !== 4) {
            throw new Error(`Expected 4 choices, got: ${data.choices.length}`);
          }

          // All choices must be distinct
          const uniqueChoices = new Set(data.choices);
          if (uniqueChoices.size !== 4) {
            throw new Error(`Expected 4 distinct choices, got: ${data.choices}`);
          }

          // All choices must be >= 0
          if (!data.choices.every((c) => c >= 0)) {
            throw new Error(`Found negative choice: ${data.choices}`);
          }

          // Answer must be one of the choices
          const correctChoice = data.choices[data.answer];
          if (correctChoice === undefined) {
            throw new Error(`Answer index ${data.answer} out of range`);
          }

          return true;
        }
      ),
      { numRuns: 500 }
    );
  });

  test('generateSequence always returns exactly 4 distinct choices (nights 1-8, 500 runs)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 8 }), // night
        fc.integer(), // seed
        (night, seed) => {
          const rng: RNG = (() => {
            let state = seed;
            return () => {
              state = (state * 1103515245 + 12345) & 0x7fffffff;
              return state / 0x7fffffff;
            };
          })();

          const data = generateSequence(night, rng);

          // Must have exactly 4 choices
          if (data.choices.length !== 4) {
            throw new Error(`Expected 4 choices, got: ${data.choices.length}`);
          }

          // All choices must be distinct
          const uniqueChoices = new Set(data.choices);
          if (uniqueChoices.size !== 4) {
            throw new Error(`Expected 4 distinct choices, got: ${data.choices}`);
          }

          // If number choices, all must be >= 0
          if (typeof data.answer === 'number') {
            if (!data.choices.every((c) => typeof c === 'number' && c >= 0)) {
              throw new Error(`Found invalid number choice: ${data.choices}`);
            }
          }

          // If letter choices, all must be in A..Z
          if (typeof data.answer === 'string') {
            if (!data.choices.every((c) => {
              if (typeof c !== 'string') return false;
              const code = c.charCodeAt(0);
              return code >= 65 && code <= 90;
            })) {
              throw new Error(`Found letter choice outside A..Z: ${data.choices}`);
            }
          }

          // Answer must be one of the choices
          if (!data.choices.includes(data.answer)) {
            throw new Error(`Answer ${data.answer} not in choices: ${data.choices}`);
          }

          return true;
        }
      ),
      { numRuns: 500 }
    );
  });
});
