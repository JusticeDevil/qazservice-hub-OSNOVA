-- Добавить значение 'chief' в enum app_role.
-- ВАЖНО: выполните этот запрос отдельно и дождитесь успешного выполнения (commit),
-- затем выполните миграцию 20260308000000_request_number_chief_enterprises.sql
-- Иначе будет ошибка: "New enum values must be committed before they can be used."

DO $$
BEGIN
  ALTER TYPE public.app_role ADD VALUE 'chief';
EXCEPTION WHEN duplicate_object THEN
  NULL;
END $$;
