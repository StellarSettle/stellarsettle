# Security notes

## Flash loans (`loan_manager`)

Flash loans are not an intended feature. `borrow` requires the caller's
collateral to already be deposited and checks the resulting health factor
before any tokens leave the pool, so a borrow cannot be funded by the same
borrowed amount and repaid within one transaction without collateral.
Borrowing and repaying in the same transaction leaves pool accounting
unchanged. Covered by `contracts/loan_manager/src/test_flash_loan_guard.rs`.

## Static analysis (Semgrep)

The `.github/workflows/semgrep.yml` workflow runs Semgrep on every pull
request using the `p/javascript` and `p/typescript` rule sets. Results are
uploaded to the Security tab (code scanning alerts) so findings can be
triaged alongside other repository alerts.

High-severity findings block the pull request: the workflow fails when
Semgrep reports an error-level finding, so the PR cannot be merged until the
issue is fixed or explicitly suppressed.

### Suppressing false positives

False positives must be suppressed inline with a `nosemgrep` comment, and the
suppression must be accompanied by a comment explaining why the finding is a
false positive. For example:

```ts
// nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp
// Input is escaped with escapeRegExp() before being passed to RegExp.
const pattern = new RegExp(escapeRegExp(userInput));
```

Suppressions are reviewed: every `nosemgrep` annotation should be justified in
the accompanying comment, and reviewers should confirm the finding is genuinely
a false positive rather than a real issue being hidden. Suppressions without an
explanatory comment should be rejected during review.