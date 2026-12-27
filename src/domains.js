// Intent-Aware Answer Synthesizer
// Direct, concise answers with adaptive sections (only when relevant) and 1-3 inline references.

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

    if (/(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|bukhar|dard|ilaj|dawa)/i.test(lower)) {
      return "health";
    }
    if (/(syllabus|textbook|exam|test prep|quiz|mcq|make notes|short notes|imtihan|nisab|kitab)/i.test(lower)) {
      return "education";
    }
    if (/(stress|anxiety|depress|future career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat)/i.test(lower)) {
      return "psychology";
    }
    if (/(political party|election|manifesto|neutral observer|parliament|siyasat|awam|hakoomat)/i.test(lower)) {
      return "politics";
    }
    return "all";
  }

  function splitSentences(text) {
    return String(text || "")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 10);
  }

  function formatInlineRefs(items, writtenLang, limit = 3) {
    const valid = (items || []).filter((r) => r && r.url && r.title).slice(0, limit);
    if (valid.length === 0) return "";

    const linked = valid.map((r) => `[${r.source || r.title}](${r.url})`);
    if (writtenLang === "roman_ur") {
      return `Mazeed parhne ke liye ${linked.join(", ")} dekhein.`;
    }
    return `For further reading, check ${linked.join(", ")}.`;
  }

  function buildBioHistory(prompt, writtenLang, knowledge) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 2).join(" ");
    const historyTail = sentences.slice(2, 4).join(" ");
    const refs = (knowledge?.webResults || []).slice(0, 3);
    const persp = (knowledge?.perspectives || []).slice(0, 2);
    const subject = knowledge?.subject || "this topic";

    const parts = [];

    if (directLead) {
      parts.push(directLead);
    } else if (writtenLang === "roman_ur") {
      parts.push(`${subject} ke mutalliq dastiyab maloomat aur tareekhi hawale neechay diye gaye hain.`);
    } else {
      parts.push(`Here are the key historical facts available for **${subject}**.`);
    }

    if (historyTail || persp.length > 0) {
      parts.push(writtenLang === "roman_ur" ? "### Tareekh aur Muqarrareen ki Raye" : "### Historical Context & Perspectives");
      if (historyTail) {
        parts.push(historyTail);
      }
      for (const p of persp) {
        parts.push(`- **${p.source}:** ${p.snippet} — [read source](${p.url})`);
      }
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) parts.push(refLine);

    return parts.join("\n\n");
  }

  function buildConceptTerm(prompt, writtenLang, knowledge) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 2).join(" ");
    const historyTail = sentences.slice(2, 4).join(" ");
    const subject = knowledge?.subject || "this concept";
    const refs = (knowledge?.webResults || []).slice(0, 3);

    const parts = [];
    if (directLead) {
      parts.push(directLead);
    } else {
      parts.push(
        writtenLang === "roman_ur"
          ? `**${subject}** ek aham istalah/mauzoo hai jis ki wazahat aur tareekh neechay darj hai.`
          : `**${subject}** refers to the core concept described across the referenced sources below.`
      );
    }

    // Pronunciation & Key Terms ONLY when relevant (concepts/places/terms)
    const ipa = knowledge?.pronunciation;
    if (ipa || subject.split(/\s+/).length <= 3) {
      parts.push(writtenLang === "roman_ur" ? "### Talaffuz aur Aham Alfaz" : "### Pronunciation & Key Terms");
      const pronLine = ipa
        ? `**${subject}** is pronounced \`${ipa}\`.`
        : `**${subject}** — focus on its standard phonetic syllables and domain-specific terminology.`;
      parts.push(pronLine);
    }

    if (historyTail) {
      parts.push(writtenLang === "roman_ur" ? "### Pas-e-Manzar aur Tareekh" : "### Background & History");
      parts.push(historyTail);
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) parts.push(refLine);

    return parts.join("\n\n");
  }

  function buildCurrentOrGeneral(prompt, writtenLang, knowledge) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 3).join(" ");
    const refs = (knowledge?.webResults || []).slice(0, 3);

    const parts = [];
    if (directLead) {
      parts.push(directLead);
    } else if (refs.length > 0 && refs[0].snippet) {
      parts.push(refs[0].snippet);
    } else {
      const qEnc = encodeURIComponent(prompt.trim());
      return writtenLang === "roman_ur"
        ? `Is sawal par mazeed sahih maloomat ke liye [Google par tafseel dekhein](https://www.google.com/search?q=${qEnc}).`
        : `To check live details for your question, you can [explore results on Google](https://www.google.com/search?q=${qEnc}).`;
    }

    // Include up to 2 crisp supporting web points if distinct from lead
    for (const r of refs.slice(0, 2)) {
      if (r.snippet && !directLead.includes(r.snippet.slice(0, 25))) {
        parts.push(`- ${r.snippet} ([${r.source}](${r.url}))`);
      }
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) parts.push(refLine);

    return parts.join("\n\n");
  }

  function buildEducation(prompt, writtenLang, options, knowledge, length) {
    const lower = prompt.toLowerCase();
    const textbook = options.textbook || "your textbook";
    const eduMode = /syllabus|plan|schedule|assign|chapter|nisab/.test(lower)
      ? "syllabus"
      : /test|exam|quiz|mcq|imtihan/.test(lower)
        ? "test"
        : "notes";

    const topic = knowledge?.subject || prompt.slice(0, 48).trim();
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const sentences = splitSentences(knowledge?.summary || "").slice(0, 2).join(" ");

    const parts = [];
    if (sentences) parts.push(sentences);

    if (writtenLang === "roman_ur") {
      if (eduMode === "syllabus") {
        parts.push(`**${textbook} (${topic}):** Rozana 1 chapter cover karein — pehle definitions aur concepts, phir chapter exercises aur 10 MCQs, aur har chauthe din short revision test dein.`);
      } else if (eduMode === "test") {
        parts.push(`**${topic} Test Prep (${textbook}):**\n1. Core definition aur 2 misalein likhein.\n2. Asal law/principle ko 3 lines mein samjhayein.\n3. 5 MCQs bina dekhe solve kar ke waqt check karein.`);
      } else {
        parts.push(`**${topic} Short Notes (${textbook}):** Is topic ko **Definition → Asal Tareeqa → 1 Wazeh Misal** ke 3 points mein yaad rakhein aur foran 5 mukhtasar sawal solve karein.`);
      }
    } else {
      if (eduMode === "syllabus") {
        parts.push(`For **${topic}** (${textbook}), split the syllabus into daily units: learn core definitions first, solve chapter exercises with 10 MCQs per unit, and take a timed mock quiz every fourth day.`);
      } else if (eduMode === "test") {
        parts.push(`Quick self-test for **${topic}** (${textbook}):\n1. Define the core concept in two sentences.\n2. Give two real-world examples or formulas.\n3. Contrast it with its closest related concept.`);
      } else {
        parts.push(`To master **${topic}** (${textbook}), condense each heading into **Definition → Mechanism → Key Example**, then test yourself on five short questions immediately.`);
      }
    }

    if (length === "detailed" && refs.length > 0) {
      parts.push(formatInlineRefs(refs, writtenLang, 2));
    } else if (refs.length > 0) {
      parts.push(formatInlineRefs(refs, writtenLang, 2));
    }

    return parts.join("\n\n");
  }

  const SYMPTOM_KB = [
    {
      match: /(chest pain|shortness of breath|difficulty breathing|faint|unconscious|stroke|seene mein dard|saans)/i,
      en: "Chest pain, breathing difficulty, or fainting requires **immediate emergency care (ER / 1122)** for an urgent ECG and clinical evaluation.",
      roman: "Seene mein dard, saans ki takleef ya behoshi mein **fori emergency (ER / 1122)** jayein taa-ke ECG aur doctor checkup ho sake."
    },
    {
      match: /(fever|chills|body ache|flu|cough|sore throat|cold|bukhar|khansi|zukam|gala)/i,
      en: "Fever with cough or body ache commonly points to a viral or respiratory infection. Rest, drink water/ORS, track your temperature every 6 hours, avoid unprescribed antibiotics, and see a **General Physician** (consider CBC or dengue/malaria/typhoid tests if fever lasts over 3 days).",
      roman: "Bukhar, khansi aur badan dard aam taur par viral ya saans ke infection ki alamat hoti hai. Aaram karein, pani/ORS piyein, har 6 ghante baad bukhar check karein, bina doctor ke antibiotic na lein, aur 3 din se zyada bukhar rahe to **General Physician** ko dikhayein."
    },
    {
      match: /(headache|migraine|dizzy|vertigo|sar dard|chakkar)/i,
      en: "Check hydration, sleep, screen strain, and blood pressure. Rest in a quiet room, and consult a **physician or neurologist** promptly if paired with blurred vision or sudden severe pain.",
      roman: "Pani ki kami, neend aur blood pressure check karein; agar nazar dhundli ho ya dard achanak tez ho to fori doctor se mashwara karein."
    },
    {
      match: /(stomach|abdomen|nausea|vomit|diarrhea|acidity|gas|pait|ulti|dast|maida)/i,
      en: "Focus on ORS hydration and bland foods (rice, banana, yogurt), avoid spicy meals, and consult a **physician or gastroenterologist** if pain is severe or persistent.",
      roman: "ORS aur halka khana (chawal, kela, dahi) istemal karein, mirch-masalay se parhez karein, aur tez ya musalsal dard par doctor se milen."
    },
    {
      match: /(sugar|diabetes|bp|blood pressure|hypertension)/i,
      en: "Track 3 days of fasting/post-meal readings, reduce excess salt or refined sugar, walk daily, and let your **physician or endocrinologist** adjust medication safely.",
      roman: "3 din ke sugar/BP readings note karein, namak aur meetha kam karein, aur doctor ke mashware se dawa adjust karwayein."
    }
  ];

  function buildHealth(prompt, writtenLang, knowledge) {
    const primary = SYMPTOM_KB.find((s) => s.match.test(prompt));
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const parts = [];

    if (primary) {
      parts.push(writtenLang === "roman_ur" ? primary.roman : primary.en);
    } else {
      parts.push(
        writtenLang === "roman_ur"
          ? "Behtar mashware ke liye batayein ke alamat kitne din se hain aur shiddat kitni hai; tab tak pani zyada piyein, aaram karein, aur khud se tez dawa na lein."
          : "Share how many days the symptoms have lasted and their severity; meanwhile stay hydrated, rest, and avoid self-medicating."
      );
    }

    if (refs.length > 0 && refs[0].snippet) {
      parts.push(`${splitSentences(refs[0].snippet).slice(0, 2).join(" ")} ([${refs[0].source}](${refs[0].url}))`);
    }

    const extraRefs = refs.slice(1, 3);
    if (extraRefs.length > 0) {
      parts.push(formatInlineRefs(extraRefs, writtenLang, 2));
    }

    parts.push(
      writtenLang === "roman_ur"
        ? "*Yeh sirf ibtidai rehnumai hai; sahih tashkhees ke liye licensed doctor se checkup zaroor karwayein.*"
        : "*Informational guidance only — confirm diagnosis and prescriptions with a licensed physician.*"
    );

    return parts.join("\n\n");
  }

  function buildPsychology(prompt, writtenLang, knowledge) {
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const parts = [];

    if (writtenLang === "roman_ur") {
      parts.push("Mustaqbil ki fikr ya zehni dabao ek fitri ishara hai ke aap apni zindagi behtar banana chahte hain. Poore saal ka bojh aaj uthane ke bajaye sirf **agle 24 ghante** ka ek chhota, practical qadam chunein: 4-6 breathing karein, apni top tension kagaz par likhein, aur kisi bharosemand shakhs ya counselor se baat karein.");
    } else {
      parts.push("Uncertainty about the future is a normal signal that you care about direction, not a sign of failure. The need of the hour is separating what you control today from what you cannot yet control: take three slow 4-second inhale / 6-second exhale breaths, pick one 30-minute task that moves you forward today, and talk through your plan with a trusted mentor or counselor.");
    }

    if (refs.length > 0) {
      parts.push(formatInlineRefs(refs, writtenLang, 2));
    }

    return parts.join("\n\n");
  }

  function buildPolitics(prompt, writtenLang, options, knowledge) {
    const mode = options.politicsMode || "both";
    const party = (options.partyName || "Your Party").trim();
    const refs = (knowledge?.webResults || []).slice(0, 3);
    const parts = [];

    if (writtenLang === "roman_ur") {
      if (mode === "collaborator" || mode === "both") {
        parts.push(`**${party} Strategy:** Awam ka bharosa jeetne ke liye taleem, sehat, saaf pani, aur rozgar par wazeh 100-day targets aur local feedback system banayein.`);
      }
      if (mode === "observer" || mode === "both") {
        parts.push(`**Neutral Observer Benchmark:** Kisi bhi jamaat ka asal mayar naaron ke bajaye awami delivery par hota hai:

| Ideal Pillar | Awam ki Zaroorat | Neutral Check |
| :--- | :--- | :--- |
| **Taleem & Sehat** | Active schools, clinics aur dawaiyan | Kya local budget awam tak pohanch raha hai? |
| **Maashiyat & Rozgar** | Mehangai par qaboo aur youth skills | Kya aam gharane ki aamdani barh rahi hai? |
| **Qanoon & Merit** | Open audits aur merit par bharti | Kya public funds ka hisab maujood hai? |
| **Local Government** | Mazboot municipal councils | Kya muqami masail wahin hal ho rahe hain? |`);
      }
    } else {
      if (mode === "collaborator" || mode === "both") {
        parts.push(`For **${party}**, build public trust by pairing constituency priorities—working schools, primary clinics, clean water, and youth jobs—with measurable 100-day milestones.`);
      }
      if (mode === "observer" || mode === "both") {
        parts.push(`From a **neutral observer** standpoint, any party should be judged by public delivery against ideal standards:

| Ideal Pillar | Public Need | Neutral Check |
| :--- | :--- | :--- |
| **Education & Health** | Working schools, clinics & medicines | Are local facilities actually funded? |
| **Economy & Jobs** | Inflation relief & youth skills | Are real household incomes rising? |
| **Rule of Law & Merit** | Open audits & transparent hiring | Are public contracts accountable? |
| **Local Governance** | Empowered municipal councils | Can citizens solve civic issues locally? |`);
      }
    }

    if (refs.length > 0) {
      parts.push(formatInlineRefs(refs, writtenLang, 2));
    }

    return parts.join("\n\n");
  }

  function generateLocalResponse({ prompt, area, writtenLang, length, options, knowledge }) {
    const resolvedArea = detectArea(prompt, area);
    const intent = knowledge?.intent || "general";
    let markdown = "";

    if (resolvedArea === "education" || intent === "education") {
      markdown = buildEducation(prompt, writtenLang, options, knowledge, length);
    } else if (resolvedArea === "health" || intent === "health") {
      markdown = buildHealth(prompt, writtenLang, knowledge);
    } else if (resolvedArea === "psychology" || intent === "psychology") {
      markdown = buildPsychology(prompt, writtenLang, knowledge);
    } else if (resolvedArea === "politics" || intent === "politics") {
      markdown = buildPolitics(prompt, writtenLang, options, knowledge);
    } else if (intent === "bio_history") {
      markdown = buildBioHistory(prompt, writtenLang, knowledge);
    } else if (intent === "concept_term") {
      markdown = buildConceptTerm(prompt, writtenLang, knowledge);
    } else {
      markdown = buildCurrentOrGeneral(prompt, writtenLang, knowledge);
    }

    return { resolvedArea, markdown };
  }

  H.AREAS = AREAS;
  H.detectArea = detectArea;
  H.generateLocalResponse = generateLocalResponse;
})((window.Horizon = window.Horizon || {}));
