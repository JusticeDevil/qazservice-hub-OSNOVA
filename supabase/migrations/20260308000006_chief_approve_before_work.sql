-- Подтверждение начальника перед началом работ: разрешение на выполнение заявки.
-- После этого можно назначать техника и переводить в «В работе».

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS chief_approved_to_start_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS chief_approved_to_start_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.maintenance_requests.chief_approved_to_start_at IS 'Когда начальник разрешил выполнение заявки (подтверждение перед работой)';
COMMENT ON COLUMN public.maintenance_requests.chief_approved_to_start_by IS 'Кто (начальник) разрешил выполнение';
