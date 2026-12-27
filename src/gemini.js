// Optional Live Google Gemini API Connector with Inline Interactive Links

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

    const webLinks = (knowledge?.webResults || [])
      .slice(0, 4)
      .map((r) => `- ${r.title} (${r.url}): ${r.snippet || ""}`)
      .join("\n");

    const writtenRule =
      writtenLang === "roman_ur"
        ? "Write your response in clear Roman Urdu (Latin script). Never use Perso-Arabic script and never label it as 'Roman Urdu'."
        : "Write your response in clear, concise English.";

    const systemInstruction = `You are "Beyond the Horizon".
${writtenRule}
Active Area: ${area}.
Length: ${length === "short" ? "SHORT (3-5 crisp bullet points)" : "Detailed yet structured"}.
INLINE LINK RULE: Do NOT list links separately at the bottom. Instead, weave interactive markdown links [descriptive text](https://...) directly inside your answer sentences so the user knows what clicking each link opens (for example: "If you want to explore its history, click [here for its history](https://www.google.com/search?q=...)").
Domain rules:
- Education: notes, test prep, or textbook syllabus (${options.textbook || "any board"}).
- Health: analyze elaborated symptoms/signs, suggest safe next steps, specialist, and disclaimer.
- Psychology: act as an empathetic psychologist guiding future, current situation, and need of the hour.
- Politics: Party="${options.partyName || "user's party"}". Cover party collaboration and neutral observer benchmark vs ideal public needs.
Reference sources you can weave inline:
${webLinks || "Use Google Search grounding URLs."}
Grammar summary: ${grammarReport.summary}`;

    const body = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: length === "short" ? 500 : 950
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

    return { text };
  }

  H.queryGemini = queryGemini;
})((window.Horizon = window.Horizon || {}));
