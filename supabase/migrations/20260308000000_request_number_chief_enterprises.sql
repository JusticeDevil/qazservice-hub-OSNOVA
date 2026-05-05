-- 1) Номер заявки: поле request_number (MR-00001, MR-00002, ...)
CREATE SEQUENCE IF NOT EXISTS public.maintenance_request_number_seq START 1;

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS request_number TEXT UNIQUE;

-- Backfill: присвоить номера существующим заявкам по дате создания
DO $$
DECLARE
  r RECORD;
  n INT := 0;
BEGIN
  FOR r IN (SELECT id FROM public.maintenance_requests WHERE request_number IS NULL ORDER BY created_at)
  LOOP
    n := n + 1;
    UPDATE public.maintenance_requests
    SET request_number = 'MR-' || lpad(n::text, 5, '0')
    WHERE id = r.id;
  END LOOP;
END $$;

-- Для новых заявок: генерация номера в триггере
CREATE OR REPLACE FUNCTION public.set_maintenance_request_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.request_number IS NULL OR NEW.request_number = '' THEN
    NEW.request_number := 'MR-' || lpad(nextval('public.maintenance_request_number_seq')::text, 5, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_maintenance_request_number_trigger ON public.maintenance_requests;
CREATE TRIGGER set_maintenance_request_number_trigger
  BEFORE INSERT ON public.maintenance_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_maintenance_request_number();

-- После бэкфилла можно сделать NOT NULL (опционально)
-- ALTER TABLE public.maintenance_requests ALTER COLUMN request_number SET NOT NULL;

-- 2) Роль начальника и подтверждение перед принятием работы
-- (значение 'chief' в app_role должно быть добавлено отдельной миграцией 20260307999999 и закоммичено до запуска этой)

ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS chief_approved_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS chief_approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL;

COMMENT ON COLUMN public.maintenance_requests.chief_approved_at IS 'Когда начальник подтвердил приём работы';
COMMENT ON COLUMN public.maintenance_requests.chief_approved_by IS 'Кто (начальник) подтвердил приём работы';

-- Начальник может просматривать все заявки и обновлять (подтверждение)
DROP POLICY IF EXISTS "Chiefs can view all requests" ON public.maintenance_requests;
CREATE POLICY "Chiefs can view all requests" ON public.maintenance_requests
  FOR SELECT USING (public.has_role(auth.uid(), 'chief'));

DROP POLICY IF EXISTS "Chiefs can update requests for approval" ON public.maintenance_requests;
CREATE POLICY "Chiefs can update requests for approval" ON public.maintenance_requests
  FOR UPDATE USING (public.has_role(auth.uid(), 'chief'));

-- 3) Предприятия и привязка оборудования
CREATE TABLE IF NOT EXISTS public.enterprises (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.enterprises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can view enterprises" ON public.enterprises;
CREATE POLICY "Authenticated can view enterprises" ON public.enterprises
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Admins can manage enterprises" ON public.enterprises;
CREATE POLICY "Admins can manage enterprises" ON public.enterprises
  FOR ALL USING (public.has_role(auth.uid(), 'administrator'));

ALTER TABLE public.equipment
  ADD COLUMN IF NOT EXISTS enterprise_id UUID REFERENCES public.enterprises(id) ON DELETE SET NULL;

DROP TRIGGER IF EXISTS update_enterprises_updated_at ON public.enterprises;
CREATE TRIGGER update_enterprises_updated_at
  BEFORE UPDATE ON public.enterprises
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Сиды предприятий (примеры) — только если таблица пустая
INSERT INTO public.enterprises (name)
SELECT n FROM (VALUES ('Цех №1'), ('Цех №2'), ('Склад')) AS t(n)
WHERE NOT EXISTS (SELECT 1 FROM public.enterprises LIMIT 1);
