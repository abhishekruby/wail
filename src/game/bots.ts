import type { Role, HushClue, RNG } from './types.js';

/**
 * A line spoken by a bot or the human player.
 */
export type Line =
  | { kind: 'claim'; s: HushClue }
  | { kind: 'accuse'; target: number }
  | { kind: 'trust'; target: number }
  | { kind: 'defend'; blame: number };

/**
 * Weight applied to a bot's own clue when it is human (not Possessed).
 * This gives a 1.5 suspicion boost to named seats in the bot's first-hand clue,
 * which with VOTE_NOISE = 1.6 means the clue-named seats are top suspects ~80% of the time.
 */
export const CLAIM_WEIGHT = 1.5;

/**
 * Random noise added to suspicion scores when voting.
 * Higher values make votes less deterministic.
 */
export const VOTE_NOISE = 1.6;

/**
 * List of bot names for 5-player games.
 * First 4 are assigned to the 4 bots; the human gets seat 0.
 */
export const BOT_NAMES = [
  'Mia',
  'Ravi',
  'Sam',
  'Lena',
  'Arjun',
  'Zoe',
  'Kabir',
  'Nora',
  'Leo',
  'Isha',
  'Dev',
  'Ana',
];

/**
 * Bot AI for HUSH.
 *
 * Tracks suspicion scores for every player as seen by each bot.
 * Suspicion starts at 0 and increases when evidence suggests a player is Possessed.
 *
 * Rules:
 * - Bots apply their own clue at CLAIM_WEIGHT (0.4).
 * - Bots weigh other players' claims by trust (max(0.15, 1 - sus/5)).
 * - Bots deduplicate accusations: same speaker about same target counted once per round.
 * - Bots vote for the seat with highest suspicion plus random noise.
 * - Bots never vote for themselves.
 * - Bots reply to defend when accused, or trust when someone they suspect is accused.
 */
export class Bots {
  private roles: readonly Role[];
  private bots: readonly number[];
  private rng: RNG;
  private sus: number[][]; // suspicion[bot][target]
  private said: Set<string>; // "speaker:target" for accusation deduplication
  private clue: Map<number, HushClue>; // bot's most recent clue
  private shared: Set<number>; // bots who have shared their clue

  /**
   * Create a new Bots instance.
   *
   * @param roles - array of roles for all players
   * @param bots - array of bot seat indices
   * @param rng - injected RNG function
   */
  constructor(roles: readonly Role[], bots: readonly number[], rng: RNG) {
    this.roles = roles;
    this.bots = bots;
    this.rng = rng;

    // Initialize suspicion matrix: each bot has a suspicion score for every player.
    const n = roles.length;
    this.sus = [];
    for (let i = 0; i < n; i++) {
      this.sus.push(new Array(n).fill(0));
    }

    this.said = new Set();
    this.clue = new Map();
    this.shared = new Set();
  }

  /**
   * Calculate trust: how much a bot believes a speaker.
   *
   * Trust is high (1.0) for players with low suspicion, and decreases as suspicion increases.
   * Minimum trust is 0.15 (never completely ignore anyone).
   *
   * @param bot - the bot doing the trusting
   * @param speaker - the player being trusted
   * @returns trust value in [0.15, 1.0]
   */
  private trust(bot: number, speaker: number): number {
    return Math.max(0.15, 1 - this.sus[bot]![speaker]! / 5);
  }

  /**
   * Apply a clue statement to suspicion scores.
   *
   * Rules (R44.4):
   * - 'human': lowers suspicion of the named player by weight.
   * - 'one-of' (2 seats): raises suspicion of both names by full weight (sharp accusation).
   * - 'one-of' (3 seats): raises suspicion of all named players by weight / 3 (vague hint).
   * - 'next-to': raises suspicion of neighbors by weight / 2.
   * - 'same-side': no effect (too ambiguous for bots to use).
   *
   * @param bot - the bot updating their suspicion
   * @param s - the clue statement
   * @param w - weight to apply
   */
  private apply(bot: number, s: HushClue, w: number): void {
    const n = this.roles.length;
    const sus = this.sus[bot]!;

    switch (s.kind) {
      case 'human':
        sus[s.a] = Math.max(0, sus[s.a]! - w);
        break;
      case 'one-of':
        // R44.4: 2-seat one-of is a sharp accusation (full weight for both).
        // 3-seat one-of is a vague hint (weight / 3 for each).
        if (s.ids.length === 2) {
          sus[s.ids[0]!] = sus[s.ids[0]!]! + w;
          sus[s.ids[1]!] = sus[s.ids[1]!]! + w;
        } else {
          for (const id of s.ids) {
            sus[id] = sus[id]! + w / s.ids.length;
          }
        }
        break;
      case 'next-to': {
        const left = (s.a + n - 1) % n;
        const right = (s.a + 1) % n;
        sus[left] = sus[left]! + w / 2;
        sus[right] = sus[right]! + w / 2;
        break;
      }
      case 'same-side':
        // Too ambiguous; bots ignore this clue type.
        break;
    }
  }

