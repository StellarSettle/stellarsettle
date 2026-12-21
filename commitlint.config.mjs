// Commitlint configuration for StellarSettle.
//
// Enforces Conventional Commits so git-cliff / release-please can generate
// clean changelogs:
//   https://www.conventionalcommits.org/
//
// Valid examples:
//   feat(contracts): add partial-dispute endpoint
//   fix(backend): handle null shipment ids
//   docs: add SUPPORT.md
//   chore(ci): pin actions/stale SHA
//
// See `docs/RELEASING.md` for how commit types map to changelog sections.

/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // Allowed types — keep in sync with release-please-config.json sections.
    'type-enum': [
      2,
      'always',
      [
        'feat',     // new feature
        'fix',      // bug fix
        'docs',     // documentation only
        'style',    // formatting, no code change
        'refactor', // code change that neither fixes a bug nor adds a feature
        'perf',     // performance improvement
        'test',     // adding or correcting tests
        'build',    // build system or dependency changes
        'ci',       // CI configuration
        'chore',    // maintenance that doesn't fit elsewhere
        'revert',   // revert a previous commit
      ],
    ],
    // Scope is optional but encouraged (e.g. contracts, backend, frontend).
    'scope-enum': [
      1,
      'always',
      [
        'contracts',
        'loan-manager',
        'backend',
        'frontend',
        'ci',
        'docs',
        'deps',
        'release',
      ],
    ],
    // Subject must not end with a period.
    'subject-full-stop': [2, 'never', '.'],
    // Keep the subject reasonably short.
    'header-max-length': [2, 'always', 100],
  },
};