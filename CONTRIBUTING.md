# Contributing to StellarSettle

Thank you for your interest in contributing to StellarSettle! This guide covers how to set up your development environment, run tests, and submit changes.

## Table of Contents

- [Development Setup](#development-setup)
- [Running Tests](#running-tests)
- [Code Style & Formatting](#code-style--formatting)
- [Pre-commit Hooks](#pre-commit-hooks)
- [Making Changes](#making-changes)
- [Feature Proposals (GitHub Discussions)](#feature-proposals-github-discussions)
- [Changelog](#changelog)
- [Project Status](#project-status)
- [Soroban Contract Feature Changes](#soroban-contract-feature-changes)
- [Issue Labels & Triage](#issue-labels--triage)
- [Troubleshooting](#troubleshooting)

---

## Development Setup

### Prerequisites

- **Rust 1.70+** - Install from https://rustup.rs/
- **Node.js 18+** - Install from https://nodejs.org/
- **Docker** (optional, for local testing) - Install from https://www.docker.com/

### Clone & Install

```bash
git clone https://github.com/Kingsman-99/stellarsettle.git
cd stellarsettle

# Install frontend dependencies
cd frontend && npm install && cd ..

# Verify Rust setup
cd contracts && cargo build && cd ..
cd backend && cargo build && cd ..
```

### Environment Setup

Create a `.env` file in the root directory:

```bash
# Backend (see backend/README.md for full config)
DATABASE_URL=postgresql://user:pass@localhost:5432/stellarsettle
STELLAR_RPC_URL=https://soroban-testnet.stellar.org
PORT=3001

# Frontend (see frontend/README.md for full config)
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_NETWORK=testnet
```

---

## Running Tests

### Run All Tests

```bash
make test
```

### Run Tests by Package

```bash
# Contracts
make test-contracts

# Backend
make test-backend

# Frontend
make test-frontend
```

### Watch Mode (Contracts Only)

```bash
make dev-contracts
```

---

## Code Style & Formatting

### Format All Code

```bash
make fmt
```

### Check Formatting (Without Changes)

```bash
make fmt-check
```

### Format by Package

```bash
make fmt-contracts    # Rust: cargo fmt
make fmt-backend      # Rust: cargo fmt
make fmt-frontend     # TypeScript: prettier
```

### Lint All Code

```bash
make lint
```

### Lint by Package

```bash
make lint-contracts   # cargo clippy
make lint-backend     # cargo clippy
make lint-frontend    # eslint
```

---

## Pre-commit Hooks

Pre-commit hooks automatically run linters and formatters before each commit, catching issues early.

### Installation

1. **Install pre-commit framework:**
   ```bash
   pip install pre-commit
   ```

2. **Install the git hook into this repository:**
   ```bash
   pre-commit install
   ```

3. **Verify installation:**
   ```bash
   git commit --allow-empty -m "Test pre-commit" 2>&1 | grep -q "cargo fmt" && echo "✓ Hooks installed"
   ```

### What Gets Checked

On every `git commit`, the hooks will:

- **Rust (contracts + backend):**
  - Run `cargo fmt --check` (formatting)
  - Run `cargo clippy` (linting)

- **TypeScript (frontend):**
  - Run `eslint --fix` (linting)
  - Run `prettier` (formatting)

- **Markdown:**
  - Fix trailing whitespace
  - Fix missing final newline

### If a Hook Fails

If a pre-commit hook fails:

1. **Fix the issues:**
   ```bash
   # For Rust code
   make fmt-contracts && make fmt-backend

   # For TypeScript code
   make fmt-frontend && make lint-frontend
   ```

2. **Stage the fixes:**
   ```bash
   git add .
   ```

3. **Try committing again:**
   ```bash
   git commit -m "Your message"
   ```

### Running Hooks Manually

To check all files without committing:

```bash
pre-commit run --all-files
```

To run a specific hook:

```bash
pre-commit run cargo-fmt --all-files
pre-commit run eslint --all-files
```

### Bypassing Hooks (Not Recommended)

If you absolutely need to skip hooks for a commit:

```bash
git commit --no-verify -m "Your message"
```

⚠️ **Warning:** Skipping hooks may cause CI/CD to fail. Only do this if you plan to fix the issues before pushing.

### Troubleshooting Pre-commit

**Hooks not running after install:**
```bash
# Reinstall the hook
pre-commit install

# Verify hook script exists
ls -la .git/hooks/pre-commit
```

**"command not found" errors:**
- Ensure `cargo` and `npm` are in your PATH
- Run from the repository root directory

**Slow hook execution:**
- Hooks cache results; first run is slowest
- Run `pre-commit clean` to clear cache if issues occur

---

## Making Changes

### Branch Naming

Use descriptive branch names:

```bash
git checkout -b feature/add-settlement-ui
git checkout -b fix/handle-network-errors
git checkout -b docs/update-readme
```

### Commit Messages

Write clear, concise commit messages:

```
Add support for multi-signature settlements

- Implement multisig proposal voting
- Add smart contract validation
- Update UI to show pending approvals

Closes #123
```

### Before Pushing

1. **Run pre-commit hooks:**
   ```bash
   pre-commit run --all-files
   ```

2. **Run CI checks locally:**
   ```bash
   make ci  # Runs: fmt-check, lint, test
   ```

3. **Build for production:**
   ```bash
   make build
   ```

4. **Push to your fork:**
   ```bash
   git push origin your-branch-name
   ```

5. **Open a Pull Request** on GitHub

### Feature Proposals (GitHub Discussions)

Feature proposals are discussed in the **Ideas** category of
[GitHub Discussions](https://github.com/Kingsman-99/stellarsettle/discussions/categories/ideas)
so they stay separate from bug reports in Issues.

**Proposal process:**

1. **Start a discussion** in the **Ideas** category using the pinned proposal
template. Describe the problem, the intended users, the expected behavior, and
any alternatives you considered.
2. **Gather feedback** from maintainers and other contributors in the discussion
thread. Refine the scope based on the conversation.
3. **Open an issue** once the proposal has rough consensus, linking back to the
discussion. The issue becomes the tracked specification for implementation.
4. **Submit a pull request** that links the issue (see
[Soroban Contract Feature Changes](#soroban-contract-feature-changes) for
contract-specific requirements).

Please use **Issues** for bugs and regressions, and **Discussions → Ideas** for
new features and enhancements.

### Changelog

All notable changes are tracked in [`CHANGELOG.md`](CHANGELOG.md), which follows the [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) conventions.

**Any PR that affects contract behavior must update `CHANGELOG.md`:**

- Add an entry under the `[Unreleased]` section (or the version being prepared) describing the change.
- If the change alters the contract's public interface, storage layout, or behavior, bump the on-chain version numbers consistently:
  - `version()` — the contract version
  - `storage_schema_version()` — the storage schema version (only when the storage layout changes)
- Keep the changelog entry, `version()`, and `storage_schema_version()` in sync — reviewers will check this.

### Release & Mainnet Work

Before any mainnet deployment, work through [`docs/MAINNET_CHECKLIST.md`](docs/MAINNET_CHECKLIST.md). It covers configuration review, access control setup, and post-deploy verification.

---

## Project Status

High-level progress across the backend, frontend, contracts, and devops work areas is tracked in [`docs/STATUS.md`](docs/STATUS.md).

**Maintainers:** update `docs/STATUS.md` periodically (e.g. at the end of each milestone or release) so it reflects what is in progress, done, and blocked.

---

## Soroban Contract Feature Changes

### Propose the specification first

Before implementing a new Soroban contract feature, open a GitHub issue describing
the proposed behavior and ask maintainers to agree on the scope. Include:

- The problem and intended users, with concrete expected behavior and acceptance
  criteria.
- Any proposed contract entrypoints, inputs, outputs, events, and error cases.
- The affected authorization rules, persistent state, and compatibility or
  migration implications.
- Relevant alternatives, assumptions, and security or resource concerns.

Link the agreed specification issue from the implementation pull request. This
gives maintainers and contributors a chance to resolve interface and security
questions before on-chain behavior is added.

### Branches and pull requests

Start from the latest `main` and use the existing descriptive branch convention.
For example, use `feature/<issue>-<short-description>` for a feature, or
`fix/<issue>-<short-description>` for a fix. Keep contract changes focused and
do not develop directly on `main`.

Open the pull request against `main`. Describe the behavior and any changes to
the public interface, authorization, stored state, events, or errors. Link the
specification issue, include the validation commands and their results, and
complete the security checklist below. Use `Closes #<issue>` when the pull
request fully addresses its issue, and ensure the repository's required checks
pass before merging.

### Tests and validation

Add contract tests alongside the affected contract tests under
`con

/* … truncated 5296 chars — edit only what you need near the top … */
