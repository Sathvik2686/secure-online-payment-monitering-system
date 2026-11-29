-- Store transfer counterparties and let recipients view incoming transactions.
ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS recipient_user_id uuid
    REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sender_email text,
  ADD COLUMN IF NOT EXISTS recipient_email text;

CREATE INDEX IF NOT EXISTS transactions_recipient_created_idx
  ON public.transactions(recipient_user_id, created_at DESC);

DROP POLICY IF EXISTS "Recipients can view incoming transactions" ON public.transactions;
CREATE POLICY "Recipients can view incoming transactions"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_user_id);

DROP POLICY IF EXISTS "Users can update own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Users can delete own transactions" ON public.transactions;

-- New self-registered accounts are always regular users. Admin roles must be
-- assigned by an existing database administrator.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'analyst')
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.send_transaction(
  p_transaction_id text,
  p_customer_user_id text,
  p_recipient_email text,
  p_amount numeric,
  p_location text,
  p_risk_score integer,
  p_status text,
  p_risk_factors text[]
)
RETURNS SETOF public.transactions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  sender_id uuid := auth.uid();
  sender_address text := auth.jwt() ->> 'email';
  recipient_id uuid;
  recipient_address text;
  created_transaction public.transactions;
BEGIN
  IF sender_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to send a transaction.'
      USING ERRCODE = '28000';
  END IF;

  SELECT p.id, p.email
  INTO recipient_id, recipient_address
  FROM public.profiles AS p
  WHERE lower(p.email) = lower(trim(p_recipient_email))
  LIMIT 1;

  IF recipient_id IS NULL THEN
    RAISE EXCEPTION 'No registered account was found for that email address.';
  END IF;

  IF recipient_id = sender_id THEN
    RAISE EXCEPTION 'You cannot send a transaction to your own account.';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    transaction_id,
    customer_user_id,
    recipient_user_id,
    sender_email,
    recipient_email,
    direction,
    amount,
    location,
    risk_score,
    status,
    risk_factors
  )
  VALUES (
    sender_id,
    trim(p_transaction_id),
    trim(p_customer_user_id),
    recipient_id,
    sender_address,
    recipient_address,
    'sent',
    p_amount,
    COALESCE(NULLIF(trim(p_location), ''), 'Unknown'),
    p_risk_score,
    p_status,
    COALESCE(p_risk_factors, '{}')
  )
  RETURNING * INTO created_transaction;

  IF created_transaction.status = 'suspicious' THEN
    INSERT INTO public.transaction_alerts (
      transaction_id,
      user_id,
      title,
      message,
      severity
    )
    VALUES (
      created_transaction.id,
      sender_id,
      'Suspicious transaction ' || created_transaction.transaction_id,
      'Risk score ' || created_transaction.risk_score || '/100. Factors: ' ||
        array_to_string(created_transaction.risk_factors, '; ') || '.',
      CASE
        WHEN created_transaction.risk_score >= 80 THEN 'critical'
        WHEN created_transaction.risk_score >= 65 THEN 'high'
        ELSE 'medium'
      END
    );
  END IF;

  RETURN NEXT created_transaction;
  RETURN;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.send_transaction(text, text, text, numeric, text, integer, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_transaction(text, text, text, numeric, text, integer, text, text[]) TO authenticated;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'transactions'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'transaction_alerts'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transaction_alerts;
  END IF;
END;
$$;
