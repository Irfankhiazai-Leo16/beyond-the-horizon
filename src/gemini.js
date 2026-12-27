// Optional Live Google Gemini API Connector (English or Roman Urdu written replies)

(function (H) {
  async function queryGemini({
    apiKey,
    model = "gemini-2.5-flash",
    prompt,
    area,
    writtenLang,
    length,
    options,
    grammarReport,
    knowledge
  }) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const webSnippets = (knowledge?.webResults || [])
      .slice(0, 4)
      .map((r) => `- ${r.source}: ${r.title} (${r.snippet || ""})`)
      .join("\n");

    const writtenRule =
      writtenLang === "roman_ur"
        ? "Write your ENTIRE response ONLY in clear Roman Urdu (Latin script). Never use Urdu/Arabic script."
        : "Write your ENTIRE response ONLY in clear English.";

    const systemInstruction = `You are "Beyond the Horizon", a concise, modern Neon AI agent.
STRICT WRITTEN SCRIPT RULE: ${writtenRule}
Active Area: ${area}.
Length: ${length === "short" ? "SHORT (3-5 crisp bullet points, under 120 words)" : "Detailed yet structured"}.
Domain rules:
- Education: notes, test prep, or textbook syllabus (${options.textbook || "any board"}).
- Health: analyze elaborated symptoms/signs, suggest safe next steps, specialist, and disclaimer.
- Psychology: act as an empathetic psychologist guiding future, current situation, and need of the hour.
- Politics: Mode=${options.politicsMode || "both"}, Party="${options.partyName || "user's party"}". Cover party collaboration and/or neutral observer benchmark vs ideal public needs.
Collected web context from multiple sites:
${webSnippets || "Use Google Search grounding for current facts."}
Grammar check summary: ${grammarReport.summary}`;

    const body = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: length === "short" ? 450 : 900
      }
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 140)}`);
    }

    const data = await res.json();
    const candidate = data?.candidates?.[0];
    const text =
      candidate?.content?.parts
        ?.map((p) => p.text)
        .filter(Boolean)
        .join("\n") || "";

    const groundingChunks = candidate?.groundingMetadata?.groundingChunks || [];
    const webSources = groundingChunks
      .filter((c) => c.web?.uri)
      .slice(0, 4)
      .map((c) => ({
        title: c.web.title || "Web Source",
        url: c.web.uri,
        source: "Google Grounding"
      }));

    return { text, webSources };
  }

  H.queryGemini = queryGemini;
})((window.Horizon = window.Horizon || {}));
