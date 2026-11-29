-- Add account-type support and sent/received transaction classification.

ALTER TABLE public.transactions
  ADD COLUMN IF NOT EXISTS direction text NOT NULL DEFAULT 'sent'
  CHECK (direction IN ('sent', 'received'));

CREATE INDEX IF NOT EXISTS transactions_direction_idx
  ON public.transactions(user_id, direction, created_at DESC);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  selected_role text;
BEGIN
  selected_role := COALESCE(NEW.raw_user_meta_data->>'role', 'analyst');
  IF selected_role NOT IN ('admin', 'analyst') THEN
    selected_role := 'analyst';
  END IF;

  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, selected_role)
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      role = EXCLUDED.role;
  RETURN NEW;
END;
$$;
