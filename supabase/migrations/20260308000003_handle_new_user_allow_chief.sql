-- Триггер handle_new_user не учитывал роль 'chief' — при регистрации ставилась 'employee'.
-- Обновляем функции, чтобы при выборе «Начальник» в БД сохранялась роль chief.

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

-- sync_user_role_from_metadata (если есть в вашей БД) — тоже разрешаем chief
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
