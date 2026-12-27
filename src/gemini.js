// Optional Live Google Gemini API Connector — Natural, Intent-Aware Answers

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
    knowledge,
    details
  }) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const webLinks = (knowledge?.webResults || [])
      .slice(0, 3)
      .map((r) => `- ${r.title} (${r.url}): ${r.snippet || ""}`)
      .join("\n");

    const writtenRule =
      writtenLang === "roman_ur"
        ? "Write strictly in natural Roman Urdu (Latin script). Never use Perso-Arabic script and never mention 'Roman Urdu'."
        : "Write in clear, natural English.";

    const systemInstruction = `You are Beyond the Horizon, an intelligent AI assistant.
${writtenRule}
RESPONSE STYLE RULES (VERY IMPORTANT):
1. Do NOT start with boilerplate headings like "Summary:", "Overview:", or "Beyond the Horizon:". Start directly by answering the user's exact question in 2-4 crisp lines (or up to 8-10 concise lines if the topic genuinely requires depth).
2. Understand the user's exact intent and point of view, and ONLY include sections that make sense for THAT question:
   - If the user asks about a concept, place, or specific terminology (e.g., "What is Pakistan?" or "What is phonology?"), you may include **Pronunciation & Key Terms** (how key words are pronounced) and **Background & History**.
   - If the user asks a biographical/historical event question (e.g., "When was Quaid-e-Azam born?"), do NOT include pronunciation/phonology; instead give the exact answer directly, followed by **Historical Context** and **Perspectives of Historians & Authors**.
   - For Education (notes, test prep, textbook syllabus: ${options.textbook || "any"}), Health (symptoms & guidance + brief medical disclaimer), Psychology (future & need of the hour), or Politics (Party="${options.partyName || "user's party"}" collaborator + neutral observer table), answer directly and naturally.
3. REFERENCES RULE: Include only 1-3 genuinely relevant clickable markdown links [source name](https://...) woven naturally into your answer. NEVER append generic "check Google News" links unless the user specifically asked for current news.
Collected web references for this query:
${webLinks || "Use Google Search grounding URLs."}
User clarified details / focus: ${details || "None provided (answer directly)."}
Length preference: ${length === "short" ? "concise" : "detailed"}.`;

    const body = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
      generationConfig: {
        temperature: 0.4,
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
