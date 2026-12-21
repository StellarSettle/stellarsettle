# StellarSettle Storage Layout

Data dictionary of every persistent storage key used by the `stellarsettle` contract.

| Key type | Key value | Value type | Description | Lifetime |
| --- | --- | --- | --- | --- |
| `DataKey::Admin` | `Admin` | `Address` | Contract administrator authorized to perform privileged operations. | Instance |
| `DataKey::Config` | `Config` | `Config` | Contract configuration parameters (fees, limits, and related settings). | Instance |
| `DataKey::Paused` | `Paused` | `bool` | Global pause flag controlling whether contract operations are enabled. | Instance |
| `DataKey::Balance(Address)` | `Balance(address)` | `i128` | Token balance held by a given address. | Persistent |
| `DataKey::Allowance(Address, Address)` | `Allowance(owner, spender)` | `i128` | Approved spending allowance from `owner` to `spender`. | Persistent |
| `DataKey::Escrow(u64)` | `Escrow(id)` | `Escrow` | Escrow record identified by its numeric ID. | Persistent |
| `DataKey::Order(u64)` | `Order(id)` | `Order` | Order record identified by its numeric ID. | Persistent |
| `DataKey::Dispute(u64)` | `Dispute(id)` | `Dispute` | Dispute record identified by its numeric ID. | Persistent |
| `DataKey::Nonce(Address)` | `Nonce(address)` | `u64` | Per-address replay-protection nonce. | Persistent |

> Note: Key variants and value types above are documented from `contracts/stellarsettle/src/types.rs` and should be re-verified against the contract source whenever storage keys change.
