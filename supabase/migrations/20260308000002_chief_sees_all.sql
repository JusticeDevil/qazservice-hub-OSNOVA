-- Начальник — высшая роль с полным просмотром (всё видит, как администратор).
-- Управление ролями и оборудованием остаётся только у администратора.
-- Заявки: начальник уже видит все и может обновлять (подтверждение приёмки, назначение техников) из миграции 20260308000000.

-- Профили: начальник видит всех
DROP POLICY IF EXISTS "Chiefs can view all profiles" ON public.profiles;
CREATE POLICY "Chiefs can view all profiles" ON public.profiles
  FOR SELECT USING (public.has_role(auth.uid(), 'chief'));

-- Роли: начальник видит все роли (кто кем работает)
DROP POLICY IF EXISTS "Chiefs can view all roles" ON public.user_roles;
CREATE POLICY "Chiefs can view all roles" ON public.user_roles
  FOR SELECT USING (public.has_role(auth.uid(), 'chief'));

-- Логи: начальник видит все логи
DROP POLICY IF EXISTS "Chiefs can view all logs" ON public.activity_logs;
CREATE POLICY "Chiefs can view all logs" ON public.activity_logs
  FOR SELECT USING (public.has_role(auth.uid(), 'chief'));
