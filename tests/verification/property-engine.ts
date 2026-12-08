/**
 * Deterministic seeded property-based testing engine with shrinking.
 * Keeps property and fuzz suites reproducible without external dependencies.
 */
export type Rng = {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  bool(): boolean;
  string(alphabet: string, minLen: number, maxLen: number): string;
};

export function createRng(seed: number): Rng {
  let state = seed >>> 0 || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const int = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T =>
    items[int(0, items.length - 1)] as T;
  const bool = () => next() < 0.5;
  const string = (alphabet: string, minLen: number, maxLen: number) => {
    const len = int(minLen, maxLen);
    let out = "";
    for (let i = 0; i < len; i += 1) {
      out += alphabet[int(0, alphabet.length - 1)] ?? "";
    }
    return out;
  };
  return { next, int, pick, bool, string };
}

export type PropertyOptions<T> = {
  seed?: number;
  iterations?: number;
  shrink?: (value: T) => T[];
};

function shrinkCounterexample<T>(
  initial: T,
  predicate: (value: T) => void,
  shrink?: (value: T) => T[],
): { value: T; error: unknown } {
  let current = initial;
  let lastError: unknown;
  try {
    predicate(current);
  } catch (error) {
    lastError = error;
  }
  if (!shrink) return { value: current, error: lastError };

  let improved = true;
  let steps = 0;
  while (improved && steps < 64) {
    improved = false;
    steps += 1;
    for (const candidate of shrink(current)) {
      try {
        predicate(candidate);
      } catch (error) {
        current = candidate;
        lastError = error;
        improved = true;
        break;
      }
    }
  }
  return { value: current, error: lastError };
}

export function forAll<T>(
  generate: (rng: Rng, index: number) => T,
  predicate: (value: T) => void,
  options: PropertyOptions<T> = {},
): void {
  const seed = options.seed ?? 0x51a7f00d;
  const iterations = options.iterations ?? 200;
  const rng = createRng(seed);

  for (let i = 0; i < iterations; i += 1) {
    const sample = generate(rng, i);
    try {
      predicate(sample);
    } catch {
      const shrunk = shrinkCounterexample(sample, predicate, options.shrink);
      const detail =
        shrunk.error instanceof Error
          ? shrunk.error.message
          : String(shrunk.error);
      throw new Error(
        `Property failed (seed=${seed}, iter=${i}, counterexample=${JSON.stringify(shrunk.value)}): ${detail}`,
      );
    }
  }
}

export function shrinkInt(n: number): number[] {
  if (n === 0) return [];
  const candidates = [0];
  const half = Math.trunc(n / 2);
  if (half !== 0 && half !== n) candidates.push(half);
  const step = n > 0 ? n - 1 : n + 1;
  if (step !== 0 && step !== half) candidates.push(step);
  return candidates;
}

export function shrinkString(s: string): string[] {
  if (s.length === 0) return [];
  const out = [""];
  if (s.length > 1) {
    out.push(s.slice(0, Math.floor(s.length / 2)));
    out.push(s.slice(Math.floor(s.length / 2)));
    out.push(s.slice(1));
    out.push(s.slice(0, -1));
  }
  return out;
}

export function shrinkArray<T>(items: readonly T[]): T[][] {
  if (items.length === 0) return [];
  const out: T[][] = [[]];
  if (items.length > 1) {
    out.push(items.slice(0, Math.floor(items.length / 2)));
    out.push(items.slice(Math.floor(items.length / 2)));
    for (let i = 0; i < Math.min(items.length, 6); i += 1) {
      out.push([...items.slice(0, i), ...items.slice(i + 1)]);
    }
  }
  return out;
}

const UNICODE_EDGE_POOL = [
  "",
  "\u0000",
  "\u200b",
  "%",
  "_",
  "\\",
  "' OR 1=1 --",
  "../../etc/passwd",
  "🚀π日本語",
  "a".repeat(256),
] as const;

export function unicodeEdgeString(rng: Rng): string {
  if (rng.next() < 0.35) return rng.pick(UNICODE_EDGE_POOL);
  return rng.string("abcABC0123%_\\/'\"- \t\nπé", 0, 32);
}

export type StatefulCommand<Model, Real> = {
  name: string;
  check: (model: Model) => boolean;
  run: (model: Model, real: Real) => void;
};

export function forAllCommands<Model, Real>(
  setup: () => { model: Model; real: Real },
  generateCommands: (rng: Rng) => readonly StatefulCommand<Model, Real>[],
  assertInvariant: (model: Model, real: Real, step: string) => void,
  options: { seed?: number; iterations?: number } = {},
): void {
  forAll(
    (rng) => generateCommands(rng),
    (commands) => {
      const { model, real } = setup();
      assertInvariant(model, real, "INIT");
      for (const cmd of commands) {
        if (!cmd.check(model)) continue;
        cmd.run(model, real);
        assertInvariant(model, real, cmd.name);
      }
    },
    {
      seed: options.seed ?? 0x57a7ef01,
      iterations: options.iterations ?? 150,
      shrink: (cmds) => shrinkArray(cmds),
    },
  );
}
