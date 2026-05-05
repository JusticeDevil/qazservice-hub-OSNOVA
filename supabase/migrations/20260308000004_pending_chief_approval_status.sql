-- Статус «ожидает подтверждения начальника»: техник отметил выполнение, начальник должен подтвердить приём.
-- После подтверждения статус меняется на completed — заявка попадает в отчёты и графики.

ALTER TABLE public.maintenance_requests
  DROP CONSTRAINT IF EXISTS maintenance_requests_status_check;

ALTER TABLE public.maintenance_requests
  ADD CONSTRAINT maintenance_requests_status_check
  CHECK (status IN ('pending', 'in_progress', 'pending_chief_approval', 'completed', 'cancelled'));

COMMENT ON COLUMN public.maintenance_requests.status IS 'pending | in_progress | pending_chief_approval (техник отметил выполнение) | completed (начальник подтвердил) | cancelled';
