// Domain Routing & Answer Synthesizer
// Weaves interactive Google & multi-website links directly inside the response prose.

(function (H) {
  const AREAS = {
    all: { id: "all", title: "General" },
    education: { id: "education", title: "Education" },
    health: { id: "health", title: "Health" },
    psychology: { id: "psychology", title: "Psychology" },
    politics: { id: "politics", title: "Politics" }
  };

  function detectArea(text, selectedArea = "all") {
    if (selectedArea && selectedArea !== "all") return selectedArea;
    const lower = (text || "").toLowerCase();

    if (
      /(note|notes|test|exam|quiz|mcq|syllabus|textbook|book|chapter|study|board|matric|fsc|class|grade|taleem|imtihan|sabaq|kitab|nisab)/i.test(
        lower
      )
    ) {
      return "education";
    }

    if (
      /(symptom|symptoms|sign|fever|cough|pain|headache|chest|stomach|rash|dizzy|fatigue|bp|blood pressure|sugar|diabetes|doctor|medicine|treatment|health|disease|illness|sehat|bukhar|dard|khansi|ilaj|dawa|marz)/i.test(
        lower
      )
    ) {
      return "health";
    }

    if (
      /(stress|anxiety|depress|future|career|confused|hopeless|psycholog|mental|counsel|motivation|focus|worry|need of the hour|pareshan|mustaqbil|zehni|nafsiyat|hausla|fikr)/i.test(
        lower
      )
    ) {
      return "psychology";
    }

    if (
      /(politic|party|election|vote|manifesto|government|leader|parliament|constituency|democracy|neutral|siyasat|siyasi|awam|hakoomat|manshoor)/i.test(
        lower
      )
    ) {
      return "politics";
    }

    return "all";
  }

  function extractTopicPhrase(prompt) {
    const stop = new Set([
      "please", "tell", "me", "give", "make", "suggest", "discuss", "about", "what", "how",
      "why", "when", "where", "which", "who", "collaborate", "with", "my", "your", "our",
      "their", "for", "and", "the", "a", "an", "to", "of", "in", "on", "is", "are", "have",
      "has", "need", "want", "act", "as", "compare", "ideal", "scenario", "kya", "hai",
      "hain", "mujhe", "batao", "batayein", "kaise", "ke", "ki", "ka", "aur", "se", "ko"
    ]);
    const words = (prompt || "")
      .replace(/[^A-Za-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w.toLowerCase()))
      .slice(0, 4);
    return words.join(" ") || "this topic";
  }

  function buildInlineExploration(prompt, area, writtenLang, knowledge) {
    const topic = extractTopicPhrase(prompt);
    const encTopic = encodeURIComponent(topic);
    const encFull = encodeURIComponent((prompt || topic).trim());
    const results = knowledge?.webResults || [];
    const primarySite = results[0];
    const secondarySite = results[1];

    const googleSearchUrl = `https://www.google.com/search?q=${encFull}`;
    const historyUrl = `https://www.google.com/search?q=${encodeURIComponent(topic + " history and origin")}`;
    const newsUrl = `https://news.google.com/search?q=${encTopic}`;
    const scholarUrl = `https://scholar.google.com/scholar?q=${encTopic}`;

    const lines = [];

    if (knowledge?.summary) {
      const overview = primarySite?.url
        ? `${knowledge.summary} ([read more on ${primarySite.source || "Wikipedia"}](${primarySite.url}))`
        : knowledge.summary;
      lines.push(`- **Overview:** ${overview}`);
    }

    if (secondarySite?.snippet && secondarySite?.url) {
      lines.push(
        `- **From ${secondarySite.source || "Web"}:** ${secondarySite.snippet} — [open ${secondarySite.title}](${secondarySite.url}).`
      );
    }

    if (writtenLang === "roman_ur") {
      let explore = `- **Mazeed Maloomat aur Links:** Agar aap **${topic}** ki tafseel dekhna chahte hain to [Google par mukammal maloomat dekhein](${googleSearchUrl})`;
      if (primarySite?.url) {
        explore += ` ya [${primarySite.title}](${primarySite.url}) par click karein`;
      }
      explore += `. Agar aap is ki tareekh aur pas-e-manzar jan'na chahte hain to [is ki history yahan parhein](${historyUrl})`;
      if (area === "politics" || area === "all") {
        explore += `, aur taza khabron ke liye [Google News dekhein](${newsUrl}).`;
      } else {
        explore += `, aur research papers ke liye [Google Scholar check karein](${scholarUrl}).`;
      }
      lines.push(explore);
    } else {
      let explore = `- **Explore Further:** If you want full details on **${topic}**, click to [search Google for ${topic}](${googleSearchUrl})`;
      if (primarySite?.url) {
        explore += ` or read [${primarySite.title}](${primarySite.url})`;
      }
      explore += `. If you want to learn its background and history, click here to [explore the history of ${topic}](${historyUrl})`;
      if (area === "politics" || area === "all") {
        explore += `, or follow [latest updates on Google News](${newsUrl}).`;
      } else {
        explore += `, or inspect [research on Google Scholar](${scholarUrl}).`;
      }
      lines.push(explore);
    }

    return lines.join("\n");
  }

  function buildEducation(prompt, writtenLang, options, knowledge, length) {
    const lower = prompt.toLowerCase();
    const textbook = options.textbook || "Specified Textbook / Board";
    const eduMode =
      options.eduMode && options.eduMode !== "auto"
        ? options.eduMode
        : /syllabus|plan|schedule|assign|chapter|nisab/.test(lower)
          ? "syllabus"
          : /test|exam|quiz|mcq|imtihan/.test(lower)
            ? "test"
            : "notes";

    const topicMatch = prompt.match(/(?:on|for|about|of|par|keliye)\s+([A-Za-z0-9\s\-]{3,42})/i);
    const topic = topicMatch ? topicMatch[1].trim() : extractTopicPhrase(prompt);
    const inlineLinks = buildInlineExploration(prompt, "education", writtenLang, knowledge);

    if (writtenLang === "roman_ur") {
      const core =
        eduMode === "syllabus"
          ? `- **Kitab / Board:** ${textbook} | **Topic:** ${topic}
- **Syllabus Plan:** Rozana 1 chapter cover karein (pehle definitions aur concepts, phir exercises aur 10 MCQs).
- **Revision:** Har 4th day pichle topics ka short mock test lein.`
          : eduMode === "test"
            ? `- **Test Prep (${textbook}):** ${topic}
- **3 Practice Questions:** (1) Core definition aur 2 examples likhein. (2) Main law/principle explain karein. (3) 5 MCQs solve kar ke time check karein.`
            : `- **Short Notes (${textbook}):** ${topic}
- **Asaan Formula:** Har topic ko **Definition -> Main Steps -> Example** mein 3 short bullets mein likhein.`;

      return `**Education Guidance:**\n${core}\n${inlineLinks}`;
    }

    const core =
      eduMode === "syllabus"
        ? `- **Textbook / Scope:** ${textbook} | **Focus:** ${topic}
- **3-Phase Syllabus Plan:** (1) Read chapter concepts & key definitions, (2) Solve exercises + 10 MCQs per unit, (3) Take 1 timed revision quiz.
${length === "detailed" ? "- **Weekly Check:** Reserve Day 6 for weak topics and past-paper questions." : ""}`
        : eduMode === "test"
          ? `- **Test Prep (${textbook}):** ${topic}
- **3 Quick Self-Test Prompts:** (1) Define the core idea in 2 lines, (2) Write 2 real-world examples/formulas, (3) Compare it with its closest related concept.`
          : `- **Concise Notes (${textbook}):** ${topic}
- **Structure:** Break into **Definition -> Mechanism -> 1 Key Example**, then practice 5 short questions right away.`;

    return `**Education Guidance:**\n${core}\n${inlineLinks}`;
  }

  const SYMPTOM_KB = [
    {
      match: /(chest pain|shortness of breath|difficulty breathing|faint|unconscious|stroke|seene mein dard|saans)/i,
      label: "Urgent Cardiopulmonary / Emergency Signs",
      en: "Seek **immediate emergency medical care (ER / 1122)** — chest pain, breathing trouble, or fainting needs urgent ECG and clinical review.",
      roman: "**Fori emergency (ER / 1122) jayein** — seene mein dard ya saans ki takleef mein fori ECG aur doctor checkup zaroori hai.",
      specialist: "Emergency / Cardiologist",
      tests: "ECG, Chest X-ray, Pulse Oximetry"
    },
    {
      match: /(fever|chills|body ache|flu|cough|sore throat|cold|bukhar|khansi|zukam|gala)/i,
      label: "Febrile / Respiratory Signs",
      en: "Rest, hydrate with water/ORS, track temperature every 6 hours, and avoid unprescribed antibiotics.",
      roman: "Aaram karein, pani/ORS zyada piyein, har 6 ghante baad bukhar check karein, aur bina doctor ke antibiotic na lein.",
      specialist: "General Physician (GP)",
      tests: "CBC, Malaria/Dengue/Typhoid test if fever > 3 days"
    },
    {
      match: /(headache|migraine|dizzy|vertigo|sar dard|chakkar)/i,
      label: "Headache / Neurological Signs",
      en: "Check hydration, sleep, screen strain, and blood pressure. Seek prompt care if paired with blurred vision or severe sudden onset.",
      roman: "Pani ki kami, neend aur blood pressure check karein; agar nazar dhundli ho ya dard tez ho to fori doctor ko dikhayein.",
      specialist: "General Physician / Neurologist",
      tests: "Blood Pressure & Vision check"
    },
    {
      match: /(stomach|abdomen|nausea|vomit|diarrhea|acidity|gas|pait|ulti|dast|maida)/i,
      label: "Gastrointestinal Signs",
      en: "Use ORS hydration and light foods (rice, banana, yogurt); avoid spicy meals and see a doctor if pain is severe or persistent.",
      roman: "ORS aur halka khana (chawal, kela, dahi) lein; mirch-masalay se parhez karein aur tez dard par doctor se milen.",
      specialist: "General Physician / Gastroenterologist",
      tests: "Stool R/E, H. pylori / Ultrasound if persistent"
    },
    {
      match: /(sugar|diabetes|bp|blood pressure|hypertension)/i,
      label: "Metabolic / Blood Pressure Signs",
      en: "Log 3 days of fasting/post-meal readings, cut excess salt/sugar, walk daily, and review medicine doses with your doctor.",
      roman: "3 din ke sugar/BP readings note karein, namak/meetha kam karein, aur doctor ke mashware se dawa adjust karwayein.",
      specialist: "Physician / Endocrinologist",
      tests: "HbA1c, Fasting Glucose, Lipid Profile"
    }
  ];

  function buildHealth(prompt, writtenLang, knowledge, length) {
    const primary = SYMPTOM_KB.find((s) => s.match.test(prompt));
    const inlineLinks = buildInlineExploration(prompt, "health", writtenLang, knowledge);

    if (writtenLang === "roman_ur") {
      const body = primary
        ? `- **Pehchani Gayi Alamat:** ${primary.label}
- **Munasib Mashwara:** ${primary.roman}
- **Specialist aur Tests:** **${primary.specialist}** (${primary.tests}).`
        : `- **Alamat Clear Karein:** Kitne din se masla hai, bukhar ya dard ki shiddat kitni hai batayein.
- **Hifazati Qadam:** Pani zyada piyein, aaram karein, aur khud se tez dawaiyan na lein.`;
      return `**Health Guidance:**\n${body}\n${inlineLinks}\n- *Note: Yeh ibtidai maloomat hai; sahi ilaj ke liye licensed doctor se checkup zaroor karwayein.*`;
    }

    const body = primary
      ? `- **Identified Pattern:** ${primary.label}
- **Recommended Action:** ${primary.en}
- **Specialist & Checks:** **${primary.specialist}** (${primary.tests}).
${length === "detailed" ? "- **Red Flags:** High persistent fever (>102°F), confusion, or chest tightness requires urgent ER evaluation." : ""}`
      : `- **Clarify Your Signs:** Share duration (days), severity, and key signs (fever, pain site, rash, breathing).
- **Safe First Steps:** Hydrate, rest, log temperature/BP, and avoid self-medicating with antibiotics.`;

    return `**Health Guidance:**\n${body}\n${inlineLinks}\n- *Disclaimer: Informational guidance only — confirm diagnosis and prescriptions with a licensed doctor.*`;
  }

  function buildPsychology(prompt, writtenLang, knowledge, length) {
    const inlineLinks = buildInlineExploration(prompt, "psychology", writtenLang, knowledge);

    if (writtenLang === "roman_ur") {
      return `**Psychology & Need of the Hour:**
- **Maujooda Haalat:** Mustaqbil ki fikr ya zehni dabao ek natural signal hai — is ka matlab hai ke aap apni zindagi ko behtar banana chahte hain.
- **Waqt ki Zaroorat (Need of the Hour):** Poore saal ka bojh aaj na uthayein; sirf **agle 24 ghante** ka ek chhota, practical goal set karein.
- **3 Asaan Qadam:** (1) 4-6 breathing karein, (2) apni top 1 tension kagaz par likh kar us ka pehla hal chunein, (3) kisi bharosemand dost ya counselor se baat karein.
${inlineLinks}`;
    }

    return `**Psychology — Future & Need of the Hour:**
- **Current Situation Perspective:** Uncertainty about the future is a normal signal that you care about direction, not a failure.
- **The Need of the Hour:** Separate *what you control today* (skills, routine, habits, outreach) from *what you cannot control yet*.
- **3 Immediate Steps:** (1) 3 slow 4-sec inhale / 6-sec exhale breaths, (2) Pick one 30-minute anchor task for today, (3) Talk through your plan with a mentor or licensed counselor.
${length === "detailed" ? '- **Cognitive Reframe:** Replace "What if everything fails?" with "What is my smallest reliable next step?"' : ""}
${inlineLinks}`;
  }

  function buildPolitics(prompt, writtenLang, options, knowledge) {
    const mode = options.politicsMode || "both";
    const party = (options.partyName || "Your Party").trim();
    const inlineLinks = buildInlineExploration(prompt, "politics", writtenLang, knowledge);

    if (writtenLang === "roman_ur") {
      let out = `**Politics — Collaborator & Neutral Observer:**\n`;
      if (mode === "collaborator" || mode === "both") {
        out += `- **Party Strategy (${party}):** Awam ka bharosa jeetne ke liye taleem, sehat, saaf pani, aur rozgar par wazeh 100-day targets aur local feedback system banayein.\n`;
      }
      if (mode === "observer" || mode === "both") {
        out += `- **Neutral Observer (Ideal Standard):** Kisi bhi party ka asal mayar awami khidmat se parakha jata hai:

| Ideal Pillar | Awam ki Zaroorat | Neutral Check |
| :--- | :--- | :--- |
| **Taleem & Sehat** | Active schools, clinics aur dawaiyan | Kya local budget awam tak pohanch raha hai? |
| **Maashiyat & Rozgar** | Mehangai par qaboo aur youth skills | Kya aam gharane ki aamdani barh rahi hai? |
| **Qanoon & Merit** | Open audits aur merit par bharti | Kya public funds ka hisab maujood hai? |
| **Local Government** | Mazboot municipal aur zila councils | Kya muqami masail wahin hal ho rahe hain? |`;
      }
      return `${out.trim()}\n${inlineLinks}`;
    }

    let out = `**Politics — Dual Civic Perspective:**\n`;
    if (mode === "collaborator" || mode === "both") {
      out += `- **Party Collaborator (${party}):** Focus manifesto and field work on measurable constituency delivery — functional schools, primary clinics, clean water, youth skills, and transparent town halls.\n`;
    }
    if (mode === "observer" || mode === "both") {
      out += `- **Neutral Observer vs. Ideal Political Scenario:**

| Ideal Pillar | Public Need | Neutral Check |
| :--- | :--- | :--- |
| **Education & Health** | Working schools, clinics & medicines | Are local facilities actually funded? |
| **Economy & Jobs** | Inflation relief & youth skills | Are real household incomes rising? |
| **Rule of Law & Merit** | Open audits & transparent hiring | Are public contracts accountable? |
| **Local Governance** | Empowered municipal councils | Can citizens solve civic issues locally? |`;
    }

    return `${out.trim()}\n${inlineLinks}`;
  }

  function buildOmni(prompt, writtenLang, knowledge) {
    const inlineLinks = buildInlineExploration(prompt, "all", writtenLang, knowledge);
    if (writtenLang === "roman_ur") {
      return `**Beyond the Horizon:**\n- **Aap ka Sawal:** ${prompt.slice(0, 120)}\n${inlineLinks}`;
    }
    return `**Beyond the Horizon:**\n- **Summary:** Here is a concise look at **${extractTopicPhrase(prompt)}**:\n${inlineLinks}`;
  }

  function generateLocalResponse({ prompt, area, writtenLang, length, options, knowledge }) {
    const resolvedArea = detectArea(prompt, area);
    let markdown = "";

    if (resolvedArea === "education") {
      markdown = buildEducation(prompt, writtenLang, options, knowledge, length);
    } else if (resolvedArea === "health") {
      markdown = buildHealth(prompt, writtenLang, knowledge, length);
    } else if (resolvedArea === "psychology") {
      markdown = buildPsychology(prompt, writtenLang, knowledge, length);
    } else if (resolvedArea === "politics") {
      markdown = buildPolitics(prompt, writtenLang, options, knowledge);
    } else {
      markdown = buildOmni(prompt, writtenLang, knowledge);
    }

    return { resolvedArea, markdown };
  }

  H.AREAS = AREAS;
  H.detectArea = detectArea;
  H.generateLocalResponse = generateLocalResponse;
})((window.Horizon = window.Horizon || {}));