  /**
   * Store a bot's clue and apply it to their suspicion at full weight if they are human.
   *
   * @param bot - the bot receiving the clue
   * @param clue - the clue, or null if cursed
   */
  readClue(bot: number, clue: HushClue | null): void {
    if (clue === null) {
      return;
    }

    this.clue.set(bot, clue);

    // Human bots trust their own clue fully; Possessed bots may have lies.
    if (this.roles[bot] === 'Living') {
      this.apply(bot, clue, CLAIM_WEIGHT);
    }
  }

  /**
   * Process a line spoken by a player.
   *
   * Bots weigh the line by their trust in the speaker and update suspicion.
   * Accusations are deduplicated: same speaker about same target counted once per round.
   *
   * @param speaker - the player who spoke
   * @param line - the line they spoke
   */
  hear(speaker: number, line: Line): void {
    for (const bot of this.bots) {
      // Bots don't weigh their own statements via hear(); they applied them already.
      if (bot === speaker) {
        continue;
      }

      const w = this.trust(bot, speaker);

      switch (line.kind) {
        case 'claim':
          this.apply(bot, line.s, w);
          break;
        case 'accuse': {
          const key = `${speaker}:${line.target}`;
          if (!this.said.has(key)) {
            this.said.add(key);
            this.sus[bot]![line.target] = this.sus[bot]![line.target]! + w;
          }
          break;
        }
        case 'trust':
          this.sus[bot]![line.target] = Math.max(
            0,
            this.sus[bot]![line.target]! - w
          );
          break;
        case 'defend':
          // Defending lowers suspicion of the defender slightly.
          this.sus[bot]![speaker] = Math.max(0, this.sus[bot]![speaker]! - 0.3);
          break;
      }
    }
  }

  /**
   * Clear the deduplication set at the start of a new round.
   * Accusations from the previous round can be counted again.
   */
  newRound(): void {
    this.said.clear();
  }

  /**
   * Generate a line for a bot to speak during the talk phase.
   *
   * Rules:
   * - If the bot has not shared their clue and has one, claim it (40% chance).
   * - Otherwise, accuse the most suspected alive player (60%).
   * - Or defend themselves if they have moderate suspicion (20%).
   * - Or trust a low-suspicion player (20%).
   *
   * @param bot - the bot speaking
   * @param alive - set of non-banished seats
   * @returns a line to speak
   */
  speak(bot: number, alive: ReadonlySet<number>): Line {
    // Claim own clue if not shared yet.
    if (!this.shared.has(bot) && this.clue.has(bot) && this.rng() < 0.4) {
      this.shared.add(bot);
      return { kind: 'claim', s: this.clue.get(bot)! };
    }

    const r = this.rng();

    if (r < 0.6) {
      // Accuse the most suspected alive player.
      const target = this.top(bot, alive);
      return { kind: 'accuse', target };
    } else if (r < 0.8) {
      // Defend self if moderately suspected.
      const heat = this.heat(bot);
      if (heat > 1.5) {
        const blame = this.scapegoat(alive, bot);
        return { kind: 'defend', blame };
      }
      // Otherwise, accuse.
      const target = this.top(bot, alive);
      return { kind: 'accuse', target };
    } else {
      // Trust a low-suspicion player.
      const candidates = Array.from(alive).filter(
        (s) => s !== bot && this.sus[bot]![s]! < 1.0
      );
      if (candidates.length > 0) {
        const idx = Math.floor(this.rng() * candidates.length);
        return { kind: 'trust', target: candidates[idx]! };
      }
      // No one to trust; accuse.
      const target = this.top(bot, alive);
      return { kind: 'accuse', target };
    }
  }

