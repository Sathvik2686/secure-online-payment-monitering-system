DROP POLICY IF EXISTS "Recipients can view incoming transactions" ON public.transactions;
CREATE POLICY "Recipients can view incoming transactions"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = recipient_user_id AND status = 'safe');
