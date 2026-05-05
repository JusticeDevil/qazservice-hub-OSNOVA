-- Колонка для хранения ответов ИИ по заявке (авто-диагностика)
ALTER TABLE public.maintenance_requests
  ADD COLUMN IF NOT EXISTS ai_suggestions jsonb;

COMMENT ON COLUMN public.maintenance_requests.ai_suggestions IS 'Результат авто-диагностики ИИ: possible_causes, steps, summary';
