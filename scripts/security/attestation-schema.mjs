// Shared attestation-schema rules.
//
// `check-policy.mjs` validates every attestation file; `check-attestations.mjs`
// uses the same rules to decide whether a required control is actually covered.
// Keeping one implementation is what stops an expired or malformed record from
// satisfying the drift audit. See docs/security/attestations/README.md.

const DAY = 86_400_000;
const REQUIRED_KEYS = ['control', 'owner', 'approver', 'expires', 'evidence'];

/**
 * @param {unknown} record parsed attestation JSON
 * @param {{ attestationDays: number, now?: number }} options
 * @returns {string[]} one message per problem; empty means the record is valid
 */
export function attestationProblems(record, { attestationDays, now = Date.now() } = {}) {
  if (!record || typeof record !== 'object') return ['is not a JSON object'];
  const attestation = /** @type {Record<string, unknown>} */ (record);
  const problems = [];

  for (const key of REQUIRED_KEYS) {
    if (!attestation[key]) problems.push(`is missing ${key}`);
  }
  if (!Array.isArray(attestation.evidence) || attestation.evidence.length === 0) {
    problems.push('needs at least one evidence entry');
  }

  const started = Date.parse(/** @type {string} */ (attestation.attestedAt ?? attestation.approvedAt));
  const expires = Date.parse(/** @type {string} */ (attestation.expires));
  if (!Number.isFinite(started)) {
    problems.push('has no valid attestedAt date');
  }
  if (!Number.isFinite(expires)) {
    problems.push('has no valid expires date');
  } else if (expires < now) {
    problems.push('is expired');
  }
  if (Number.isFinite(started) && Number.isFinite(expires)) {
    const windowDays = (expires - started) / DAY;
    if (windowDays > attestationDays) {
      problems.push(`exceeds the attestation limit of ${attestationDays} days`);
    }
  }

  return problems;
}
