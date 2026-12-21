# Contributors

Thank you to everyone who has contributed code, documentation, design, or
feedback to StellarSettle. This file lists contributors to date and explains
how new contributors are added.

## How contributors are added

We use [`git shortlog`](https://git-scm.com/docs/git-shortlog) to keep this
list accurate and low-maintenance:

```bash
# From the repo root, list every author who has committed to main
git shortlog -sne --all

Maintainers regenerate the list below from git shortlog before each release
(see "Release & Mainnet Work" in CONTRIBUTING.md). If you
contributed code, docs, or design and are not listed, open a PR adding your
name/email in the same style as the entries below — we'll merge it.

Contributions are credited by the name and email on your commits. If you
prefer a different display name or want to link a GitHub handle, add or edit
your entry directly (for example Jane Doe <jane@example.com> (@janedoe)).

Contributors
<!-- BEGIN CONTRIBUTORS (generated via `git shortlog -sne --all`) -->
This list is populated from git shortlog -sne --all. Run the command above
and paste the output here (one line per contributor) when cutting a release.

<!-- END CONTRIBUTORS -->
Non-code contributions
We also want to recognize people who helped in ways that don't show up in
git shortlog — design feedback, issue triage, translation review, security
reports, and community support. If you'd like to be credited for a
non-code contribution, open a PR adding a short line under a "Non-code
contributors" section below the generated list.

text

---

## 8. Root `package.json` (new file)

```json
{
  "name": "stellarsettle",
  "version": "0.1.0",
  "private": true,
  "description": "StellarSettle monorepo — Soroban contracts, backend API, and dashboard",
  "workspaces": [
    "backend",
    "frontend"
  ],
  "scripts": {
    "test": "turbo run test",
    "test:backend": "npm run test --workspace @stellarsettle/backend",
    "test:frontend": "npm run test --workspace @stellarsettle/frontend",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "build": "turbo run build",
    "dev": "turbo run dev --parallel",
    "db:migrate": "npm run db:migrate --workspace @stellarsettle/backend",
    "clean": "turbo run clean --parallel || true"
  },
  "devDependencies": {
    "turbo": "^2.3.3"
  },
  "engines": {
    "node": ">=22.5"
  }
}