  /**
   * Generate a reply line when a bot is accused.
   *
   * Returns a defend line, or null if the bot chooses not to reply.
   *
   * @param accused - the bot being accused
   * @param by - the accuser
   * @param alive - set of non-banished seats
   * @returns a defend line or null
   */
  reply(
    accused: number,
    by: number,
    alive: ReadonlySet<number>
  ): Line | null {
    if (this.rng() < 0.5) {
      return null; // Don't always reply.
    }

    const blame = this.scapegoat(alive, accused);
    return { kind: 'defend', blame };
  }

  /**
   * Find a bot who also suspects the target, to agree with an accusation.
   *
   * @param target - the accused player
   * @param accuser - the accuser
   * @param alive - set of non-banished seats
   * @returns a bot seat who also suspects the target, or null
   */
  agreer(
    target: number,
    accuser: number,
    alive: ReadonlySet<number>
  ): number | null {
    const candidates = this.bots.filter(
      (b) =>
        b !== accuser &&
        alive.has(b) &&
        this.sus[b]![target]! > 1.5
    );

    if (candidates.length === 0) {
      return null;
    }

    const idx = Math.floor(this.rng() * candidates.length);
    return candidates[idx]!;
  }

  /**
   * Vote for the seat with the highest suspicion, with random noise added.
   *
   * Bots never vote for themselves.
   *
   * @param bot - the bot voting
   * @param alive - set of non-banished seats
   * @returns the seat to vote for
   */
  vote(bot: number, alive: ReadonlySet<number>): number {
    let best = -1;
    let bestScore = -Infinity;

    for (const seat of alive) {
      if (seat === bot) {
        continue; // Never vote for self.
      }

      const score = this.sus[bot]![seat]! + this.rng() * VOTE_NOISE;
      if (score > bestScore) {
        bestScore = score;
        best = seat;
      }
    }

    return best;
  }

  /**
   * Apply a clue to all human bots at full weight (for 'truth' events, R31).
   *
   * @param clue - the clue to apply
   */
  everyoneLearns(clue: HushClue): void {
    for (const bot of this.bots) {
      if (this.roles[bot] === 'Living') {
        this.apply(bot, clue, 1.0);
      }
    }
  }

  /**
   * Raise suspicion of specific seats by a weight (for curse detection).
   *
   * @param seats - array of seat indices
   * @param weight - suspicion to add (default 0.5)
   */
  cursed(seats: readonly number[], weight = 0.5): void {
    for (const bot of this.bots) {
      if (this.roles[bot] === 'Living') {
        for (const seat of seats) {
          this.sus[bot]![seat] = this.sus[bot]![seat]! + weight;
        }
      }
    }
  }

  /**
   * Find the human everyone suspects most (excluding one seat).
   *
   * @param alive - set of non-banished seats
   * @param not - seat to exclude
   * @returns the most suspected seat
   */
  private scapegoat(alive: ReadonlySet<number>, not: number): number {
    let best = -1;
    let bestHeat = -Infinity;

    for (const seat of alive) {
      if (seat === not) {
        continue;
      }

      const h = this.heat(seat);
      if (h > bestHeat) {
        bestHeat = h;
        best = seat;
      }
    }

    return best;
  }

  /**
   * Find the seat with the highest suspicion for a specific bot.
   *
   * @param bot - the bot's perspective
   * @param alive - set of non-banished seats
   * @returns the most suspected seat
   */
  private top(bot: number, alive: ReadonlySet<number>): number {
    let best = -1;
    let bestScore = -Infinity;

    for (const seat of alive) {
      if (seat === bot) {
        continue;
      }

      const score = this.sus[bot]![seat]!;
      if (score > bestScore) {
        bestScore = score;
        best = seat;
      }
    }

    return best;
  }

  /**
   * Calculate total suspicion of a seat across all human bots.
   *
   * @param seat - the seat to check
   * @returns total suspicion
   */
  heat(seat: number): number {
    let total = 0;
    for (const bot of this.bots) {
      if (this.roles[bot] === 'Living') {
        total += this.sus[bot]![seat]!;
      }
    }
    return total;
  }
}
