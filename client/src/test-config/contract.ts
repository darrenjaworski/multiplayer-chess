import { examples } from "../../../contract/examples";

/** The contract's example payloads; see contract/README.md. */
export { examples };

/**
 * Lists how `actual` differs from a contract `example`; empty when it
 * conforms. Mirrors server/test/contract.ts; the rules are in
 * contract/README.md.
 */
export function contractMismatches(
  actual: unknown,
  example: unknown,
  optional: readonly string[] = [],
  path = "$",
  topLevel = true,
): string[] {
  if (example === null) {
    return actual === null || actual === undefined
      ? []
      : [`${path}: expected no payload`];
  }
  if (actual === null) return [];
  if (Array.isArray(example)) {
    if (!Array.isArray(actual)) return [`${path}: expected an array`];
    return actual.flatMap((item, i) =>
      contractMismatches(item, example[0], optional, `${path}[${i}]`, topLevel),
    );
  }
  if (typeof example === "object") {
    if (typeof actual !== "object" || Array.isArray(actual)) {
      return [`${path}: expected an object`];
    }
    const a = actual as Record<string, unknown>;
    const e = example as Record<string, unknown>;
    const problems: string[] = [];
    for (const key of Object.keys(e)) {
      if (a[key] === undefined) {
        if (!(topLevel && optional.includes(key))) {
          problems.push(`${path}.${key}: missing`);
        }
        continue;
      }
      problems.push(
        ...contractMismatches(a[key], e[key], [], `${path}.${key}`, false),
      );
    }
    if (topLevel) {
      for (const key of Object.keys(a)) {
        if (!(key in e) && !optional.includes(key) && a[key] !== undefined) {
          problems.push(`${path}.${key}: not in the contract`);
        }
      }
    }
    return problems;
  }
  return typeof actual === typeof example
    ? []
    : [`${path}: expected ${typeof example}, got ${typeof actual}`];
}

/** Checks a payload against the contract entry for a socket event. */
export function socketMismatches(
  direction: "clientToServer" | "serverToClient",
  event: string,
  payload: unknown,
) {
  const entries: Record<
    string,
    { example: unknown; optional?: readonly string[] }
  > = examples[direction];
  // Typed as possibly missing: `event` comes from the caller.
  const entry = entries[event] as (typeof entries)[string] | undefined;
  if (!entry) return [`${event}: not in the contract`];
  return contractMismatches(payload, entry.example, entry.optional ?? []);
}
