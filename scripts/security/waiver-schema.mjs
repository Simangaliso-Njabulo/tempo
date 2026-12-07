// Shared waiver-schema rules.
//
// `check-policy.mjs` validates every waiver file; `check-osv.mjs` needs the
// same rules so a high finding cannot be "covered" by a waiver the policy gate
// would reject. Keeping one implementation is what makes the two gates agree.
// See docs/security/waivers/README.md for the schema this enforces.

const DAY = 86_400_000;
const REQUIRED_KEYS = ['control', 'owner', 'approver', 'expires', 'evidence'];

/**
 * @param {unknown} record parsed waiver JSON
 * @param {{ waiverDays: Record<string, number>, now?: number }} options
 * @returns {string[]} one message per problem; empty means the waiver is valid
 */
export function waiverProblems(record, { waiverDays, now = Date.now() } = {}) {
  if (!record || typeof record !== 'object') return ['is not a JSON object'];
  const waiver = /** @type {Record<string, unknown>} */ (record);
  const problems = [];

  if (waiver.status !== 'approved') {
    problems.push(`status is ${JSON.stringify(waiver.status)} instead of "approved"`);
  }
  for (const key of REQUIRED_KEYS) {
    if (!waiver[key]) problems.push(`is missing ${key}`);
  }
  if (!Array.isArray(waiver.evidence) || waiver.evidence.length === 0) {
    problems.push('needs at least one evidence entry');
  }
  if (waiver.severity === 'critical') {
    problems.push('tries to waive a critical finding');
  } else if (!['high', 'medium'].includes(/** @type {string} */ (waiver.severity))) {
    problems.push('has an invalid severity');
  } else {
    const limit = waiverDays?.[/** @type {string} */ (waiver.severity)];
    const started = Date.parse(/** @type {string} */ (waiver.attestedAt ?? waiver.approvedAt));
    const expires = Date.parse(/** @type {string} */ (waiver.expires));
    const remaining = (expires - now) / DAY;
    const window = (expires - started) / DAY;
    if (!Number.isFinite(remaining) || remaining < 0) problems.push('is expired');
    if (!Number.isFinite(window) || !Number.isFinite(limit) || window > limit) {
      problems.push(`exceeds the ${waiver.severity} waiver limit of ${limit} days`);
    }
  }
  return problems;
}
