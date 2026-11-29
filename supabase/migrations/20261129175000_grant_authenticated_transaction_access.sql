GRANT SELECT, DELETE ON TABLE public.transactions TO authenticated;
GRANT SELECT, DELETE ON TABLE public.transaction_alerts TO authenticated;
GRANT UPDATE (is_resolved) ON TABLE public.transaction_alerts TO authenticated;
