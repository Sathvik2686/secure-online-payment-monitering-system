# System Architecture

## Components

1. React/Vite payment-monitoring interface.
2. Supabase authentication and PostgreSQL storage with row-level security.
3. Rule-based risk assessment for the simulated payment prototype.
4. Ethereum-compatible `PaymentAuditRegistry` smart contract.
5. MetaMask browser wallet and ethers.js for signed contract transactions.
6. Local JSON fallback for offline demonstrations.
7. Optional Sepolia testnet deployment for a public blockchain demonstration.

## Data Flow

1. The user submits a simulated transaction.
2. The frontend computes a deterministic risk preview, and trusted database code recomputes the risk decision.
3. The transaction attempt and any suspicious-activity alert are stored in the application database.
4. Row-level security lets recipients view only safe transactions; suspicious attempts remain available to the sender and administrators for review.
5. Only safe transactions count as sent/received and proceed to optional blockchain anchoring.
6. The frontend creates a canonical JSON Keccak-256 hash of the safe transaction data.
7. The wallet signs an `anchorPayment` contract transaction.
8. The contract stores the hash, transaction identifier, risk score, status, submitter, and timestamp.
9. A verifier reads the contract and compares the stored value with the locally recomputed hash.

The smart contract does not transfer value or receive card or bank credentials.
