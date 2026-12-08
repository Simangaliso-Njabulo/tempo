// Required-attestation coverage for the security drift audit.
//
// Some repository settings can only be read with admin permission, which the
// workflow's `GITHUB_TOKEN` does not have. `verify-security-settings.ps1` checks
// the readable state; a dated human attestation covers the admin-only settings.
// This gate fails closed when that attestation is missing, expired, or malformed.
// See docs/security/attestations/README.md and D-042.

import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { attestationProblems } from './attestation-schema.mjs';

const root = process.cwd();
const dir = 'security/attestations';

async function readJson(file) {
  return JSON.parse(await readFile(file, 'utf8'));
}

const policy = await readJson(path.join(root, 'security/policy.json')).catch(() => {
  console.error('security-attestations: security/policy.json is missing or invalid.');
  process.exit(1);
});

const required = Array.isArray(policy.requiredAttestations) ? policy.requiredAttestations : [];
const errors = [];
if (required.length === 0) {
  errors.push('security/policy.json does not require any attestation.');
}

const files = await readdir(path.join(root, dir)).catch(() => null);
if (!files) {
  errors.push(`${dir}/ is missing.`);
} else {
  const records = [];
  for (const file of files.filter((item) => item.endsWith('.json')).sort()) {
    const record = await readJson(path.join(root, dir, file)).catch(() => null);
    if (!record) {
      errors.push(`${dir}/${file} is not valid JSON.`);
      continue;
    }
    records.push({
      file,
      record,
      problems: attestationProblems(record, { attestationDays: policy.attestationDays }),
    });
  }
  for (const control of required) {
    const covering = records.filter(
      ({ record, problems }) => record.control === control && problems.length === 0,
    );
    if (covering.length === 0) {
      errors.push(`no valid, unexpired attestation covers ${control}.`);
    }
  }
}

if (errors.length > 0) {
  for (const error of errors) console.error(`security-attestations: ${error}`);
  process.exit(1);
}
console.log(
  `security-attestations: ${required.join(', ')} covered by valid, unexpired attestations.`,
);
