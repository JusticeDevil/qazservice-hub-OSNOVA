-- Назначать техника только после подтверждения начальника (подтверждение перед работой).
-- Новые заявки не назначаются автоматически; автоназначение по кнопке — только по одобренным заявкам.

-- Отключить автоназначение при создании заявки (пусть начальник сначала подтвердит)
DROP TRIGGER IF EXISTS auto_assign_on_new_request ON public.maintenance_requests;

-- Автоназначение по кнопке: только заявки, которые начальник уже разрешил к выполнению
CREATE OR REPLACE FUNCTION public.auto_assign_all_pending()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  assigned_count int := 0;
  no_tech_count int := 0;
BEGIN
  FOR r IN
    SELECT id FROM public.maintenance_requests
    WHERE status = 'pending'
      AND assigned_to IS NULL
      AND chief_approved_to_start_at IS NOT NULL
    ORDER BY
      CASE priority
        WHEN 'critical' THEN 1
        WHEN 'high' THEN 2
        WHEN 'medium' THEN 3
        WHEN 'low' THEN 4
        ELSE 5
      END,
      created_at ASC
  LOOP
    IF public.auto_assign_technician(r.id) IS NOT NULL THEN
      assigned_count := assigned_count + 1;
    ELSE
      no_tech_count := no_tech_count + 1;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('assigned', assigned_count, 'no_technician', no_tech_count);
END;
$$;

COMMENT ON FUNCTION public.auto_assign_all_pending() IS 'Назначает техников только на заявки, одобренные начальником (chief_approved_to_start_at IS NOT NULL).';
