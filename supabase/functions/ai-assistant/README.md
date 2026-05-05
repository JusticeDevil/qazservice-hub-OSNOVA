# Edge Function: ai-assistant

ИИ-помощник на базе Google Gemini API для авто-диагностики заявок и чата по оборудованию.

## Секрет

В Supabase Dashboard → Project Settings → Edge Functions задайте секрет:

- **GEMINI_API_KEY** — API-ключ из [Google AI Studio](https://aistudio.google.com/apikey)

## Действия

**POST** тело JSON:

- **analyze** — авто-диагностика по описанию заявки:
  - `action: "analyze"`
  - `description: string` (обязательно)
  - `equipment_name?: string`
  - `equipment_category?: string`
  - Ответ: `{ suggestions: { possible_causes, steps, summary } }`

- **chat** — диалог с контекстом заявки:
  - `action: "chat"`
  - `message: string` (обязательно)
  - `history?: { role: "user" | "model", content: string }[]`
  - `equipment_name?: string`
  - `request_description?: string`
  - Ответ: `{ reply: string }`

## Деплой

```bash
supabase functions deploy ai-assistant --project-ref YOUR_REF
```

Секрет передаётся так:

```bash
supabase secrets set GEMINI_API_KEY=your_key --project-ref YOUR_REF
```
