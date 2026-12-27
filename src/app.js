// Beyond the Horizon — Neon AI Agent UI Controller

(function (H) {
  const state = {
    area: "all",
    writtenLang: "auto", // auto -> en or roman_ur
    voiceLang: "en",     // en, ur, sd, bal, skr (speaking only)
    length: "short",
    grammarEnabled: true,
    theme: localStorage.getItem("bth_theme") || "dark",
    apiKey: localStorage.getItem("bth_gemini_key") || "",
    model: localStorage.getItem("bth_gemini_model") || "gemini-2.5-flash",
    liveSearch: localStorage.getItem("bth_live_search") !== "false",
    autoSpeak: localStorage.getItem("bth_auto_speak") === "true",
    options: {
      textbook: "Sindh / Federal Textbook Board",
      eduMode: "auto",
      partyName: "Progressive Citizens Party",
      politicsMode: "both"
    },
    isListening: false,
    recognition: null
  };

  const el = {
    sidebar: document.getElementById("sidebar"),
    openSidebarBtn: document.getElementById("openSidebarBtn"),
    closeSidebarBtn: document.getElementById("closeSidebarBtn"),
    areaNav: document.getElementById("areaNav"),
    areaStudioBody: document.getElementById("areaStudioBody"),
    activeAreaIcon: document.getElementById("activeAreaIcon"),
    activeAreaTitle: document.getElementById("activeAreaTitle"),
    engineBadge: document.getElementById("engineBadge"),
    writtenLangSelect: document.getElementById("writtenLangSelect"),
    voiceLangSelect: document.getElementById("voiceLangSelect"),
    lengthSelect: document.getElementById("lengthSelect"),
    grammarCheckToggle: document.getElementById("grammarCheckToggle"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    chatFeed: document.getElementById("chatFeed"),
    promptChips: document.getElementById("promptChips"),
    liveGrammarBar: document.getElementById("liveGrammarBar"),
    liveGrammarText: document.getElementById("liveGrammarText"),
    composerForm: document.getElementById("composerForm"),
    promptInput: document.getElementById("promptInput"),
    micBtn: document.getElementById("micBtn"),
    quickGoogleBtn: document.getElementById("quickGoogleBtn"),
    sendBtn: document.getElementById("sendBtn"),
    clearChatBtn: document.getElementById("clearChatBtn"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    resetSettingsBtn: document.getElementById("resetSettingsBtn"),
    geminiKeyInput: document.getElementById("geminiKeyInput"),
    geminiModelSelect: document.getElementById("geminiModelSelect"),
    liveSearchToggle: document.getElementById("liveSearchToggle"),
    autoSpeakToggle: document.getElementById("autoSpeakToggle")
  };

  // All written chips strictly in English or Roman Urdu
  const SAMPLE_CHIPS = {
    all: [
      { label: "✦ Pakistan Economy 2026", text: "What are the latest economic and education updates in Pakistan?" },
      { label: "Roman Urdu: Sehat & Taleem", text: "Mujhe imtihan ki tayari aur sehat behtar karne ka short plan batayein?" },
      { label: "✦ AI & Tech Trends", text: "What are the top AI developments happening globally right now?" }
    ],
    education: [
      { label: "📚 Concise Notes", text: "Make concise notes on Newton's Laws of Motion for Class 9." },
      { label: "📝 Test Prep", text: "Prepare a quick test on Photosynthesis with 3 practice questions." },
      { label: "📖 Textbook Syllabus", text: "Assign a weekly syllabus for Sindh Textbook Board Class 10 Physics." },
      { label: "Roman Urdu Notes", text: "Matric science ke imtihan ki tayari ke liye short syllabus plan banayein." }
    ],
    health: [
      { label: "🤒 Fever & Cough", text: "I have mild fever, dry cough, and body ache since 2 days." },
      { label: "🤕 Headache & Dizzy", text: "Feeling headache and dizziness since morning, what should I check?" },
      { label: "Roman Urdu: Bukhar Ilaj", text: "Mujhe do din se bukhar aur sar dard hai, sahi ilaj ka mashwara dein." }
    ],
    psychology: [
      { label: "🧠 Future Stress", text: "I feel anxious about my future career and need guidance for the need of the hour." },
      { label: "🎯 Focus & Calm", text: "How can I stay calm and focused during tough current situations?" },
      { label: "Roman Urdu: Waqt ki Zaroorat", text: "Mustaqbil ki fikr aur zehni dabao kam karne ke liye aaj kya karna chahiye?" }
    ],
    politics: [
      { label: "🤝 Party + Neutral Check", text: "Collaborate with my party on youth education & compare with an ideal political scenario." },
      { label: "⚖️ Ideal Party Benchmark", text: "As a neutral observer, compare qualities a political party must provide to the public." },
      { label: "Roman Urdu: Siyasi Jaiza", text: "Awam ki zaroorat ke mutabiq kisi political party ka neutral jaiza aur mashwara dein." }
    ]
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatInline(escaped) {
    return escaped
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  }

  function renderMarkdown(mdText) {
    const lines = String(mdText || "").split(/\r?\n/);
    let html = "";
    let inUl = false;
    let inOl = false;
    let tableRows = [];

    const flushLists = () => {
      if (inUl) { html += "</ul>"; inUl = false; }
      if (inOl) { html += "</ol>"; inOl = false; }
    };

    const flushTable = () => {
      if (tableRows.length === 0) return;
      html += '<table class="compare-table">';
      tableRows.forEach((row, idx) => {
        const cells = row
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => formatInline(escapeHtml(c.trim())));
        if (idx === 1 && cells.every((c) => /^:?-+:?$/.test(c.replace(/<[^>]+>/g, "")))) return;
        const tag = idx === 0 ? "th" : "td";
        html += `<tr>${cells.map((c) => `<${tag}>${c}</${tag}>`).join("")}</tr>`;
      });
      html += "</table>";
      tableRows = [];
    };

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) { flushLists(); flushTable(); continue; }

      if (line.startsWith("|") && line.endsWith("|")) {
        flushLists();
        tableRows.push(line);
        continue;
      }
      flushTable();

      if (/^[-*]\s+/.test(line)) {
        if (inOl) { html += "</ol>"; inOl = false; }
        if (!inUl) { html += "<ul>"; inUl = true; }
        html += `<li>${formatInline(escapeHtml(line.replace(/^[-*]\s+/, "")))}</li>`;
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { html += "</ul>"; inUl = false; }
        if (!inOl) { html += "<ol>"; inOl = true; }
        html += `<li>${formatInline(escapeHtml(line.replace(/^\d+\.\s+/, "")))}</li>`;
      } else {
        flushLists();
        html += `<p>${formatInline(escapeHtml(line))}</p>`;
      }
    }

    flushLists();
    flushTable();
    return html;
  }

  function renderWelcomeHero() {
    el.chatFeed.innerHTML = `
      <div class="hero-welcome">
        <div>
          <h2 class="hero-title">Hello, I'm Beyond the Horizon</h2>
          <p class="hero-sub">
            Type in <strong>English</strong> or <strong>Roman Urdu</strong> — or tap the Mic to <strong>speak</strong> in
            <strong>Sindhi, Balochi, Seraiki, Urdu, or English</strong>. Every command collects live info from Google links &amp; multiple websites, checks your grammar, and gives a crisp answer.
          </p>
        </div>

        <div class="hero-grid">
          <div class="hero-card" data-pick-area="education">
            <div class="hero-card-icon">📚</div>
            <h3>Education</h3>
            <p>Short notes, test prep &amp; textbook-specific syllabus plans.</p>
          </div>
          <div class="hero-card" data-pick-area="health">
            <div class="hero-card-icon">🩺</div>
            <h3>Health</h3>
            <p>Elaborate symptoms &amp; signs for safe medical guidance.</p>
          </div>
          <div class="hero-card" data-pick-area="psychology">
            <div class="hero-card-icon">🧠</div>
            <h3>Psychology</h3>
            <p>Guidance on your future, current situation &amp; need of the hour.</p>
          </div>
          <div class="hero-card" data-pick-area="politics">
            <div class="hero-card-icon">🏛️</div>
            <h3>Politics</h3>
            <p>Party collaborator &amp; neutral observer ideal comparison.</p>
          </div>
        </div>
      </div>
    `;

    el.chatFeed.querySelectorAll("[data-pick-area]").forEach((card) => {
      card.addEventListener("click", () => setActiveArea(card.getAttribute("data-pick-area")));
    });
  }

  function renderAreaStudio() {
    const area = state.area;
    if (area === "education") {
      el.areaStudioBody.innerHTML = `
        <label>
          Textbook / Board
          <input type="text" id="studioTextbook" value="${escapeHtml(state.options.textbook)}" placeholder="e.g. Sindh Board Class 10" />
        </label>
        <label>
          Study Mode
          <select id="studioEduMode">
            <option value="auto" ${state.options.eduMode === "auto" ? "selected" : ""}>Auto (Notes / Test / Syllabus)</option>
            <option value="notes" ${state.options.eduMode === "notes" ? "selected" : ""}>Short Notes</option>
            <option value="test" ${state.options.eduMode === "test" ? "selected" : ""}>Test Preparation</option>
            <option value="syllabus" ${state.options.eduMode === "syllabus" ? "selected" : ""}>Textbook Syllabus</option>
          </select>
        </label>
      `;
      document.getElementById("studioTextbook").addEventListener("input", (e) => {
        state.options.textbook = e.target.value;
      });
      document.getElementById("studioEduMode").addEventListener("change", (e) => {
        state.options.eduMode = e.target.value;
      });
    } else if (area === "health") {
      el.areaStudioBody.innerHTML = `
        <div class="muted">Quick symptom tags:</div>
        <div class="studio-actions">
          <button type="button" class="studio-chip-btn" data-sym="fever and body ache">Fever</button>
          <button type="button" class="studio-chip-btn" data-sym="cough and sore throat">Cough</button>
          <button type="button" class="studio-chip-btn" data-sym="headache and dizziness">Headache</button>
          <button type="button" class="studio-chip-btn" data-sym="stomach pain and nausea">Stomach</button>
          <button type="button" class="studio-chip-btn" data-sym="blood pressure or sugar">BP / Sugar</button>
        </div>
      `;
      el.areaStudioBody.querySelectorAll("[data-sym]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const sym = btn.getAttribute("data-sym");
          el.promptInput.value = el.promptInput.value
            ? `${el.promptInput.value}, ${sym}`
            : `I have ${sym} since 2 days, suggest right treatment guidance.`;
          updateLiveGrammar();
          el.promptInput.focus();
        });
      });
    } else if (area === "psychology") {
      el.areaStudioBody.innerHTML = `
        <div class="muted">Counseling quick starters:</div>
        <div class="studio-actions">
          <button type="button" class="studio-chip-btn" data-psy="I feel anxious about my future career and need practical steps.">Future Plan</button>
          <button type="button" class="studio-chip-btn" data-psy="What is the need of the hour for my current stressful situation?">Need of the Hour</button>
        </div>
      `;
      el.areaStudioBody.querySelectorAll("[data-psy]").forEach((btn) => {
        btn.addEventListener("click", () => {
          el.promptInput.value = btn.getAttribute("data-psy");
          updateLiveGrammar();
          el.promptInput.focus();
        });
      });
    } else if (area === "politics") {
      el.areaStudioBody.innerHTML = `
        <label>
          Your Party Name
          <input type="text" id="studioPartyName" value="${escapeHtml(state.options.partyName)}" />
        </label>
        <label>
          Observer Mode
          <select id="studioPolMode">
            <option value="both" ${state.options.politicsMode === "both" ? "selected" : ""}>Collaborator + Neutral Observer</option>
            <option value="collaborator" ${state.options.politicsMode === "collaborator" ? "selected" : ""}>Party Collaborator Only</option>
            <option value="observer" ${state.options.politicsMode === "observer" ? "selected" : ""}>Neutral Observer Only</option>
          </select>
        </label>
      `;
      document.getElementById("studioPartyName").addEventListener("input", (e) => {
        state.options.partyName = e.target.value;
      });
      document.getElementById("studioPolMode").addEventListener("change", (e) => {
        state.options.politicsMode = e.target.value;
      });
    } else {
      el.areaStudioBody.innerHTML = `
        <div class="muted">
          Auto-routes prompts across <strong>Education</strong>, <strong>Health</strong>, <strong>Psychology</strong>, and <strong>Politics</strong> while gathering live multi-website info.
        </div>
      `;
    }
  }

  function renderPromptChips() {
    const chips = SAMPLE_CHIPS[state.area] || SAMPLE_CHIPS.all;
    el.promptChips.innerHTML = chips
      .map((c, idx) => `<button type="button" class="chip" data-chip-idx="${idx}">${escapeHtml(c.label)}</button>`)
      .join("");

    el.promptChips.querySelectorAll("[data-chip-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const chip = chips[Number(btn.getAttribute("data-chip-idx"))];
        el.promptInput.value = chip.text;
        updateLiveGrammar();
        el.promptInput.focus();
      });
    });
  }

  function setActiveArea(areaId) {
    state.area = areaId;
    const info = H.AREAS[areaId] || H.AREAS.all;
    el.activeAreaIcon.textContent = info.icon;
    el.activeAreaTitle.textContent = info.title;

    el.areaNav.querySelectorAll(".area-item").forEach((item) => {
      item.classList.toggle("active", item.getAttribute("data-area") === areaId);
    });

    renderAreaStudio();
    renderPromptChips();
    el.sidebar.classList.remove("open");
  }

  function updateEngineBadge() {
    if (state.apiKey) {
      el.engineBadge.textContent = `Gemini (${state.model}) + Web Collector`;
    } else {
      el.engineBadge.textContent = state.liveSearch ? "Multi-Web + Google Links" : "Offline Studio";
    }
  }

  function updateLiveGrammar() {
    const val = el.promptInput.value;
    if (!state.grammarEnabled) {
      el.liveGrammarBar.classList.remove("has-issue");
      el.liveGrammarText.textContent = "Grammar Identification paused.";
      return;
    }

    if (!val.trim()) {
      el.liveGrammarBar.classList.remove("has-issue");
      el.liveGrammarText.textContent =
        "Ready — Write in English or Roman Urdu, or tap Mic to speak in Sindhi, Balochi, Seraiki, Urdu, or English.";
      return;
    }

    const report = H.analyzeGrammar(val, state.writtenLang);
    if (report.isClean) {
      el.liveGrammarBar.classList.remove("has-issue");
      el.liveGrammarText.textContent = `Written: ${report.langName} — Grammar looks clean.`;
    } else {
      el.liveGrammarBar.classList.add("has-issue");
      const first = report.issues[0];
      el.liveGrammarText.textContent = `Written: ${report.langName} | ${first.type}: "${first.original}" -> "${first.suggestion}"`;
    }
  }

  function removeHeroIfPresent() {
    const hero = el.chatFeed.querySelector(".hero-welcome");
    if (hero) hero.remove();
  }

  function appendUserBubble(text) {
    removeHeroIfPresent();
    const msg = document.createElement("div");
    msg.className = "msg user";
    msg.innerHTML = `<div class="bubble">${escapeHtml(text)}</div>`;
    el.chatFeed.appendChild(msg);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
  }

  function speakText(text, voiceLangCode) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text.replace(/[*#|`_]/g, " ").replace(/\s+/g, " ").trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = H.VOICE_LANGUAGES[voiceLangCode]?.ttsLang || "en-US";
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  }

  function appendAgentBubble({
    areaId,
    writtenLang,
    markdown,
    grammarReport,
    googleLinks,
    webResults,
    usedGemini
  }) {
    const areaInfo = H.AREAS[areaId] || H.AREAS.all;
    const writtenLabel = H.WRITTEN_LANGUAGES[writtenLang]?.name || "English";
    const voiceLabel = H.VOICE_LANGUAGES[state.voiceLang]?.name || "English";

    const msg = document.createElement("div");
    msg.className = "msg agent";

    let grammarHtml = "";
    if (state.grammarEnabled && grammarReport) {
      const cleanCls = grammarReport.isClean ? "clean" : "";
      const body = grammarReport.isClean
        ? `<div>Your ${escapeHtml(writtenLabel)} prompt grammar is clear and well-structured.</div>`
        : `<ul class="grammar-list">
            ${grammarReport.issues
              .map(
                (i) =>
                  `<li><strong>${escapeHtml(i.type)}:</strong> "${escapeHtml(
                    i.original
                  )}" &rarr; <strong>"${escapeHtml(i.suggestion)}"</strong> — ${escapeHtml(
                    i.explanation
                  )}</li>`
              )
              .join("")}
          </ul>
          <div class="grammar-corrected">Suggested prompt: ${escapeHtml(grammarReport.correctedText)}</div>`;

      grammarHtml = `
        <div class="grammar-box ${cleanCls}">
          <div class="grammar-head">
            <span>✍️ Grammar Identification (${escapeHtml(writtenLabel)})</span>
            <span>${grammarReport.isClean ? "✅ Clean" : `⚠️ ${grammarReport.issues.length} note(s)`}</span>
          </div>
          ${body}
        </div>
      `;
    }

    const gChips = (googleLinks || [])
      .map(
        (g) =>
          `<a class="source-link google" href="${g.url}" target="_blank" rel="noopener noreferrer">G ${escapeHtml(
            g.label
          )} ↗</a>`
      )
      .join("");

    const wChips = (webResults || [])
      .slice(0, 5)
      .map(
        (w) =>
          `<a class="source-link" href="${w.url}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(
            w.snippet || w.title
          )}">🌐 ${escapeHtml(w.source || "Web")}: ${escapeHtml(
            w.title.length > 36 ? w.title.slice(0, 36) + "..." : w.title
          )} ↗</a>`
      )
      .join("");

    msg.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <div class="badges">
            <span class="badge cyan">${areaInfo.icon} ${escapeHtml(areaInfo.title)}</span>
            <span class="badge teal">✍️ ${escapeHtml(writtenLabel)}</span>
            <span class="badge indigo">🎙️ Voice: ${escapeHtml(voiceLabel)}</span>
            <span class="badge">${usedGemini ? "Gemini Grounded" : "Multi-Web Collector"}</span>
          </div>
          <button type="button" class="speak-btn" title="Speak answer (${escapeHtml(voiceLabel)})">🔊 Speak</button>
        </div>

        <div class="response-body">
          ${renderMarkdown(markdown)}
        </div>

        ${grammarHtml}

        <div class="sources-panel">
          <div class="sources-label">Collected Websites &amp; Google Search Links:</div>
          <div class="source-chips">
            ${gChips}
            ${wChips}
          </div>
        </div>
      </div>
    `;

    msg.querySelector(".speak-btn").addEventListener("click", () => {
      speakText(markdown, state.voiceLang);
    });

    el.chatFeed.appendChild(msg);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    if (state.autoSpeak) {
      speakText(markdown, state.voiceLang);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const rawInput = el.promptInput.value.trim();
    if (!rawInput) return;

    const grammarReport = H.analyzeGrammar(rawInput, state.writtenLang);
    // Keep written prompt strictly in English / Roman Urdu
    const normalizedPrompt = grammarReport.hadArabicScript ? grammarReport.correctedText : rawInput;
    const writtenLang = grammarReport.writtenLang;
    const resolvedArea = H.detectArea(normalizedPrompt, state.area);

    el.promptInput.value = "";
    el.promptInput.style.height = "auto";
    updateLiveGrammar();

    appendUserBubble(normalizedPrompt);

    const loading = document.createElement("div");
    loading.className = "msg agent";
    loading.innerHTML = `<div class="bubble"><span class="muted">Collecting information from Google links &amp; websites for "${escapeHtml(
      normalizedPrompt.slice(0, 60)
    )}"...</span></div>`;
    el.chatFeed.appendChild(loading);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    try {
      const knowledge = state.liveSearch
        ? await H.fetchCurrentKnowledge(normalizedPrompt, resolvedArea)
        : { summary: "", webResults: [], googleLinks: H.buildGoogleLinks(normalizedPrompt, resolvedArea) };

      let markdown = "";
      let webResults = knowledge.webResults || [];
      let usedGemini = false;

      if (state.apiKey) {
        try {
          const gemRes = await H.queryGemini({
            apiKey: state.apiKey,
            model: state.model,
            prompt: normalizedPrompt,
            area: resolvedArea,
            writtenLang,
            length: state.length,
            options: state.options,
            grammarReport,
            knowledge
          });
          if (gemRes.text) {
            markdown = gemRes.text;
            usedGemini = true;
            if (gemRes.webSources.length > 0) {
              webResults = [...gemRes.webSources, ...webResults];
            }
          }
        } catch (err) {
          const local = H.generateLocalResponse({
            prompt: normalizedPrompt,
            area: resolvedArea,
            writtenLang,
            length: state.length,
            options: state.options,
            knowledge
          });
          markdown = `${local.markdown}\n\n*(Gemini fallback: ${err.message})*`;
        }
      }

      if (!markdown) {
        const local = H.generateLocalResponse({
          prompt: normalizedPrompt,
          area: resolvedArea,
          writtenLang,
          length: state.length,
          options: state.options,
          knowledge
        });
        markdown = local.markdown;
      }

      loading.remove();
      appendAgentBubble({
        areaId: resolvedArea,
        writtenLang,
        markdown,
        grammarReport,
        googleLinks: knowledge.googleLinks || H.buildGoogleLinks(normalizedPrompt, resolvedArea),
        webResults,
        usedGemini
      });
    } catch (err) {
      loading.remove();
      appendAgentBubble({
        areaId: resolvedArea,
        writtenLang,
        markdown: `Request error: ${err.message}`,
        grammarReport,
        googleLinks: H.buildGoogleLinks(normalizedPrompt, resolvedArea),
        webResults: [],
        usedGemini: false
      });
    }
  }

  // Voice Input: Sindhi, Balochi, Seraiki, Urdu, English (transliterated to Roman script for display)
  function toggleVoiceInput() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Voice input requires Microsoft Edge or Google Chrome.");
      return;
    }

    if (state.isListening && state.recognition) {
      state.recognition.stop();
      return;
    }

    const voiceCfg = H.VOICE_LANGUAGES[state.voiceLang] || H.VOICE_LANGUAGES.en;

    const startRec = (speechCode, allowFallback) => {
      const rec = new SpeechRecognition();
      rec.lang = speechCode;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        state.isListening = true;
        state.recognition = rec;
        el.micBtn.classList.add("listening");
        el.liveGrammarText.textContent = `Listening in ${voiceCfg.name} (${speechCode}) — converting speech to English / Roman Urdu text...`;
      };

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        el.promptInput.value = H.transliterateToRoman(transcript);
        updateLiveGrammar();
      };

      rec.onerror = (event) => {
        if (allowFallback && voiceCfg.fallbackSpeechLang && event.error === "language-not-supported") {
          startRec(voiceCfg.fallbackSpeechLang, false);
          return;
        }
        state.isListening = false;
        el.micBtn.classList.remove("listening");
        el.liveGrammarText.textContent = `Voice note (${voiceCfg.name}): ${event.error}.`;
      };

      rec.onend = () => {
        state.isListening = false;
        el.micBtn.classList.remove("listening");
      };

      rec.start();
    };

    startRec(voiceCfg.speechLang, true);
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    el.themeToggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem("bth_theme", theme);
  }

  function init() {
    applyTheme(state.theme);
    updateEngineBadge();
    renderWelcomeHero();
    renderAreaStudio();
    renderPromptChips();

    el.areaNav.querySelectorAll(".area-item").forEach((item) => {
      item.addEventListener("click", () => setActiveArea(item.getAttribute("data-area")));
    });

    el.openSidebarBtn.addEventListener("click", () => el.sidebar.classList.add("open"));
    el.closeSidebarBtn.addEventListener("click", () => el.sidebar.classList.remove("open"));

    el.writtenLangSelect.addEventListener("change", (e) => {
      state.writtenLang = e.target.value;
      updateLiveGrammar();
    });

    el.voiceLangSelect.addEventListener("change", (e) => {
      state.voiceLang = e.target.value;
    });

    el.lengthSelect.addEventListener("change", (e) => {
      state.length = e.target.value;
    });

    el.grammarCheckToggle.addEventListener("change", (e) => {
      state.grammarEnabled = e.target.checked;
      updateLiveGrammar();
    });

    el.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    el.quickGoogleBtn.addEventListener("click", () => {
      const q = el.promptInput.value.trim() || "Beyond the Horizon AI";
      window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, "_blank", "noopener,noreferrer");
    });

    el.promptInput.addEventListener("input", () => {
      el.promptInput.style.height = "auto";
      el.promptInput.style.height = `${Math.min(el.promptInput.scrollHeight, 140)}px`;
      updateLiveGrammar();
    });

    el.promptInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        el.composerForm.requestSubmit();
      }
    });

    el.composerForm.addEventListener("submit", handleSubmit);
    el.micBtn.addEventListener("click", toggleVoiceInput);
    el.clearChatBtn.addEventListener("click", renderWelcomeHero);

    el.openSettingsBtn.addEventListener("click", () => {
      el.geminiKeyInput.value = state.apiKey;
      el.geminiModelSelect.value = state.model;
      el.liveSearchToggle.checked = state.liveSearch;
      el.autoSpeakToggle.checked = state.autoSpeak;
      el.settingsModal.classList.remove("hidden");
    });

    el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.classList.add("hidden"));

    el.saveSettingsBtn.addEventListener("click", () => {
      state.apiKey = el.geminiKeyInput.value.trim();
      state.model = el.geminiModelSelect.value;
      state.liveSearch = el.liveSearchToggle.checked;
      state.autoSpeak = el.autoSpeakToggle.checked;

      localStorage.setItem("bth_gemini_key", state.apiKey);
      localStorage.setItem("bth_gemini_model", state.model);
      localStorage.setItem("bth_live_search", String(state.liveSearch));
      localStorage.setItem("bth_auto_speak", String(state.autoSpeak));

      updateEngineBadge();
      el.settingsModal.classList.add("hidden");
    });

    el.resetSettingsBtn.addEventListener("click", () => {
      el.geminiKeyInput.value = "";
      state.apiKey = "";
      localStorage.removeItem("bth_gemini_key");
      updateEngineBadge();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})((window.Horizon = window.Horizon || {}));
