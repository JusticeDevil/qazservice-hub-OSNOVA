# Welcome to your Lovable project

## Project info

**URL**: https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID

## How can I edit this code?

There are several ways of editing your application.

**Use Lovable**

Simply visit the [Lovable Project](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and start prompting.

Changes made via Lovable will be committed automatically to this repo.

**Use your preferred IDE**

If you want to work locally using your own IDE, you can clone this repo and push changes. Pushed changes will also be reflected in Lovable.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Simply open [Lovable](https://lovable.dev/projects/REPLACE_WITH_PROJECT_ID) and click on Share -> Publish.

---

## Где вставить API-ключ Gemini (AI Помощник)

ИИ-помощник в заявках использует **Google Gemini API**. Ключ нужно хранить **только на сервере** (в Supabase), не в коде и не в `.env` на фронте.

### Вариант 1: через веб-интерфейс Supabase

Секреты для Edge Functions находятся **не** в Settings → Add Ons и **не** в Settings → API Keys. Нужен раздел **Edge Functions**:

1. Зайдите на [supabase.com](https://supabase.com) и откройте свой проект **Qazservice**.
2. В **главном левом меню** (где Database, Auth, Storage и т.д.) нажмите **Edge Functions**.
3. Вверху страницы Edge Functions перейдите на вкладку **Secrets** (или откройте раздел «Secrets» / «Manage secrets»).
4. Нажмите **Add new secret** (или **New secret**).
5. Укажите:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** ваш API-ключ из [Google AI Studio](https://aistudio.google.com/apikey).
6. Сохраните.

**Прямая ссылка** (подставьте вместо `YOUR_PROJECT_REF` идентификатор проекта из URL дашборда):  
`https://supabase.com/dashboard/project/YOUR_PROJECT_REF/functions/secrets`

### Вариант 2: через Supabase CLI

В терминале (в папке проекта или с указанием `--project-ref YOUR_REF`):

```bash
supabase secrets set GEMINI_API_KEY=ваш_ключ_здесь
```

Замените `ваш_ключ_здесь` на ключ из Google AI Studio.

### Как получить ключ Gemini

1. Откройте [Google AI Studio](https://aistudio.google.com/apikey).
2. Войдите в Google-аккаунт.
3. Нажмите **Create API key**, выберите проект или создайте новый.
4. Скопируйте ключ и вставьте его в Supabase (как выше) как значение `GEMINI_API_KEY`.

После этого задеплойте Edge Function `ai-assistant` (если ещё не деплоили). Ключ из секретов подхватится автоматически.

### Если в чате «AI Помощник» ошибка

Появилось сообщение **«Failed to send a request to the Edge Function»** — значит функция **в Supabase ещё не задеплоена**. В коде проекта она есть (`supabase/functions/ai-assistant/`), но в дашборде Supabase вы видите «Deploy your first Edge Function» и пустой список — поэтому приложение не может к ней обратиться.

**Что сделать: задеплоить функцию.** Два способа:

---

#### Способ 1: через Supabase CLI (удобно)

1. Установите [Supabase CLI](https://supabase.com/docs/guides/cli), если ещё нет.
2. В терминале откройте папку проекта и выполните:
   ```bash
   supabase login
   supabase link --project-ref qiapabrfidrenrdrdkxw
   supabase functions deploy ai-assistant
   ```
   (Используйте свой `project-ref` из URL дашборда: `supabase.com/dashboard/project/ЭТОТ_REF`.)
3. После деплоя в дашборде в разделе **Edge Functions** появится функция **ai-assistant**.
4. Задайте секрет **GEMINI_API_KEY** (Edge Functions → Secrets), как описано выше.

---

#### Способ 2: через редактор в дашборде

1. В Supabase: **Edge Functions** → **Deploy a new function**.
2. Выберите **Via Editor** → **Open Editor**.
3. Создайте функцию с именем **ai-assistant** (имя должно быть именно таким).
4. Скопируйте весь код из файла `supabase/functions/ai-assistant/index.ts` в вашем проекте и вставьте в редактор вместо шаблона.
5. Нажмите **Deploy**.
6. В разделе **Secrets** добавьте **GEMINI_API_KEY** (как в начале этой секции README).

---

После успешного деплоя в списке Edge Functions будет **ai-assistant**, тогда чат «AI Помощник» в приложении начнёт работать (при заданном GEMINI_API_KEY).

### «Failed to send a request to the Edge Function» — функция задеплоена, но приложение не достучивается

Сделайте по шагам:

1. **Один и тот же проект в Supabase и в приложении**  
   Функция у вас задеплоена на проекте с URL вида  
   `https://qiapabrfidrenrdrdkxw.supabase.co`.  
   В корне проекта в файле **`.env`** должно быть:
   ```env
   VITE_SUPABASE_URL=https://qiapabrfidrenrdrdkxw.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=ваш_anon_ключ_этого_же_проекта
   ```
   Подставьте свой **Project URL** и **anon public** ключ из Supabase: **Project Settings → API**. Используйте ключ **anon public** из блока **Legacy** (не `sb_publishable_` из нового блока). Если в `.env` указан другой проект — замените на тот, где задеплоена **ai-assistant**.

2. **Перезапуск приложения**  
   После любого изменения `.env` перезапустите dev-сервер (остановите и снова запустите `npm run dev`).

3. **Проверка в браузере**  
   Откройте **DevTools (F12) → вкладка Network**. Отправьте сообщение в чате «AI Помощник». Найдите запрос к `.../functions/v1/ai-assistant`:
   - **CORS error** — значит запрос идёт с другого домена/порта, проверьте, что в коде функции возвращаются заголовки CORS (они уже есть).
   - **404** — приложение дергает другой проект; сверьте URL в `.env` с проектом, где в дашборде видна функция **ai-assistant**.
   - **Failed to fetch / net::ERR_** — сетевая ошибка (фаервол, блокировщик рекламы, VPN).

4. **Секрет GEMINI_API_KEY**  
   В Supabase: **Edge Functions → Secrets**. Должен быть ключ **GEMINI_API_KEY**. Без него функция ответит ошибкой 500, но запрос до неё уже дойдёт — если у вас именно «Failed to send a request», чаще виноваты пункты 1–3.

### 401 Invalid JWT при вызове Edge Function

Если в чате приходит **401 Invalid JWT**, шлюз Supabase не принимает ваш ключ. Самое быстрое решение — задеплоить функцию **без проверки JWT** (вызов по URL останется доступен только вашему приложению, если не светить URL наружу).

В папке проекта в терминале выполните:

```bash
supabase functions deploy ai-assistant --no-verify-jwt
```

Если деплоите через браузер (Editor), после изменений один раз задеплойте через CLI с флагом выше. Дальше вызывайте чат снова — 401 должен пропасть.

--- 

**Если ошибка другая** (не «Failed to send request»), проверьте:

1. **Edge Function задеплоена**  
   В Supabase в меню слева должен быть пункт **Edge Functions**, в списке — функция **ai-assistant**. Если её нет, задеплойте из папки проекта:
   ```bash
   supabase functions deploy ai-assistant
   ```

2. **Задан секрет GEMINI_API_KEY**  
   Edge Functions → вкладка **Secrets** → есть запись с именем `GEMINI_API_KEY` и вашим ключом из Google AI Studio. Если нет — добавьте (см. выше).

3. **Ключ Gemini действует**  
   Зайдите на [aistudio.google.com/apikey](https://aistudio.google.com/apikey) и убедитесь, что ключ не удалён и у API включён доступ.

После изменений подождите 1–2 минуты и попробуйте отправить сообщение в чате снова.

---

## Can I connect a custom domain to my Lovable project?

Yes, you can!

To connect a domain, navigate to Project > Settings > Domains and click Connect Domain.

Read more here: [Setting up a custom domain](https://docs.lovable.dev/features/custom-domain#custom-domain)
