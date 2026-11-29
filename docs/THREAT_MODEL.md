# Threat Model

## Assets

- User identities and account roles.
- Simulated payment records.
- Risk scores and alert decisions.
- Blockchain record hashes and audit metadata.
- Wallet and deployment credentials.

## Trust Boundaries

- Browser to backend/database.
- Wallet to Ethereum RPC and smart contract.
- Supabase authentication to row-level security policies.
- Deployment operator to blockchain deployment keys.

## Threats and Mitigations

| Threat | Mitigation |
|---|---|
| Unauthorized account or admin access | Supabase authentication, profile roles, RLS policies, and server-side role checks |
| Transaction tampering | Canonical Keccak-256 record hash and on-chain verification |
| Duplicate blockchain records | Contract mapping and duplicate-anchor revert |
| Invalid risk values | Range and status checks in Solidity |
| Malicious browser input | Database constraints and server-side transaction function |
| Private-key compromise | Separate test deployment key; never commit keys; hardware wallet recommended |
| Replay or unauthorized signing | Wallet approval for every contract transaction |
| Local database exposure | Local-only middleware and explicit separation from production data |
| False fraud classification | UI labels results as heuristic risk indicators, not fraud proof |
| Brute-force sign-in attempts | Supabase authentication controls; configure and test provider rate limits before any public demonstration |

## Residual Risks

The off-chain database remains mutable. Blockchain anchoring detects changes to anchored records but does not make the database immutable. The browser-submitted audit reference must be checked against the configured contract; it is not independently attested by a backend chain indexer. The rule engine is heuristic and must not be used for real fraud decisions. Testnet only is used unless a separate regulated production architecture is approved.
