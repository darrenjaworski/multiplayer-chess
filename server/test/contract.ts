import { readFileSync } from 'fs';
import { join } from 'path';

/** The shared contract at the repository root; see contract/README.md. */
export const contract = JSON.parse(
  readFileSync(join(__dirname, '../../contract/contract.json'), 'utf8'),
);

/**
 * Lists how `actual` differs from a contract `example`; empty when it
 * conforms. The rules (also in contract/README.md, and mirrored in the
 * client's contract test):
 * - top level: exact fields; `optional` ones may be missing
 * - nested objects: must have the example's fields, may have more
 * - values: the example's type; null accepted where the example has a value
 */
export function contractMismatches(
  actual: unknown,
  example: unknown,
  optional: string[] = [],
  path = '$',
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
  if (typeof example === 'object') {
    if (typeof actual !== 'object' || Array.isArray(actual)) {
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

/** The contract entry for a REST route, following `sameAs` references. */
export function restEntry(route: string) {
  const entry = contract.rest[route];
  if (!entry.sameAs) return entry;
  const target = entry.sameAs
    .split('.')
    .reduce((node: any, key: string) => node[key], contract);
  return { ...target, status: entry.status };
}
