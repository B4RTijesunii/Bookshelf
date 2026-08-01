const MODEL = "openai/gpt-oss-120b";
const BASE_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function generateJson(prompt) {
  const data = await callGroq({
    messages: [{ role: "user", content: prompt }],
    response_format: { type: "json_object" },
  });

  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Groq returned no content");
  return JSON.parse(text);
}

/** Calls Groq and returns plain text (for the reading-personality insight). */
export async function generateText(prompt) {
  const data = await callGroq({
    messages: [{ role: "user", content: prompt }],
  });

  const text = data.choices?.[0]?.message?.content;
  if (!text) throw new Error("Groq returned no content");
  return text.trim();
}

async function callGroq(body) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is not set");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({ model: MODEL, ...body }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Groq API returned ${res.status}: ${errText}`);
    }

    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}
