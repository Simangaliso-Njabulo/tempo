/// <reference types="node" />
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const script = path.resolve(process.cwd(), 'scripts/security/check-osv.mjs');

type Advisory = {
  id: string;
  severity?: string;
  withdrawn?: string;
  aliases?: string[];
};

type ReportOptions = {
  maxSeverity?: string;
};

function report(advisories: Advisory[], options: ReportOptions = {}) {
  return {
    results: [
      {
        packages: [
          {
            package: { name: 'left-pad', version: '1.0.0', ecosystem: 'npm' },
            dependency_groups: ['dev'],
            groups: [{ max_severity: options.maxSeverity ?? '' }],
            vulnerabilities: advisories.map((advisory) => ({
              id: advisory.id,
              aliases: advisory.aliases ?? [],
              summary: 'fixture advisory',
              ...(advisory.withdrawn ? { withdrawn: advisory.withdrawn } : {}),
              ...(advisory.severity
                ? { database_specific: { severity: advisory.severity } }
                : {}),
            })),
          },
        ],
      },
    ],
  };
}

function run(reportJson: unknown, waivers: Record<string, unknown> = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), 'tempo-osv-'));
  try {
    writeFileSync(path.join(dir, 'report.json'), JSON.stringify(reportJson), 'utf8');
    mkdirSync(path.join(dir, 'security', 'waivers'), { recursive: true });
    for (const [name, record] of Object.entries(waivers)) {
      writeFileSync(
        path.join(dir, 'security', 'waivers', name),
        JSON.stringify(record),
        'utf8',
      );
    }
    const result = spawnSync(
      process.execPath,
      [script, '--input', path.join(dir, 'report.json')],
      { cwd: dir, encoding: 'utf8' },
    );
    return {
      status: result.status,
      stdout: String(result.stdout ?? ''),
      stderr: String(result.stderr ?? ''),
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function waiver(expires: string, advisories = ['GHSA-high']) {
  return {
    status: 'approved',
    expires,
    advisories,
    severity: 'high',
    control: 'SEC-08',
    owner: 'fixture',
    approver: 'fixture',
    approvedAt: new Date(Date.now() - 86_400_000).toISOString(),
    evidence: ['fixture'],
  };
}

const inSevenDays = () => new Date(Date.now() + 7 * 86_400_000).toISOString();
const yesterday = () => new Date(Date.now() - 86_400_000).toISOString();

describe('check-osv', () => {
  it('ignores a withdrawn advisory even when it is high', () => {
    const result = run(
      report([
        {
          id: 'GHSA-withdrawn',
          severity: 'HIGH',
          withdrawn: '2026-11-16T18:55:38Z',
        },
      ]),
    );

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('is withdrawn');
    expect(result.stderr).toBe('');
  });

  it('reports a moderate advisory without blocking', () => {
    const result = run(report([{ id: 'GHSA-moderate', severity: 'MODERATE' }]));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('reported, not blocking');
    expect(result.stderr).toBe('');
  });

  it('reports a low advisory without blocking', () => {
    const result = run(report([{ id: 'GHSA-low', severity: 'LOW' }]));

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('reported, not blocking');
  });

  it('fails a high advisory with no waiver', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('has no unexpired approved waiver');
  });

  it('fails a critical advisory with no waiver', () => {
    const result = run(report([{ id: 'GHSA-critical', severity: 'CRITICAL' }]));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('critical GHSA-critical');
  });

  it('fails closed when the severity cannot be read', () => {
    const result = run(report([{ id: 'GHSA-unknown' }], { maxSeverity: '' }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('unknown GHSA-unknown');
  });

  it('falls back to the numeric score when the named severity is missing', () => {
    const result = run(report([{ id: 'GHSA-scored' }], { maxSeverity: '9.2' }));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('critical GHSA-scored');
  });

  it('passes a high advisory covered by an unexpired approved waiver', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]), {
      'fixture.json': waiver(inSevenDays()),
    });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('covered by fixture.json');
  });

  it('fails a high advisory whose waiver has expired', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]), {
      'fixture.json': waiver(yesterday()),
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('has no unexpired approved waiver');
  });

  it('does not let a waiver naming a different advisory cover a high finding', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]), {
      'fixture.json': waiver(inSevenDays(), ['GHSA-other']),
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('has no unexpired approved waiver');
  });

  it('does not let an empty advisory id match every waiver', () => {
    const result = run(report([{ id: '', severity: 'HIGH' }]), {
      'fixture.json': waiver(inSevenDays(), ['GHSA-other']),
    });

    expect(result.status).toBe(1);
  });

  it('fails when the waiver is revoked rather than approved', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]), {
      'fixture.json': { ...waiver(inSevenDays()), status: 'revoked' },
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('status is "revoked"');
  });

  it('fails when a waiver omits required schema fields', () => {
    const incomplete: Record<string, unknown> = { ...waiver(inSevenDays()) };
    delete incomplete.severity;
    delete incomplete.owner;

    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH' }]), {
      'fixture.json': incomplete,
    });

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is missing owner');
    expect(result.stderr).toContain('has an invalid severity');
  });

  it('fails closed on an unreadable withdrawn timestamp', () => {
    const result = run(report([{ id: 'GHSA-high', severity: 'HIGH', withdrawn: 'yes' }]));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('unreadable withdrawn timestamp');
  });

  it('fails when a waiver file is not valid JSON', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'tempo-osv-'));
    try {
      writeFileSync(path.join(dir, 'report.json'), JSON.stringify(report([])), 'utf8');
      mkdirSync(path.join(dir, 'security', 'waivers'), { recursive: true });
      writeFileSync(path.join(dir, 'security', 'waivers', 'broken.json'), '{', 'utf8');
      const result = spawnSync(
        process.execPath,
        [script, '--input', path.join(dir, 'report.json')],
        { cwd: dir, encoding: 'utf8' },
      );

      expect(result.status).toBe(1);
      expect(String(result.stderr)).toContain('is not valid JSON');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
