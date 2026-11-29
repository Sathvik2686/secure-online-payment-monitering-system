# Project Progress — Secure Online Payment Monitoring System

**Project name:** SentinelPay  
**Updated:** 29 November 2026

## Current status

The core academic prototype is working end to end: users sign in through Supabase, simulated transactions receive a rule-based risk assessment, suspicious attempts are kept for review but hidden from recipients, and safe transactions can be anchored to a local blockchain.

**This is not a payment gateway. No real money, card details, or bank transfers are processed.**

## What has been implemented

### Application and user accounts

- React and TypeScript web application for monitoring simulated payment activity.
- Supabase Auth sign-up and sign-in, with user profiles stored in PostgreSQL.
- Row Level Security (RLS) policies protect user and transaction data.
- Two-account simulated transfers: a safe transaction can appear as sent for the sender and received for the recipient.

### Risk checks and suspicious attempts

- Deterministic, rule-based risk scoring. The server recomputes the score rather than trusting the score supplied by the browser.
- Scores at or above 50 are classified as suspicious.
- Suspicious attempts are retained for sender/administrator review and alerting.
- RLS prevents the recipient from seeing suspicious attempts. They do not count as sent, received, or completed simulated volume, and are not anchored on-chain.
- The interface labels these records as **Blocked attempt**.

### Blockchain audit

- Solidity `PaymentAuditRegistry` contract and Hardhat tests.
- Local Hardhat network configured for chain ID `31337`.
- MetaMask approves blockchain transactions; it does not send the simulated payment amount.
- Safe simulated transactions can have a privacy-conscious record hash anchored and verified on the local chain. The raw payment record is not stored on-chain.

## Validation completed

- TypeScript typecheck passed.
- Production frontend build passed.
- Targeted ESLint checks passed with no errors.
- Four smart-contract tests passed in earlier validation.
- Hosted Supabase migrations were applied; the final remote migration check reported the database up to date.
- Authenticated database privileges and the recipient-only-safe RLS policy were checked.
- **Manual demo reported successful:** sign-in, safe transfer received by the second account, suspicious attempt blocked from the recipient, and safe transaction blockchain verification.

## Not completed or not claimed

- No real payment gateway, real funds, card processing, or bank/UPI integration.
- No Sepolia/public testnet deployment from this workspace.
- No Raspberry Pi or physical network-lab setup has been configured or tested.
- The full manual security test plan, independent security audit, and final security evidence package are not complete.
- The previously prepared long-form capstone report still needs to be updated with the current implementation and test evidence.

## Recommended next work

1. Add sanitized screenshots and test results for the safe transfer, suspicious block, and blockchain verification to the capstone report.
2. Update the report’s architecture, implementation, testing, and limitations sections to match this document.
3. Complete and record the remaining manual security tests in [`docs/SECURITY_TESTING.md`](./docs/SECURITY_TESTING.md).
4. Only if required by the capstone, plan a separate testnet deployment and Raspberry Pi demonstration.

## Related project documents

- [`README.md`](./README.md) — setup, status, and limitations.
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — system flow.
- [`docs/THREAT_MODEL.md`](./docs/THREAT_MODEL.md) — threats and mitigations.
- [`docs/SECURITY_TESTING.md`](./docs/SECURITY_TESTING.md) — test plan and evidence format.
- [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) — deployment and lab guidance.
