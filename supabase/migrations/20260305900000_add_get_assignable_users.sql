-- Список только техников для назначения на заявку (без админов)
CREATE OR REPLACE FUNCTION public.get_assignable_users()
RETURNS TABLE (user_id uuid, full_name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.user_id, p.full_name
  FROM public.profiles p
  INNER JOIN public.user_roles r ON r.user_id = p.user_id AND r.role = 'technician'
  ORDER BY p.full_name;
$$;

-- Вызов разрешён любому авторизованному пользователю (для страницы заявок)
GRANT EXECUTE ON FUNCTION public.get_assignable_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_assignable_users() TO service_role;

COMMENT ON FUNCTION public.get_assignable_users() IS 'Список только техников для назначения на заявку (без администраторов)';
