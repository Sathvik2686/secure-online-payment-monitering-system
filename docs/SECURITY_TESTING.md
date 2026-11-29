# Security Testing

## Automated tests

- Smart-contract unit tests:
  `npm run test:contracts`
- Frontend build:
  `npm run build`
- Type checks:
  `npm run typecheck`
- Lint:
  `npm run lint`

## Manual test cases

1. Anchor a safe simulated transaction and verify it on-chain.
2. Submit a suspicious simulated attempt; confirm it is visible to the sender/admin for review, hidden from the recipient, excluded from sent/received totals, and not anchored on-chain.
3. Attempt a duplicate anchor and confirm the contract rejects it.
4. Attempt risk score 101 and status 2 and confirm rejection.
5. Change a database field after anchoring and confirm the recomputed hash differs.
6. Attempt direct access to another user's transaction under Supabase RLS.
7. Attempt client-side admin role promotion and confirm it is denied.
8. Disconnect MetaMask and confirm the application remains usable.
9. Deploy to Sepolia and verify the transaction on a block explorer.
10. Run OWASP ZAP against a locally owned test deployment.

## Evidence Record

For each run, record date/time, tester, commit or source version, environment, tool/version, exact test case, expected result, observed result, pass/fail, and sanitized screenshots/log references. No penetration test or external security review is claimed as completed merely because these cases are listed.
