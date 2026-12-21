# Stellar & Soroban Glossary

A quick reference for contributors new to Stellar and Soroban. Terms are listed alphabetically.

- **Account**: A Stellar network entity identified by a public key that can hold balances and submit transactions. Every account has a sequence number.
- **Asset**: A representation of value on Stellar, either native (XLM) or issued by an account (e.g., USDC).
- **Contract (Soroban)**: A WebAssembly (WASM) program deployed to the Stellar network that can hold state and be invoked by transactions.
- **Contract ID**: The unique identifier of a deployed Soroban contract, derived from its WASM hash and deployer/salt.
- **Footprint**: The set of ledger entries a Soroban transaction reads and writes, declared up front so the network can parallelize and price execution.
- **Horizon**: Stellar's HTTP API for querying ledger state, accounts, transactions, and operations.
- **Ledger**: A snapshot of the entire Stellar network state at a point in time, produced roughly every 5 seconds.
- **Ledger Entry**: A single key/value record within a ledger (e.g., an account, trustline, contract data entry, or contract code).
- **Lumens (XLM)**: The native asset of the Stellar network, used for fees, reserves, and value transfer.
- **Network Passphrase**: A string identifying which Stellar network (mainnet, testnet, futurenet) a transaction is signed for, preventing cross-network replay.
- **Operation**: A single action within a transaction (e.g., payment, create account, invoke contract).
- **SAC (Stellar Asset Contract)**: A built-in Soroban contract that wraps a Stellar asset (XLM or an issued asset) so it can be used from Soroban contracts with a standard token interface.
- **Sequence Number**: A per-account counter incremented with each transaction; it orders transactions and prevents replay.
- **Soroban**: Stellar's smart contract platform, executing WASM contracts with resource-metered, footprint-declared transactions.
- **Stellar Development Foundation (SDF)**: The non-profit organization that stewards the Stellar network and its reference implementations.
- **Stroop**: The smallest unit of XLM; 1 XLM = 10,000,000 stroops.
- **Transaction**: A signed, atomic bundle of one or more operations submitted to the network.
- **Trustline**: An account's explicit opt-in to hold a specific issued asset, created via a `changeTrust` operation.
- **USDC on Stellar**: USD Coin issued on Stellar by Circle as a Stellar asset, usable natively or via its SAC in Soroban.
- **WASM**: WebAssembly, the bytecode format Soroban contracts are compiled to and executed as.
