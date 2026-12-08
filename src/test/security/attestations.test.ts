/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { attestationProblems } from '../../../scripts/security/attestation-schema.mjs';

const script = path.resolve(process.cwd(), 'scripts/security/check-attestations.mjs');
const DAY = 86_400_000;

const isoDate = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);

function attestation(overrides: Record<string, unknown> = {}) {
  return {
    id: 'ATT-2026-001',
    control: 'SEC-12',
    owner: 'fixture',
    approver: 'fixture',
    attestedAt: isoDate(-10),
    expires: isoDate(30),
    scope: 'main on the public repository',
    summary: 'fixture',
    evidence: ['https://github.com/fixture/tempo/actions/runs/1'],
    ...overrides,
  };
}

function run(policy: Record<string, unknown>, records: Record<string, unknown> = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'tempo-attestations-'));
  try {
    mkdirSync(path.join(dir, 'security'), { recursive: true });
    writeFileSync(
      path.join(dir, 'security', 'policy.json'),
      JSON.stringify({ attestationDays: 90, requiredAttestations: ['SEC-12'], ...policy }),
      'utf8',
    );
    mkdirSync(path.join(dir, 'security', 'attestations'), { recursive: true });
    for (const [name, record] of Object.entries(records)) {
      writeFileSync(
        path.join(dir, 'security', 'attestations', name),
        typeof record === 'string' ? record : JSON.stringify(record),
        'utf8',
      );
    }
    const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
    return {
      status: result.status,
      stdout: String(result.stdout ?? ''),
      stderr: String(result.stderr ?? ''),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe('attestationProblems', () => {
  it('accepts a complete, unexpired record', () => {
    expect(attestationProblems(attestation(), { attestationDays: 90 })).toEqual([]);
  });

  it('rejects a non-object record', () => {
    expect(attestationProblems(null, { attestationDays: 90 })).toContain(
      'is not a JSON object',
    );
  });

  it('names every missing schema field', () => {
    const incomplete: Record<string, unknown> = { ...attestation() };
    delete incomplete.control;
    delete incomplete.owner;
    delete incomplete.evidence;

    const problems = attestationProblems(incomplete, { attestationDays: 90 });

    expect(problems).toContain('is missing control');
    expect(problems).toContain('is missing owner');
    expect(problems).toContain('needs at least one evidence entry');
  });

  it('rejects an expired record', () => {
    const problems = attestationProblems(attestation({ expires: isoDate(-1) }), {
      attestationDays: 90,
    });

    expect(problems).toContain('is expired');
  });

  it('rejects a record that exceeds the 90-day window', () => {
    const problems = attestationProblems(
      attestation({ attestedAt: isoDate(-100), expires: isoDate(30) }),
      { attestationDays: 90 },
    );

    expect(problems).toContain('exceeds the attestation limit of 90 days');
  });

  it('rejects an unreadable date instead of treating it as valid', () => {
    const problems = attestationProblems(attestation({ expires: 'soon' }), {
      attestationDays: 90,
    });

    expect(problems).toContain('has no valid expires date');
  });
});

describe('check-attestations', () => {
  it('passes when a valid attestation covers the required control', () => {
    const result = run({}, { 'ATT-2026-001-settings.json': attestation() });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('SEC-12 covered by valid, unexpired attestations');
  });

  it('fails closed when the attestations directory is missing', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tempo-attestations-'));
    try {
      mkdirSync(path.join(dir, 'security'), { recursive: true });
      writeFileSync(
        path.join(dir, 'security', 'policy.json'),
        JSON.stringify({ attestationDays: 90, requiredAttestations: ['SEC-12'] }),
        'utf8',
      );
      const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });

      expect(result.status).toBe(1);
      expect(String(result.stderr)).toContain('security/attestations/ is missing');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails closed when policy requires no attestation', () => {
    const result = run({ requiredAttestations: [] }, { 'fixture.json': attestation() });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('does not require any attestation');
  });

  it('fails when the only record covers a different control', () => {
    const result = run({}, { 'fixture.json': attestation({ control: 'SEC-09' }) });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no valid, unexpired attestation covers SEC-12');
  });

  it('fails when the covering record is expired', () => {
    const result = run({}, { 'fixture.json': attestation({ expires: isoDate(-1) }) });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no valid, unexpired attestation covers SEC-12');
  });

  it('fails when a record is not valid JSON', () => {
    const result = run({}, { 'broken.json': '{' });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is not valid JSON');
  });
});
