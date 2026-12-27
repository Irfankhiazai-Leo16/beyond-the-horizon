// Beyond the Horizon — Clean Minimal Interactive Controller

(function (H) {
  const state = {
    area: "all",
    writtenLang: "auto",
    voiceLang: localStorage.getItem("bth_voice_lang") || "en",
    length: localStorage.getItem("bth_length") || "short",
    interactiveMode: localStorage.getItem("bth_interactive") !== "false",
    grammarEnabled: localStorage.getItem("bth_grammar") !== "false",
    theme: localStorage.getItem("bth_theme") || "dark",
    apiKey: localStorage.getItem("bth_gemini_key") || "",
    model: "gemini-2.5-flash",
    autoSpeak: localStorage.getItem("bth_auto_speak") === "true",
    options: {
      textbook: localStorage.getItem("bth_textbook") || "Sindh / Federal Textbook Board",
      eduMode: "auto",
      partyName: localStorage.getItem("bth_party") || "Progressive Citizens Party",
      politicsMode: "both"
    },
    isListening: false,
    recognition: null
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    chatFeed: document.getElementById("chatFeed"),
    liveGrammarBar: document.getElementById("liveGrammarBar"),
    liveGrammarText: document.getElementById("liveGrammarText"),
    composerForm: document.getElementById("composerForm"),
    promptInput: document.getElementById("promptInput"),
    micBtn: document.getElementById("micBtn"),
    sendBtn: document.getElementById("sendBtn"),
    clearChatBtn: document.getElementById("clearChatBtn"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    resetSettingsBtn: document.getElementById("resetSettingsBtn"),
    voiceLangSelect: document.getElementById("voiceLangSelect"),
    studioTextbook: document.getElementById("studioTextbook"),
    studioPartyName: document.getElementById("studioPartyName"),
    geminiKeyInput: document.getElementById("geminiKeyInput"),
    lengthSelect: document.getElementById("lengthSelect"),
    interactiveModeToggle: document.getElementById("interactiveModeToggle"),
    grammarCheckToggle: document.getElementById("grammarCheckToggle"),
    autoSpeakToggle: document.getElementById("autoSpeakToggle")
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatInline(escaped) {
    const withLinks = escaped.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a class="inline-link" href="$2" target="_blank" rel="noopener noreferrer">$1 ↗</a>'
    );
    return withLinks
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
      } else if (/^###\s+/.test(line)) {
        flushLists();
        html += `<h4 class="section-subhead">${formatInline(escapeHtml(line.replace(/^###\s+/, "")))}</h4>`;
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
        <h2 class="hero-title">Beyond the Horizon</h2>
        <p class="hero-sub">
          Ask anything by typing or speaking. I'll ask quick clarifying questions when helpful, research across multiple sources, and answer with grammar feedback.
        </p>
      </div>
    `;
  }

  function updateLiveGrammar() {
    const val = el.promptInput.value;
    if (!state.grammarEnabled || !val.trim()) {
      el.liveGrammarBar.classList.remove("has-issue");
      el.liveGrammarText.textContent = "Type or tap the mic to speak...";
      return;
    }

    const report = H.analyzeGrammar(val, state.writtenLang);
    if (report.isClean) {
      el.liveGrammarBar.classList.remove("has-issue");
      el.liveGrammarText.textContent = "Grammar looks clean.";
    } else {
      el.liveGrammarBar.classList.add("has-issue");
      const first = report.issues[0];
      el.liveGrammarText.textContent = `${first.type}: "${first.original}" -> "${first.suggestion}"`;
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
    const clean = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*#|`_]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = H.VOICE_LANGUAGES[voiceLangCode]?.ttsLang || "en-US";
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  }

  function buildGrammarHtml(grammarReport) {
    if (!state.grammarEnabled || !grammarReport) return "";
    const cleanCls = grammarReport.isClean ? "clean" : "";
    const body = grammarReport.isClean
      ? `<div>Your prompt grammar is clear and well-structured.</div>`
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

    return `
      <div class="grammar-box ${cleanCls}">
        <div class="grammar-head">
          <span>Grammar Identification</span>
          <span>${grammarReport.isClean ? "Clean" : `${grammarReport.issues.length} note(s)`}</span>
        </div>
        ${body}
      </div>
    `;
  }

  function appendAgentBubble({ areaId, markdown, grammarReport, includeGrammar = true }) {
    const areaInfo = H.AREAS[areaId] || H.AREAS.all;
    const msg = document.createElement("div");
    msg.className = "msg agent";

    const titleLabel =
      areaInfo.title === "General"
        ? "Beyond the Horizon"
        : `Beyond the Horizon · ${escapeHtml(areaInfo.title)}`;

    msg.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <span class="agent-name-tag">${titleLabel}</span>
          <button type="button" class="speak-btn" title="Listen">🔊 Listen</button>
        </div>

        <div class="response-body">
          ${renderMarkdown(markdown)}
        </div>

        ${includeGrammar ? buildGrammarHtml(grammarReport) : ""}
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

  async function executeDeepResearch({ prompt, writtenLang, grammarReport, details, includeGrammar }) {
    const resolvedArea = H.detectArea(`${prompt} ${details || ""}`, state.area);
    const searchInput = prompt;

    const loading = document.createElement("div");
    loading.className = "msg agent";
    loading.innerHTML = `<div class="bubble"><span class="muted">Researching across sources for "${escapeHtml(
      prompt.slice(0, 60)
    )}"...</span></div>`;
    el.chatFeed.appendChild(loading);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    try {
      const knowledge = await H.fetchCurrentKnowledge(searchInput, resolvedArea);
      let markdown = "";

      if (state.apiKey) {
        try {
          const gemRes = await H.queryGemini({
            apiKey: state.apiKey,
            model: state.model,
            prompt,
            area: resolvedArea,
            writtenLang,
            length: state.length,
            options: state.options,
            grammarReport,
            knowledge,
            details
          });
          if (gemRes.text) markdown = gemRes.text;
        } catch {
          const local = H.generateLocalResponse({
            prompt,
            area: resolvedArea,
            writtenLang,
            length: state.length,
            options: state.options,
            knowledge,
            details
          });
          markdown = local.markdown;
        }
      }

      if (!markdown) {
        const local = H.generateLocalResponse({
          prompt,
          area: resolvedArea,
          writtenLang,
          length: state.length,
          options: state.options,
          knowledge,
          details
        });
        markdown = local.markdown;
      }

      loading.remove();
      appendAgentBubble({
        areaId: resolvedArea,
        markdown,
        grammarReport,
        includeGrammar
      });
    } catch (err) {
      loading.remove();
      appendAgentBubble({
        areaId: resolvedArea,
        markdown: `Unable to complete research right now: ${err.message}`,
        grammarReport,
        includeGrammar
      });
    }
  }

  function appendInteractiveClarification({ prompt, writtenLang, grammarReport }) {
    const iq = H.generateClarifyingQuestions(prompt, writtenLang);
    const selectedMap = {};

    const card = document.createElement("div");
    card.className = "msg agent";

    const questionsHtml = iq.questions
      .map(
        (q) => `
        <div class="iq-block" data-qid="${escapeHtml(q.id)}">
          <div class="iq-label">${escapeHtml(q.prompt)}</div>
          <div class="iq-options">
            ${q.options
              .map(
                (opt) =>
                  `<button type="button" class="iq-pill" data-qid="${escapeHtml(q.id)}" data-val="${escapeHtml(
                    opt
                  )}">${escapeHtml(opt)}</button>`
              )
              .join("")}
          </div>
        </div>
      `
      )
      .join("");

    const isRoman = writtenLang === "roman_ur";

    card.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <span class="agent-name-tag">Beyond the Horizon</span>
        </div>

        <div class="interactive-card">
          <div class="interactive-intro">${formatInline(escapeHtml(iq.intro))}</div>
          ${questionsHtml}
          <input type="text" class="iq-custom-input" placeholder="${escapeHtml(iq.customPlaceholder)}" />
          <div class="iq-actions">
            <button type="button" class="btn-neon iq-submit-btn">${
              isRoman ? "Research & Answer" : "Research & Answer"
            }</button>
            <button type="button" class="btn-glass iq-skip-btn">${
              isRoman ? "Seedha Jawab Dein" : "Answer Directly"
            }</button>
          </div>
        </div>

        ${buildGrammarHtml(grammarReport)}
      </div>
    `;

    card.querySelectorAll(".iq-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-qid");
        const val = btn.getAttribute("data-val");
        const wasSelected = btn.classList.contains("selected");

        card.querySelectorAll(`.iq-pill[data-qid="${qid}"]`).forEach((b) => b.classList.remove("selected"));
        if (wasSelected) {
          delete selectedMap[qid];
        } else {
          btn.classList.add("selected");
          selectedMap[qid] = val;
        }
      });
    });

    const finalizeAndResearch = (skipDetails) => {
      const customText = card.querySelector(".iq-custom-input").value.trim();
      const chosen = Object.values(selectedMap);
      if (customText) chosen.push(customText);
      const details = skipDetails ? "" : chosen.join(", ");

      // Replace interactive form inside this bubble with a compact summary tag
      const container = card.querySelector(".interactive-card");
      container.innerHTML = `<div class="iq-summary-tag">${
        details ? `Focus selected: ${escapeHtml(details)}` : "Researching directly..."
      }</div>`;

      executeDeepResearch({
        prompt,
        writtenLang,
        grammarReport,
        details,
        includeGrammar: false
      });
    };

    card.querySelector(".iq-submit-btn").addEventListener("click", () => finalizeAndResearch(false));
    card.querySelector(".iq-skip-btn").addEventListener("click", () => finalizeAndResearch(true));
    card.querySelector(".iq-custom-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        finalizeAndResearch(false);
      }
    });

    el.chatFeed.appendChild(card);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const rawInput = el.promptInput.value.trim();
    if (!rawInput) return;

    const grammarReport = H.analyzeGrammar(rawInput, state.writtenLang);
    const normalizedPrompt = grammarReport.hadArabicScript ? grammarReport.correctedText : rawInput;
    const writtenLang = grammarReport.writtenLang;

    el.promptInput.value = "";
    el.promptInput.style.height = "auto";
    updateLiveGrammar();

    appendUserBubble(normalizedPrompt);

    if (state.interactiveMode) {
      appendInteractiveClarification({
        prompt: normalizedPrompt,
        writtenLang,
        grammarReport
      });
    } else {
      await executeDeepResearch({
        prompt: normalizedPrompt,
        writtenLang,
        grammarReport,
        details: "",
        includeGrammar: true
      });
    }
  }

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
        el.liveGrammarText.textContent = "Listening... speak now.";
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
        el.liveGrammarText.textContent = `Mic status: ${event.error}.`;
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
    renderWelcomeHero();

    el.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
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
      el.voiceLangSelect.value = state.voiceLang;
      el.studioTextbook.value = state.options.textbook;
      el.studioPartyName.value = state.options.partyName;
      el.geminiKeyInput.value = state.apiKey;
      el.lengthSelect.value = state.length;
      el.interactiveModeToggle.checked = state.interactiveMode;
      el.grammarCheckToggle.checked = state.grammarEnabled;
      el.autoSpeakToggle.checked = state.autoSpeak;
      el.settingsModal.classList.remove("hidden");
    });

    el.closeSettingsBtn.addEventListener("click", () => el.settingsModal.classList.add("hidden"));

    el.saveSettingsBtn.addEventListener("click", () => {
      state.voiceLang = el.voiceLangSelect.value;
      state.options.textbook = el.studioTextbook.value.trim() || "Sindh / Federal Textbook Board";
      state.options.partyName = el.studioPartyName.value.trim() || "Progressive Citizens Party";
      state.apiKey = el.geminiKeyInput.value.trim();
      state.length = el.lengthSelect.value;
      state.interactiveMode = el.interactiveModeToggle.checked;
      state.grammarEnabled = el.grammarCheckToggle.checked;
      state.autoSpeak = el.autoSpeakToggle.checked;

      localStorage.setItem("bth_voice_lang", state.voiceLang);
      localStorage.setItem("bth_textbook", state.options.textbook);
      localStorage.setItem("bth_party", state.options.partyName);
      localStorage.setItem("bth_gemini_key", state.apiKey);
      localStorage.setItem("bth_length", state.length);
      localStorage.setItem("bth_interactive", String(state.interactiveMode));
      localStorage.setItem("bth_grammar", String(state.grammarEnabled));
      localStorage.setItem("bth_auto_speak", String(state.autoSpeak));

      updateLiveGrammar();
      el.settingsModal.classList.add("hidden");
    });

    el.resetSettingsBtn.addEventListener("click", () => {
      el.geminiKeyInput.value = "";
      state.apiKey = "";
      localStorage.removeItem("bth_gemini_key");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})((window.Horizon = window.Horizon || {}));
