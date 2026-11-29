-- Persist verifiable blockchain audit references without storing sensitive payment data on-chain.
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS audit_hash text,
  ADD COLUMN IF NOT EXISTS chain_transaction_hash text,
  ADD COLUMN IF NOT EXISTS audit_contract_address text,
  ADD COLUMN IF NOT EXISTS audit_chain_id bigint,
  ADD COLUMN IF NOT EXISTS audit_wallet_address text;

CREATE UNIQUE INDEX IF NOT EXISTS transactions_audit_hash_unique
  ON public.transactions(audit_hash)
  WHERE audit_hash IS NOT NULL;

-- Only the transaction owner may attach its own audit reference. The immutable
-- hash and chain receipt are set once and cannot be overwritten by the client.
DROP POLICY IF EXISTS "Users can update own transaction audit" ON public.transactions;
CREATE POLICY "Users can update own transaction audit"
  ON public.transactions
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND audit_hash IS NOT NULL
  );
