-- Обновление триггеров для корректного сохранения роли при регистрации.
-- Выполните в Supabase SQL Editor если роли уже созданы, но сохраняются как employee.

-- 1. Функция при создании пользователя (роль из raw_user_meta_data)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role app_role;
BEGIN
  INSERT INTO public.profiles (user_id, full_name)
  VALUES (NEW.id, COALESCE(NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''), NEW.email));

  user_role := CASE
    WHEN NEW.raw_user_meta_data->>'role' IN ('administrator', 'technician', 'employee', 'chief')
    THEN (NEW.raw_user_meta_data->>'role')::app_role
    ELSE 'employee'::app_role
  END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, user_role)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

  RETURN NEW;
END;
$$;

-- 2. Функция и триггер при обновлении метаданных (например после подтверждения email)
CREATE OR REPLACE FUNCTION public.sync_user_role_from_metadata()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role app_role;
BEGIN
  user_role := CASE
    WHEN NEW.raw_user_meta_data->>'role' IN ('administrator', 'technician', 'employee', 'chief')
    THEN (NEW.raw_user_meta_data->>'role')::app_role
    ELSE 'employee'::app_role
  END;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, user_role)
  ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
  AFTER UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW
  WHEN (OLD.raw_user_meta_data IS DISTINCT FROM NEW.raw_user_meta_data)
  EXECUTE FUNCTION public.sync_user_role_from_metadata();
