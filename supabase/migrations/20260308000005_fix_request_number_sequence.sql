-- После бэкфилла последовательность осталась с START 1, новые заявки получали MR-00001 и конфликт с существующими.
-- Устанавливаем последовательность в (максимальный уже использованный номер + 1).

SELECT setval(
  'public.maintenance_request_number_seq',
  (SELECT COALESCE(MAX(CAST(REGEXP_REPLACE(request_number, '^MR-', '') AS INTEGER)), 0)
   FROM public.maintenance_requests
   WHERE request_number ~ '^MR-[0-9]+$')
);
