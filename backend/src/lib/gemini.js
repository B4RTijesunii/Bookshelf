const MODEL = "gemini-3.1-flash-lite"; // cheap, fast — plenty for structured synthesis of a user's own data
const BASE_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

/**
 * Calls Gemini and expects back JSON matching the given schema.
 * responseSchema forces the model to return well-formed, parseable JSON —
 * no markdown fences or preamble to strip.
 */
export async function generateJson(prompt, schema) {
  const data = await callGemini({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  });

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned no content");
  return JSON.parse(text);
}

/** Calls Gemini and returns plain text (for the reading-personality insight). */
export async function generateText(prompt) {
  const data = await callGemini({
    contents: [{ parts: [{ text: prompt }] }],
  });

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned no content");
  return text.trim();
}

async function callGemini(body) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetch(BASE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini API returned ${res.status}: ${errText}`);
    }

    return await res.json();
  } finally {
    clearTimeout(timeout);
  }
}
