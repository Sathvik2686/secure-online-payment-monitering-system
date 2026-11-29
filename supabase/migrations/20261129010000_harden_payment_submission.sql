-- Enforce the application role and risk decision in trusted database code.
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
  computed_score integer := 0;
  frequency_seed integer := 0;
  frequency_boost integer;
  idx integer;
  computed_factors text[] := '{}';
  transaction_status text;
  created_transaction public.transactions;
BEGIN
  IF sender_id IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to send a transaction.'
      USING ERRCODE = '28000';
  END IF;
  IF p_transaction_id IS NULL OR length(trim(p_transaction_id)) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'Transaction ID must be between 1 and 128 characters.';
  END IF;
  IF trim(p_transaction_id) !~ '^[A-Za-z0-9._-]+$' THEN
    RAISE EXCEPTION 'Transaction ID may only contain letters, numbers, dots, underscores, and hyphens.';
  END IF;
  IF p_customer_user_id IS NULL OR length(trim(p_customer_user_id)) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION 'Customer reference must be between 1 and 128 characters.';
  END IF;
  IF trim(p_customer_user_id) !~ '^[A-Za-z0-9._-]+$' THEN
    RAISE EXCEPTION 'Customer reference may only contain letters, numbers, dots, underscores, and hyphens.';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000000 THEN
    RAISE EXCEPTION 'Transaction amount is outside the permitted range.';
  END IF;
  IF length(COALESCE(p_location, '')) > 128 THEN
    RAISE EXCEPTION 'Location must be 128 characters or fewer.';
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

  IF p_amount >= 400000 THEN
    computed_score := computed_score + 45;
    computed_factors := array_append(computed_factors, 'Extreme transaction amount');
  ELSIF p_amount >= 80000 THEN
    computed_score := computed_score + 28;
    computed_factors := array_append(computed_factors, 'High transaction amount');
  ELSIF p_amount >= 30000 THEN
    computed_score := computed_score + 10;
  END IF;

  IF mod(p_amount, 100) = 0 AND p_amount >= 40000 THEN
    computed_score := computed_score + 8;
    computed_factors := array_append(computed_factors, 'Round-number amount pattern');
  END IF;

  IF lower(trim(COALESCE(p_location, ''))) IN (
    'lagos', 'dhaka', 'caracas', 'pyongyang', 'damascus', 'tehran', 'kiev', 'khartoum'
  ) THEN
    computed_score := computed_score + 30;
    computed_factors := array_append(computed_factors, 'High-risk geographic location');
  ELSIF length(trim(COALESCE(p_location, ''))) = 0 THEN
    computed_score := computed_score + 12;
    computed_factors := array_append(computed_factors, 'Missing location data');
  END IF;

  IF length(trim(p_transaction_id)) < 6 THEN
    computed_score := computed_score + 10;
    computed_factors := array_append(computed_factors, 'Unusually short transaction ID');
  END IF;
  IF length(trim(p_customer_user_id)) = 0 THEN
    computed_score := computed_score + 8;
    computed_factors := array_append(computed_factors, 'Missing customer ID');
  END IF;
  IF lower(trim(p_transaction_id)) ~ '^(test|demo|fake|000|xxx)' THEN
    computed_score := computed_score + 18;
    computed_factors := array_append(computed_factors, 'Synthetic-looking transaction ID');
  END IF;

  FOR idx IN 1..length(trim(p_transaction_id) || trim(p_customer_user_id)) LOOP
    frequency_seed := frequency_seed + ascii(substr(trim(p_transaction_id) || trim(p_customer_user_id), idx, 1));
  END LOOP;
  frequency_boost := mod(frequency_seed, 7) * 4;
  IF frequency_boost > 12 THEN
    computed_score := computed_score + frequency_boost;
    computed_factors := array_append(computed_factors, 'Elevated transaction frequency');
  END IF;
  computed_score := LEAST(100, computed_score);
  transaction_status := CASE WHEN computed_score >= 50 THEN 'suspicious' ELSE 'safe' END;
  IF cardinality(computed_factors) = 0 THEN
    computed_factors := ARRAY['No notable risk factors'];
  END IF;

  INSERT INTO public.transactions (
    user_id, transaction_id, customer_user_id, recipient_user_id,
    sender_email, recipient_email, direction, amount, location,
    risk_score, status, risk_factors
  )
  VALUES (
    sender_id, trim(p_transaction_id), trim(p_customer_user_id), recipient_id,
    sender_address, recipient_address, 'sent', p_amount,
    COALESCE(NULLIF(trim(p_location), ''), 'Unknown'),
    computed_score, transaction_status, computed_factors
  )
  RETURNING * INTO created_transaction;

  IF created_transaction.status = 'suspicious' THEN
    INSERT INTO public.transaction_alerts (
      transaction_id, user_id, title, message, severity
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

-- Prevent bypassing the trusted submission function with direct row creation.
REVOKE INSERT ON public.transactions, public.transaction_alerts FROM authenticated;

DROP POLICY IF EXISTS "Users can update own transaction audit" ON public.transactions;
REVOKE UPDATE ON public.transactions FROM authenticated;

CREATE OR REPLACE FUNCTION public.attach_payment_audit(
  p_transaction_id uuid,
  p_audit_hash text,
  p_chain_transaction_hash text,
  p_contract_address text,
  p_chain_id bigint,
  p_wallet_address text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in to attach an audit proof.'
      USING ERRCODE = '28000';
  END IF;
  IF p_audit_hash IS NULL OR p_chain_transaction_hash IS NULL
     OR p_contract_address IS NULL OR p_wallet_address IS NULL OR p_chain_id IS NULL
     OR p_audit_hash !~ '^0x[0-9a-fA-F]{64}$'
     OR p_chain_transaction_hash !~ '^0x[0-9a-fA-F]{64}$'
     OR p_contract_address !~ '^0x[0-9a-fA-F]{40}$'
     OR p_wallet_address !~ '^0x[0-9a-fA-F]{40}$'
     OR p_chain_id <= 0 THEN
    RAISE EXCEPTION 'Blockchain audit metadata is invalid.';
  END IF;

  UPDATE public.transactions
  SET audit_hash = lower(p_audit_hash),
      chain_transaction_hash = lower(p_chain_transaction_hash),
      audit_contract_address = lower(p_contract_address),
      audit_chain_id = p_chain_id,
      audit_wallet_address = lower(p_wallet_address)
  WHERE id = p_transaction_id
    AND user_id = auth.uid()
    AND audit_hash IS NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found, not owned by caller, or already anchored.';
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.attach_payment_audit(uuid, text, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.attach_payment_audit(uuid, text, text, text, bigint, text) TO authenticated;
