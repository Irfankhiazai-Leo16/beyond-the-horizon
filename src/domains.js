// Intent-Aware Interactive Question Generator & Universal Research Synthesizer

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

    if (/(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|bukhar|dard|ilaj|dawa|bimari)/i.test(lower)) {
      return "health";
    }
    if (/(syllabus|textbook|exam|test prep|quiz|mcq|make notes|short notes|study|imtihan|nisab|kitab|taleem)/i.test(lower)) {
      return "education";
    }
    if (/(stress|anxiety|depress|future career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat|mustaqbil)/i.test(lower)) {
      return "psychology";
    }
    if (/(political party|election|manifesto|neutral observer|parliament|siyasat|awam|hakoomat)/i.test(lower)) {
      return "politics";
    }
    return "all";
  }

  /**
   * Generates 2-3 tailored interactive questions so the agent understands the user's exact need
   * before running deep multi-source research.
   */
  function generateClarifyingQuestions(prompt, writtenLang) {
    const area = detectArea(prompt, "all");
    const intent = H.detectIntentClient ? H.detectIntentClient(prompt, area) : area;
    const subject = H.extractSubject ? H.extractSubject(prompt) : prompt.slice(0, 40);
    const isRoman = writtenLang === "roman_ur";

    if (intent === "health") {
      return {
        intent,
        subject,
        intro: isRoman
          ? `Aap ke health sawal (${subject}) par sahi rehnumai ke liye 2 chhoti baatein batayein:`
          : `Before I research the best medical guidance for **${subject}**, please share a quick detail:`,
        questions: [
          {
            id: "duration",
            prompt: isRoman ? "Yeh alamat kab se hain?" : "How long have these symptoms lasted?",
            options: isRoman
              ? ["1-2 din", "3-7 din", "1 hafte se zyada"]
              : ["1-2 days", "3-7 days", "Over a week"]
          },
          {
            id: "severity",
            prompt: isRoman ? "Shiddat kaisi hai aur koi aur alamat?" : "Severity & any key signs?",
            options: isRoman
              ? ["Halki (Mild)", "Darmiyani (Moderate)", "Tez / Saans ya Seene mein dard"]
              : ["Mild", "Moderate", "Severe / Breathing or Chest pain"]
          }
        ],
        customPlaceholder: isRoman
          ? "Mazeed alamat ya umar likhein (optional)..."
          : "Add age, temperature, or other signs (optional)..."
      };
    }

    if (intent === "education") {
      return {
        intent,
        subject,
        intro: isRoman
          ? `**${subject}** ke liye behtareen study material tayar karne ke liye select karein:`
          : `Tell me how you want **${subject}** prepared:`,
        questions: [
          {
            id: "goal",
            prompt: isRoman ? "Aap ko kya chahiye?" : "What do you need?",
            options: isRoman
              ? ["Short Notes", "Test Prep & MCQs", "Textbook Syllabus Plan"]
              : ["Short Notes", "Test Prep & MCQs", "Textbook Syllabus Plan"]
          },
          {
            id: "level",
            prompt: isRoman ? "Kis class ya board ke liye?" : "Which level or board?",
            options: isRoman
              ? ["Matric (9th/10th)", "FSc / Intermediate", "University / O-A Levels"]
              : ["Matric / High School", "FSc / College", "University / Competitive"]
          }
        ],
        customPlaceholder: isRoman
          ? "Book ka naam ya specific chapter likhein (optional)..."
          : "Enter textbook name or specific chapter (optional)..."
      };
    }

    if (intent === "psychology") {
      return {
        intent,
        subject,
        intro: isRoman
          ? `Aap ki maujooda haalat ko behtar samajhne ke liye batayein:`
          : `To tailor psychological guidance to your current situation:`,
        questions: [
          {
            id: "focus",
            prompt: isRoman ? "Asal pareshani kis cheez ki hai?" : "What weighs on your mind most right now?",
            options: isRoman
              ? ["Career aur Mustaqbil", "Zehni Dabao / Stress", "Aham Faisla Karna"]
              : ["Future & Career", "Daily Stress / Overthinking", "Tough Decision"]
          },
          {
            id: "horizon",
            prompt: isRoman ? "Kis tarah ki madad behtar rahegi?" : "What kind of support helps most today?",
            options: isRoman
              ? ["Aaj ka fori sukoon", "Agle 30 din ka plan"]
              : ["Immediate calm today", "30-day action roadmap"]
          }
        ],
        customPlaceholder: isRoman
          ? "Apni situation thori aur wazeh karein (optional)..."
          : "Share any context you feel comfortable adding (optional)..."
      };
    }

    if (intent === "politics") {
      return {
        intent,
        subject,
        intro: isRoman
          ? `Political analysis ke liye apna angle select karein:`
          : `Choose how you want me to analyze this political topic:`,
        questions: [
          {
            id: "role",
            prompt: isRoman ? "Kis andaaz mein jaiza chahiye?" : "Which perspective should I prioritize?",
            options: isRoman
              ? ["Party Strategy + Neutral Comparison", "Sirf Party Strategy", "Sirf Neutral Observer Benchmark"]
              : ["Both (Party + Neutral Observer)", "Party Collaborator Strategy", "Neutral Observer Benchmark"]
          },
          {
            id: "issue",
            prompt: isRoman ? "Aham tareen awami masla?" : "Primary public focus area?",
            options: isRoman
              ? ["Economy & Inflation", "Taleem & Sehat", "Governance & Youth"]
              : ["Economy & Inflation", "Education & Health", "Governance & Youth"]
          }
        ],
        customPlaceholder: isRoman
          ? "Party ka naam ya halqa likhein (optional)..."
          : "Enter political party name or region (optional)..."
      };
    }

    if (intent === "bio_history") {
      return {
        intent,
        subject,
        intro: isRoman
          ? `**${subject}** par mukammal research se pehle batayein ke aap kya dekhna chahte hain:`
          : `Before I research **${subject}**, what angle matters most to you?`,
        questions: [
          {
            id: "angle",
            prompt: isRoman ? "Kis pehlu par focus karein?" : "Primary focus?",
            options: isRoman
              ? ["Tareekh aur Aham Waqiat", "Authors & Historians ki Raye", "Dono (Facts + Perspectives)"]
              : ["Key Dates & Biography", "Historians & Authors Perspectives", "Both (Facts + Perspectives)"]
          },
          {
            id: "depth",
            prompt: isRoman ? "Jawab ki lambai?" : "Response depth?",
            options: isRoman
              ? ["Mukhtasar (3-5 lines)", "Tafseeli (8-10 lines)"]
              : ["Concise (3-5 lines)", "Comprehensive (8-10 lines)"]
          }
        ],
        customPlaceholder: isRoman
          ? "Koi khas saal, kitab ya sawal likhein (optional)..."
          : "Mention a specific period, book, or aspect (optional)..."
      };
    }

    // Concept, Practical How-To, Current News, or General
    return {
      intent,
      subject,
      intro: isRoman
        ? `**${subject}** par sahih research karne ke liye 2 chhoti preferences batayein:`
        : `To research **${subject}** accurately from your point of view, pick what fits best:`,
      questions: [
        {
          id: "angle",
          prompt: isRoman ? "Aap kis angle se samajhna chahte hain?" : "What angle are you looking for?",
          options: isRoman
            ? ["Asaan Wazahat aur Misal", "Tareekh aur Pas-e-Manzar", "Taza Suratehaal / Practical Steps"]
            : ["Clear Explanation & Examples", "History, Terms & Background", "Latest Status / Actionable Steps"]
        },
        {
          id: "context",
          prompt: isRoman ? "Context / Region?" : "Context / Scope?",
          options: isRoman
            ? ["Pakistan Context", "Global / International"]
            : ["Pakistan / Regional", "Global / Universal"]
        }
      ],
      customPlaceholder: isRoman
        ? "Koi khas detail ya maqsad likhein (optional)..."
        : "Add any specific goal, country, or detail (optional)..."
    };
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

  function buildBioHistory(prompt, writtenLang, knowledge, details) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 2).join(" ");
    const historyTail = sentences.slice(2, 5).join(" ");
    const refs = (knowledge?.webResults || []).slice(0, 3);
    const persp = (knowledge?.perspectives || []).slice(0, 2);
    const subject = knowledge?.subject || "this topic";

    const parts = [];
    if (directLead) {
      parts.push(directLead);
    } else if (refs[0]?.snippet) {
      parts.push(refs[0].snippet);
    } else {
      parts.push(
        writtenLang === "roman_ur"
          ? `**${subject}** ke mutalliq dastiyab tareekhi hawale neechay darj hain.`
          : `Here are the core historical findings for **${subject}**.`
      );
    }

    const wantPersp = !details || !/Key Dates Only/i.test(details);
    if (wantPersp && (historyTail || persp.length > 0)) {
      parts.push(writtenLang === "roman_ur" ? "### Tareekh aur Authors ki Raye" : "### Historical Context & Perspectives");
      if (historyTail) parts.push(historyTail);
      for (const p of persp) {
        parts.push(`- **${p.source}:** ${p.snippet} — [view source](${p.url})`);
      }
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) parts.push(refLine);
    return parts.join("\n\n");
  }

  function buildConceptTerm(prompt, writtenLang, knowledge, details) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 2).join(" ");
    const historyTail = sentences.slice(2, 5).join(" ");
    const subject = knowledge?.subject || "this concept";
    const refs = (knowledge?.webResults || []).slice(0, 3);

    const parts = [];
    if (directLead) {
      parts.push(directLead);
    } else if (refs[0]?.snippet) {
      parts.push(refs[0].snippet);
    } else {
      parts.push(
        writtenLang === "roman_ur"
          ? `**${subject}** ek aham istalah/mauzoo hai jis ki wazahat neechay di gayi hai.`
          : `**${subject}** is defined and explored across the references linked below.`
      );
    }

    const ipa = knowledge?.pronunciation;
    if (ipa || subject.split(/\s+/).length <= 3) {
      parts.push(writtenLang === "roman_ur" ? "### Talaffuz aur Aham Alfaz" : "### Pronunciation & Key Terms");
      parts.push(
        ipa
          ? `**${subject}** is pronounced \`${ipa}\`.`
          : `**${subject}** — focus on its standard phonetic syllables and domain terminology.`
      );
    }

    if (historyTail || (details && /History|Background/i.test(details))) {
      parts.push(writtenLang === "roman_ur" ? "### Pas-e-Manzar aur Tareekh" : "### Background & History");
      parts.push(historyTail || `Explore its historical background via [${refs[0]?.source || "Wikipedia"}](${refs[0]?.url || "https://www.google.com/search?q=" + encodeURIComponent(subject + " history")}).`);
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) parts.push(refLine);
    return parts.join("\n\n");
  }

  function buildGeneralOrHowTo(prompt, writtenLang, knowledge, details) {
    const sentences = splitSentences(knowledge?.summary || "");
    const directLead = sentences.slice(0, 3).join(" ");
    const refs = (knowledge?.webResults || []).slice(0, 3);
    const subject = knowledge?.subject || prompt.slice(0, 40).trim();
    const parts = [];

    if (directLead) {
      parts.push(directLead);
    } else if (refs.length > 0 && refs[0].snippet) {
      parts.push(refs[0].snippet);
    } else {
      // Structured analytical response even for personal/practical/niche commands with no encyclopedia entry
      if (writtenLang === "roman_ur") {
        parts.push(
          `**${subject}** par amal karne ka behtareen tareeqa yeh hai ke pehle apna wazeh maqsad aur scope tay karein${details ? ` (${details})` : ""}, phir ek chhota practical step aaj shuru karein aur rozana progress check karein.`
        );
      } else {
        parts.push(
          `For **${subject}**${details ? ` (${details})` : ""}, start by defining one measurable target, break it into 2-3 immediate weekly actions, and validate results with a reliable local or online resource.`
        );
      }
    }

    for (const r of refs.slice(0, 2)) {
      if (r.snippet && !directLead.includes(r.snippet.slice(0, 25))) {
        parts.push(`- ${r.snippet} ([${r.source}](${r.url}))`);
      }
    }

    const refLine = formatInlineRefs(refs, writtenLang, 3);
    if (refLine) {
      parts.push(refLine);
    } else {
      const qEnc = encodeURIComponent(`${subject} ${details || ""}`.trim());
      parts.push(
        writtenLang === "roman_ur"
          ? `Mazeed practical misalein aur guides [Google par dekhein](https://www.google.com/search?q=${qEnc}).`
          : `You can explore more detailed guides and examples directly on [Google Search](https://www.google.com/search?q=${qEnc}).`
      );
    }

    return parts.join("\n\n");
  }

  function buildEducation(prompt, writtenLang, options, knowledge, details) {
    const combined = `${prompt} ${details || ""}`.toLowerCase();
    const textbook = options.textbook || "your textbook";
    const eduMode = /syllabus|plan|schedule|assign|chapter|nisab/.test(combined)
      ? "syllabus"
      : /test|exam|quiz|mcq|imtihan/.test(combined)
        ? "test"
        : "notes";

    const topic = knowledge?.subject || prompt.slice(0, 48).trim();
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const sentences = splitSentences(knowledge?.summary || "").slice(0, 2).join(" ");
    const parts = [];

    if (sentences) parts.push(sentences);

    if (writtenLang === "roman_ur") {
      if (eduMode === "syllabus") {
        parts.push(`**${textbook} — ${topic} (${details || "Syllabus Plan"}):** Rozana 1 unit cover karein: pehle definitions aur concepts, phir exercises + 10 MCQs, aur har chauthe din short revision test dein.`);
      } else if (eduMode === "test") {
        parts.push(`**${topic} Test Prep (${textbook}):**\n1. Core definition aur 2 misalein likhein.\n2. Main law/principle ko 3 lines mein samjhayein.\n3. 5 MCQs bina dekhe solve kar ke waqt check karein.`);
      } else {
        parts.push(`**${topic} Short Notes (${textbook}):** Is topic ko **Definition → Asal Tareeqa → 1 Wazeh Misal** ke 3 points mein yaad rakhein aur foran 5 mukhtasar sawal solve karein.`);
      }
    } else {
      if (eduMode === "syllabus") {
        parts.push(`For **${topic}** (${textbook}${details ? ` · ${details}` : ""}), divide the syllabus into daily units: learn core definitions first, solve exercises with 10 MCQs per unit, and run a timed quiz every fourth day.`);
      } else if (eduMode === "test") {
        parts.push(`Quick self-test for **${topic}** (${textbook}):\n1. Define the core concept in two sentences.\n2. Write two real-world examples or formulas.\n3. Contrast it with its closest related concept.`);
      } else {
        parts.push(`To master **${topic}** (${textbook}), condense each heading into **Definition → Mechanism → Key Example**, then practice five short questions right away.`);
      }
    }

    if (refs.length > 0) parts.push(formatInlineRefs(refs, writtenLang, 2));
    return parts.join("\n\n");
  }

  const SYMPTOM_KB = [
    {
      match: /(chest pain|shortness of breath|difficulty breathing|faint|unconscious|stroke|seene mein dard|saans|severe)/i,
      en: "Severe symptoms, chest pain, or breathing difficulty require **immediate emergency care (ER / 1122)** for an urgent ECG and clinical evaluation.",
      roman: "Tez alamat, seene mein dard, ya saans ki takleef mein **fori emergency (ER / 1122)** jayein taa-ke ECG aur doctor checkup ho sake."
    },
    {
      match: /(dengue|malaria|typhoid|platelet|high fever)/i,
      en: "Suspected **dengue, malaria, or typhoid** requires prompt blood screening (CBC/Platelets, NS1/MP/Typhidot). Stay well hydrated with ORS/fluids, use paracetamol only if advised (avoid aspirin/ibuprofen/NSAIDs in suspected dengue), and watch for warning signs like severe abdominal pain, persistent vomiting, or bleeding.",
      roman: "**Dengue, malaria, ya typhoid** ke shuba mein foran khoon ke tests (CBC/Platelets, Dengue NS1) karwayein. ORS aur pani khoob piyein, bukhar ke liye sirf doctor ke mashware se paracetamol lein (**aspirin ya ibuprofen/brufen se parhez karein**), aur tez pait dard ya ulti par fori hospital jayein."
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

  function buildHealth(prompt, writtenLang, knowledge, details) {
    const combined = `${prompt} ${details || ""}`;
    const primary = SYMPTOM_KB.find((s) => s.match.test(combined));
    const refs = (knowledge?.webResults || []).slice(0, 3);
    const summarySentences = splitSentences(knowledge?.summary || "").slice(0, 2).join(" ");
    const parts = [];

    if (primary) {
      parts.push((writtenLang === "roman_ur" ? primary.roman : primary.en) + (details ? ` *(Context noted: ${details})*` : ""));
    } else {
      parts.push(
        writtenLang === "roman_ur"
          ? `Aap ki batayi hui tafseel (${details || "general"}) ke mutabiq pani zyada piyein, aaram karein, aur khud se tez dawa lene ke bajaye doctor se checkup karwayein.`
          : `Based on your details (${details || "general signs"}), stay hydrated, rest, log changes over the next 24 hours, and consult a physician before starting antibiotics or strong painkillers.`
      );
    }

    if (summarySentences) {
      parts.push(summarySentences);
    } else if (refs.length > 0 && refs[0].snippet) {
      parts.push(`${splitSentences(refs[0].snippet).slice(0, 2).join(" ")} ([${refs[0].source}](${refs[0].url}))`);
    }

    if (refs.length > 0) {
      parts.push(formatInlineRefs(refs, writtenLang, 3));
    }

    parts.push(
      writtenLang === "roman_ur"
        ? "*Yeh sirf ibtidai rehnumai hai; sahih tashkhees ke liye licensed doctor se checkup zaroor karwayein.*"
        : "*Informational guidance only — confirm diagnosis and prescriptions with a licensed physician.*"
    );

    return parts.join("\n\n");
  }

  function buildPsychology(prompt, writtenLang, knowledge, details) {
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const parts = [];

    if (writtenLang === "roman_ur") {
      parts.push(`Mustaqbil ki fikr ya zehni dabao${details ? ` (${details})` : ""} ek fitri ishara hai ke aap apni zindagi behtar banana chahte hain. Poore saal ka bojh aaj uthane ke bajaye sirf **agle 24 ghante** ka ek chhota, practical qadam chunein: 4-6 breathing karein, apni top tension kagaz par likhein, aur kisi bharosemand shakhs ya counselor se baat karein.`);
    } else {
      parts.push(`Uncertainty around **${details || "your future and current situation"}** is a normal signal that you care about direction, not a sign of failure. Focus on the need of the hour: separate what you control today from what you cannot yet control, take three slow 4-second inhale / 6-second exhale breaths, pick one 30-minute task today, and share your plan with a trusted mentor or counselor.`);
    }

    if (refs.length > 0) parts.push(formatInlineRefs(refs, writtenLang, 2));
    return parts.join("\n\n");
  }

  function buildPolitics(prompt, writtenLang, options, knowledge, details) {
    const combined = `${prompt} ${details || ""}`.toLowerCase();
    const mode = /collaborator only|sirf party/i.test(combined)
      ? "collaborator"
      : /observer only|sirf neutral/i.test(combined)
        ? "observer"
        : options.politicsMode || "both";
    const party = (options.partyName || "Your Party").trim();
    const refs = (knowledge?.webResults || []).slice(0, 2);
    const parts = [];

    if (writtenLang === "roman_ur") {
      if (mode === "collaborator" || mode === "both") {
        parts.push(`**${party} Strategy${details ? ` (${details})` : ""}:** Awam ka bharosa jeetne ke liye taleem, sehat, saaf pani, aur rozgar par wazeh 100-day targets aur local feedback system banayein.`);
      }
      if (mode === "observer" || mode === "both") {
        parts.push(`**Neutral Observer Benchmark:** Kisi bhi jamaat ka asal mayar awami delivery par hota hai:

| Ideal Pillar | Awam ki Zaroorat | Neutral Check |
| :--- | :--- | :--- |
| **Taleem & Sehat** | Active schools, clinics aur dawaiyan | Kya local budget awam tak pohanch raha hai? |
| **Maashiyat & Rozgar** | Mehangai par qaboo aur youth skills | Kya aam gharane ki aamdani barh rahi hai? |
| **Qanoon & Merit** | Open audits aur merit par bharti | Kya public funds ka hisab maujood hai? |
| **Local Government** | Mazboot municipal councils | Kya muqami masail wahin hal ho rahe hain? |`);
      }
    } else {
      if (mode === "collaborator" || mode === "both") {
        parts.push(`For **${party}**${details ? ` (focus: ${details})` : ""}, build public trust by pairing constituency priorities—working schools, primary clinics, clean water, and youth jobs—with measurable 100-day milestones.`);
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

    if (refs.length > 0) parts.push(formatInlineRefs(refs, writtenLang, 2));
    return parts.join("\n\n");
  }

  function generateLocalResponse({ prompt, area, writtenLang, length, options, knowledge, details }) {
    const resolvedArea = detectArea(`${prompt} ${details || ""}`, area);
    const intent = knowledge?.intent || "general";
    let markdown = "";

    if (resolvedArea === "education" || intent === "education") {
      markdown = buildEducation(prompt, writtenLang, options, knowledge, details);
    } else if (resolvedArea === "health" || intent === "health") {
      markdown = buildHealth(prompt, writtenLang, knowledge, details);
    } else if (resolvedArea === "psychology" || intent === "psychology") {
      markdown = buildPsychology(prompt, writtenLang, knowledge, details);
    } else if (resolvedArea === "politics" || intent === "politics") {
      markdown = buildPolitics(prompt, writtenLang, options, knowledge, details);
    } else if (intent === "bio_history") {
      markdown = buildBioHistory(prompt, writtenLang, knowledge, details);
    } else if (intent === "concept_term") {
      markdown = buildConceptTerm(prompt, writtenLang, knowledge, details);
    } else {
      markdown = buildGeneralOrHowTo(prompt, writtenLang, knowledge, details);
    }

    return { resolvedArea, markdown };
  }

  H.AREAS = AREAS;
  H.detectArea = detectArea;
  H.generateClarifyingQuestions = generateClarifyingQuestions;
  H.generateLocalResponse = generateLocalResponse;
})((window.Horizon = window.Horizon || {}));
