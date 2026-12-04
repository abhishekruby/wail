/**
 * Role of a player in Séance.
 * - 'Living': a regular player trying to find and banish the Possessed.
 * - 'Possessed': a ghost trying to avoid banishment and outnumber the Living.
 */
export type Role = 'Living' | 'Possessed';

/**
 * A clue given to a player about the roles in the game.
 * Clues are structured data, encrypted and sent on air; the UI renders them as words.
 *
 * Old Séance clue shapes (kept for makeOmen compatibility):
 * - 'not-possessed': claims a named candle is Living
 * - 'one-of-possessed': claims at least one of a or b is Possessed
 *
 * HUSH has 5 clue shapes:
 * - 'human': claims a named candle is Living (clear)
 * - 'one-of': claims at least one of 2 or 3 named candles is Possessed (clear if 2, foggy if 3)
 * - 'next-to': claims a Possessed sits next to a named candle (clear)
 * - 'same-side': claims two named candles are on the same side (both Living or both Possessed) (foggy)
 *
 * Constraints:
 * - A clue never names the receiving candle's index.
 * - A clue never names a banished candle.
 * - In 'one-of', ids are in ascending order and all different.
 * - In 'same-side', a < b.
 * - Living players always receive true clues.
 * - Possessed players receive a mix of true and false clues (55% false).
 */
export type Clue =
  | { kind: 'not-possessed'; candle: number }
  | { kind: 'one-of-possessed'; a: number; b: number }
  | { kind: 'human'; a: number }
  | { kind: 'one-of'; ids: number[] } // length 2 or 3
  | { kind: 'next-to'; a: number }
  | { kind: 'same-side'; a: number; b: number };

/**
 * HUSH clue types only (R29, R40.2).
 * Used by makeClues to return only the new clue shapes.
 */
export type HushClue =
  | { kind: 'human'; a: number }
  | { kind: 'one-of'; ids: number[] } // length 2 or 3
  | { kind: 'next-to'; a: number }
  | { kind: 'same-side'; a: number; b: number };

/**
 * Injected randomness function.
 * Returns a value in [0, 1) like Math.random().
 * Used to make the game rules engine deterministic and testable.
 */
export type RNG = () => number;

/**
 * The complete game state at any point.
 *
 * @property roles - array of roles, one per candle (index 0..playerCount-1). Never mutated.
 * @property banished - set of candle indices that have been banished. Never mutated; new Set is created on each change.
 * @property playerCount - the initial number of players (4–8). Never changes.
 *
 * A player is "in the game" (alive) if their candle index is not in banished.
 * Candle numbers are 0-based indices throughout this module; the UI shows candle + 1.
 */
export type GameState = {
  readonly roles: readonly Role[];
  readonly banished: ReadonlySet<number>;
  readonly playerCount: number;
};

/**
 * Tagged error result.
 * Used by functions that may fail on bad input (e.g., bad player count, unknown candle).
 */
export type GameError = { ok: false; error: string };

/**
 * Result of assignRoles: either a valid game state or an error.
 */
export type RoleResult =
  | { ok: true; state: GameState }
  | GameError;

/**
 * Result of makeOmen: a map of candle indices to their clues.
 * Never returns an error; always succeeds given a valid GameState.
 */
export type OmenResult = ReadonlyMap<number, Clue>;

/**
 * Result of banish: either the banished player's role and updated state, or an error.
 */
export type BanishResult =
  | { ok: true; role: Role; state: GameState }
  | GameError;

/**
 * Type of challenge presented to players (R42).
 * - 'spell': spell the name the Ghost showed
 * - 'flame': hold the flame steady for 5 seconds
 * - 'sigil': trace the sigil before it fades
 * - 'lying': find the candle that lies
 * - 'wisps': banish the pale wisps only
 * - 'knocks': count the knocks
 * - 'song': repeat the Ghost's melody
 * - 'riddle': solve the Ghost's arithmetic riddle (R44.3)
 * - 'sequence': find the next item in the pattern (R44.3)
 */
export type ChallengeType = 'spell' | 'flame' | 'sigil' | 'lying' | 'wisps' | 'knocks' | 'song' | 'riddle' | 'sequence';

/**
 * Random event that affects a round (R31).
 * - 'blackout': one player gets no clue this round
 * - 'truth': the Ghost tells everyone that one named player is human
 * - 'double': a player who wins the challenge gets two clues
 * - 'silence': 10 seconds when nobody may speak
 */
export type Event = 'blackout' | 'truth' | 'double' | 'silence';

/**
 * Result of a completed game.
 * Used to calculate XP and update stats.
 */
export type GameResult = {
  won: boolean;
  challengesWon: number;
  votesCorrect: number;
};

/**
 * Player statistics across all games.
 * Stored in localStorage, used to check badge eligibility.
 */
export type PlayerStats = {
  gamesPlayed: number;
  gamesWon: number;
  gamesWonAsPossessed: number;
  songChallengesWon: number;
  consecutiveCorrectVotes: number;
};

/**
 * Badge identifiers for achievements.
 * - 'first-win': won your first game
 * - 'sharp-eye': 5 consecutive correct votes
 * - 'master-liar': won 3 games as Possessed
 * - 'perfect-memory': won 10 song challenges
 * - 'ghost-friend': played 20 games
 */
export type Badge = 'first-win' | 'sharp-eye' | 'master-liar' | 'perfect-memory' | 'ghost-friend';

/**
 * Message type constants for multiplayer.
 * Each message starts with one of these bytes.
 */
export const MESSAGE_TYPE_JOIN = 0x01;
export const MESSAGE_TYPE_ROLES = 0x02;
export const MESSAGE_TYPE_HUSH = 0x03;
export const MESSAGE_TYPE_CLUE = 0x04;
export const MESSAGE_TYPE_REVEAL = 0x05;
export const MESSAGE_TYPE_END = 0x06;

/**
 * What phase comes next after a Hush.
 * The Hush ritual (R35) is THE hush the Ghost sends before every other message.
 */
export type NextPhase = 'roles' | 'clue' | 'reveal' | 'end';

/**
 * Decoded join message: a player's public key.
 */
export type JoinMessage = {
  publicKey: Uint8Array;
};

/**
 * Decoded roles message: the game id, the Ghost's public key, and per-player sealed roles.
 */
export type RolesMessage = {
  gameId: Uint8Array;
  ghostPublicKey: Uint8Array;
  players: Array<{
    fingerprint: Uint8Array;
    sealedRole: Uint8Array;
  }>;
};

/**
 * Decoded hush message: the round and what comes next.
 * This is THE hush (R35) the Ghost sends before every other message; spec 05-broadcast will send this encoded message.
 */
export type HushMessage = {
  round: number;
  next: NextPhase;
};

/**
 * Decoded clue message: the round, the event (if any), and per-player sealed clues.
 */
export type ClueMessage = {
  round: number;
  event: Event | null;
  players: Array<{
    fingerprint: Uint8Array;
    sealedClues: Uint8Array;
  }>;
};

/**
 * Decoded reveal message: the candle voted out and its role.
 */
export type RevealMessage = {
  candle: number;
  role: Role;
};

/**
 * Decoded end message: the winner, all roles, and whether dawn arrived.
 */
export type EndMessage = {
  winner: 'living' | 'possessed';
  roles: Role[];
  isDawn: boolean;
};

/**
 * Result of decoding a message.
 */
export type DecodeResult<T> =
  | { ok: true; message: T }
  | { ok: false; error: string };

/**
 * Result of encoding a message.
 */
export type EncodeResult =
  | { ok: true; payload: Uint8Array }
  | { ok: false; error: string };
