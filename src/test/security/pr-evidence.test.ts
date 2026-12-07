/// <reference types="node" />
import { describe, expect, it } from 'vitest';

import {
  DEPENDABOT_LOGIN,
  REQUIRED_HEADINGS,
  checkPullRequestEvidence,
} from '../../../scripts/security/pr-evidence.mjs';

function humanBody() {
  return REQUIRED_HEADINGS.map((heading) => `${heading}\n\nfixture`).join('\n\n');
}

const protectedPaths = ['^\\.github/', '^package\\.json$', '^src/'];

describe('checkPullRequestEvidence', () => {
  it('passes a human PR with every heading and no protected path', () => {
    expect(
      checkPullRequestEvidence({
        author: 'octocat',
        body: humanBody(),
        labels: [],
        changedPaths: ['docs/human/user/planning.md'],
        protectedPaths,
      }),
    ).toEqual([]);
  });

  it('fails a human PR that is missing a heading', () => {
    const body = humanBody().replace('## Not verified', '## Notes');
    expect(
      checkPullRequestEvidence({
        author: 'octocat',
        body,
        labels: [],
        changedPaths: [],
        protectedPaths,
      }),
    ).toEqual(['the PR body is missing ## Not verified.']);
  });

  it('requires risk:high when a human PR touches a protected path', () => {
    expect(
      checkPullRequestEvidence({
        author: 'octocat',
        body: humanBody(),
        labels: ['risk:low'],
        changedPaths: ['.github/workflows/ci.yml'],
        protectedPaths,
      }),
    ).toEqual(['protected paths need risk:high: .github/workflows/ci.yml']);
  });

  it('accepts a protected-path human PR labeled risk:high', () => {
    expect(
      checkPullRequestEvidence({
        author: 'octocat',
        body: humanBody(),
        labels: ['risk:high'],
        changedPaths: ['package.json'],
        protectedPaths,
      }),
    ).toEqual([]);
  });

  it('exempts Dependabot from the human prose headings', () => {
    expect(
      checkPullRequestEvidence({
        author: DEPENDABOT_LOGIN,
        body: 'Bumps `tar` from 7.5.22 to 8.0.2.\n\nRelease notes…',
        labels: ['dependencies', 'risk:high'],
        changedPaths: ['.github/workflows/ci.yml'],
        protectedPaths,
      }),
    ).toEqual([]);
  });

  it('still requires risk:high for a Dependabot PR on a protected path', () => {
    expect(
      checkPullRequestEvidence({
        author: DEPENDABOT_LOGIN,
        body: 'Bumps `tar`.',
        labels: ['dependencies'],
        changedPaths: ['package.json'],
        protectedPaths,
      }),
    ).toEqual(['protected paths need risk:high: package.json']);
  });

  it('fails a Dependabot PR with an empty body', () => {
    expect(
      checkPullRequestEvidence({
        author: DEPENDABOT_LOGIN,
        body: '   ',
        labels: ['risk:high'],
        changedPaths: ['package.json'],
        protectedPaths,
      }),
    ).toEqual(['a Dependabot pull request has no body to review.']);
  });

  it('does not grant the exemption to an unrelated bot or a lookalike login', () => {
    for (const author of ['some-other[bot]', 'dependabot', 'dependabot[bot] ']) {
      expect(
        checkPullRequestEvidence({
          author,
          body: 'Bumps a dependency.',
          labels: ['risk:high'],
          changedPaths: [],
          protectedPaths,
        }),
      ).toContain('the PR body is missing ## Issue.');
    }
  });
});
