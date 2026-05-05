-- Если база уже создана старыми миграциями — выполните только этот скрипт.
-- Нужен для работы формы контактов без авторизации (requester_id = null).

CREATE POLICY "Anonymous can create requests without requester" ON public.maintenance_requests
  FOR INSERT TO anon WITH CHECK (requester_id IS NULL);
