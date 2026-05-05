-- Автоназначение техников на заявки: по загрузке (у кого меньше открытых заявок)

-- Назначить одну заявку на техника с минимальным числом открытых заявок (pending + in_progress).
-- Если техников нет — заявка остаётся без назначения.
CREATE OR REPLACE FUNCTION public.auto_assign_technician(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_technician_id uuid;
BEGIN
  -- Выбрать техника с минимальным количеством открытых заявок
  SELECT t.user_id INTO v_technician_id
  FROM (
    SELECT p.user_id,
           (SELECT count(*) FROM public.maintenance_requests r
            WHERE r.assigned_to = p.user_id AND r.status IN ('pending', 'in_progress')) AS open_count
    FROM public.profiles p
    INNER JOIN public.user_roles ur ON ur.user_id = p.user_id AND ur.role = 'technician'
  ) t
  ORDER BY t.open_count ASC
  LIMIT 1;

  IF v_technician_id IS NOT NULL THEN
    UPDATE public.maintenance_requests
    SET assigned_to = v_technician_id,
        status = 'in_progress',
        updated_at = now()
    WHERE id = p_request_id;
  END IF;

  RETURN v_technician_id;
END;
$$;

COMMENT ON FUNCTION public.auto_assign_technician(uuid) IS 'Назначает заявку на техника с наименьшей загрузкой. Возвращает user_id техника или NULL.';

-- Триггер: при создании заявки без назначения — автоназначить техника
CREATE OR REPLACE FUNCTION public.trigger_auto_assign_on_new_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.assigned_to IS NULL AND NEW.status = 'pending' THEN
    PERFORM public.auto_assign_technician(NEW.id);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS auto_assign_on_new_request ON public.maintenance_requests;
CREATE TRIGGER auto_assign_on_new_request
  AFTER INSERT ON public.maintenance_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_auto_assign_on_new_request();

-- Назначить всех незакреплённых заявок (для кнопки «Автоназначение» в интерфейсе)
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
    WHERE status = 'pending' AND assigned_to IS NULL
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

  RETURN jsonb_build_object(
    'assigned', assigned_count,
    'no_technician', no_tech_count
  );
END;
$$;

COMMENT ON FUNCTION public.auto_assign_all_pending() IS 'Назначает техников на все заявки в статусе pending без назначения. Сначала по приоритету. Возвращает { assigned, no_technician }.';

GRANT EXECUTE ON FUNCTION public.auto_assign_technician(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.auto_assign_technician(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.auto_assign_all_pending() TO authenticated;
GRANT EXECUTE ON FUNCTION public.auto_assign_all_pending() TO service_role;
