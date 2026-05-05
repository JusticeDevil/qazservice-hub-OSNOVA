// Скопируйте весь код ниже в редактор Edge Function в Supabase (замените шаблон целиком).
// Имя функции оставьте: ai-assistant

// import "jsr:@supabase/functions-js/edge-runtime.d.ts";  // раскомментируйте в редакторе Supabase, если попросит

// Supabase Edge Function: AI Assistant (Gemini API)
// Действия: analyze — авто-диагностика заявки; chat — диалог с контекстом оборудования

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent";

const SYSTEM_PROMPT = `Ты — эксперт по ремонту промышленного оборудования в Казахстане. Твои ответы должны быть технически точными, на русском языке, с учётом специфики станков ЧПУ, 3D-принтеров, лазерных и плазменных установок, измерительных систем. Отвечай кратко и по делу.`;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AnalyzeBody {
  action: "analyze";
  description: string;
  equipment_name?: string;
  equipment_category?: string;
}

interface ChatBody {
  action: "chat";
  message: string;
  history?: { role: "user" | "model"; content: string }[];
  equipment_name?: string;
  request_description?: string;
}

type Body = AnalyzeBody | ChatBody;

function parseJson<T>(str: string): T | null {
  try {
    return JSON.parse(str) as T;
  } catch {
    return null;
  }
}

async function callGemini(
  apiKey: string,
  systemInstruction: string,
  userContent: string,
  generationConfig?: { responseMimeType?: string }
) {
  const url = `${GEMINI_URL}?key=${apiKey}`;
  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userContent }] }],
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: 2048,
      ...generationConfig,
    },
  };
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API error: ${res.status} ${err}`);
  }
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text =
    data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
  return text;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: "GEMINI_API_KEY not configured" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  let body: Body;
  try {
    const raw = await req.text();
    body = parseJson<Body>(raw);
    if (!body || typeof (body as Body).action !== "string") {
      return new Response(
        JSON.stringify({ error: "Invalid body: action required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
  } catch (e) {
    return new Response(
      JSON.stringify({ error: String(e) }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    if (body.action === "analyze") {
      const { description, equipment_name, equipment_category } = body;
      if (!description?.trim()) {
        return new Response(
          JSON.stringify({ error: "description required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const equipmentContext = [equipment_name, equipment_category].filter(Boolean).join(", ");
      const prompt = `По описанию неисправности проведи краткую авто-диагностику.

Оборудование: ${equipmentContext || "не указано"}

Описание проблемы:
${description}

Ответь СТРОГО в формате JSON без markdown-блоков, только валидный JSON:
{
  "possible_causes": ["причина 1", "причина 2", "причина 3"],
  "steps": ["Шаг 1: ...", "Шаг 2: ...", "Шаг 3: ..."],
  "summary": "Краткое заключение в 1-2 предложения"
}
Количество пунктов в possible_causes и steps — от 2 до 5.`;

      const text = await callGemini(apiKey, SYSTEM_PROMPT, prompt);
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : text;
      let suggestions: { possible_causes?: string[]; steps?: string[]; summary?: string };
      try {
        suggestions = JSON.parse(jsonStr) as typeof suggestions;
      } catch {
        suggestions = {
          possible_causes: [],
          steps: [],
          summary: text.slice(0, 500),
        };
      }
      return new Response(JSON.stringify({ suggestions }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "chat") {
      const { message, history = [], equipment_name, request_description } = body;
      if (!message?.trim()) {
        return new Response(
          JSON.stringify({ error: "message required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const contextParts: string[] = [];
      if (equipment_name) contextParts.push(`Оборудование: ${equipment_name}`);
      if (request_description) contextParts.push(`Описание заявки: ${request_description}`);
      const context = contextParts.length
        ? `Контекст заявки:\n${contextParts.join("\n")}\n\n`
        : "";

      const chatSystem = `${SYSTEM_PROMPT}\n\n${context}Отвечай на вопросы техника по ремонту и обслуживанию этого оборудования.`;

      const historyText =
        history
          .slice(-10)
          .map((m) => `${m.role === "user" ? "Пользователь" : "Ассистент"}: ${m.content}`)
          .join("\n") || "";

      const userContent = historyText
        ? `${historyText}\n\nПользователь: ${message}`
        : `${context}Пользователь: ${message}`;

      const reply = await callGemini(apiKey, chatSystem, userContent);
      return new Response(JSON.stringify({ reply }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({ error: "Unknown action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error(e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : String(e) }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
