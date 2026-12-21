# Loan Manager Storage Layout

Data dictionary for the persistent storage used by `contracts/loan_manager`.

## Storage Keys

| Key | Storage Type | Rust Type | Description |
| --- | --- | --- | --- |
| `DataKey::Admin` | Instance | `Address` | Contract administrator authorized to configure the loan manager and manage privileged operations. |
| `DataKey::LoanCounter` | Instance | `u64` | Monotonically increasing counter used to assign unique loan IDs. |
| `DataKey::Loan(u64)` | Persistent | `Loan` | Loan record keyed by loan ID, containing borrower, principal, interest, status, and repayment details. |
| `DataKey::LoanStatus(u64)` | Persistent | `LoanStatus` | Current lifecycle status of a loan (e.g. active, repaid, defaulted), keyed by loan ID. |
| `DataKey::Repayment(u64)` | Persistent | `Repayment` | Repayment record keyed by loan ID, tracking amounts paid and remaining balance. |
| `DataKey::Collateral(u64)` | Persistent | `Collateral` | Collateral information associated with a loan, keyed by loan ID. |
| `DataKey::Lender(u64)` | Persistent | `Address` | Address of the lender funding the loan, keyed by loan ID. |
| `DataKey::Borrower(u64)` | Persistent | `Address` | Address of the borrower receiving the loan, keyed by loan ID. |
| `DataKey::Paused` | Instance | `bool` | Global pause flag controlling whether loan operations are currently enabled. |

## Notes

- Instance storage holds small, frequently accessed contract-level configuration.
- Persistent storage holds per-loan records and is keyed by the loan ID returned from `LoanCounter`.
- All keys are defined in the `DataKey` enum in `contracts/loan_manager/src/storage.rs` (or equivalent module) and must remain in sync with the contract source.
