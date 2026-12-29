// Beyond the Horizon — Minimal Interactive UI with CRAFT Tag Bar
// All grammar analysis, interactive clarification, live web research, and CRAFT synthesis run on the backend.

(function () {
  const VOICE_SPEECH_MAP = {
    en: { speech: "en-US", tts: "en-US" },
    ur: { speech: "ur-PK", tts: "ur-PK" },
    sd: { speech: "sd-PK", fallback: "ur-PK", tts: "sd-PK" },
    bal: { speech: "ur-PK", tts: "ur-PK" },
    skr: { speech: "ur-PK", tts: "ur-PK" }
  };

  const CRAFT_SCHEMA = {
    context: {
      title: "C — Context / Content",
      defaultLabel: "Context",
      placeholder: "Or type custom context / topic...",
      options: [
        "Language & Grammar",
        "Education",
        "Health",
        "Psychology",
        "Politics",
        "Current Affairs",
        "History & Culture",
        "Technology & AI"
      ]
    },
    role: {
      title: "R — Role (Who should the agent act as?)",
      defaultLabel: "Role",
      placeholder: "Or type custom role (e.g., Editor, Coach)...",
      options: [
        "Language Terminal Coach",
        "Teacher / Tutor",
        "Medical Advisor",
        "Psychologist",
        "Neutral Political Analyst",
        "Party Strategist",
        "Research Assistant"
      ]
    },
    action: {
      title: "A — Action (What should it do?)",
      defaultLabel: "Action",
      placeholder: "Or type custom action...",
      options: [
        "Explain",
        "Polish Grammar & Style",
        "Make Short Notes",
        "Create Test / MCQs",
        "Plan Syllabus",
        "Compare",
        "Analyze Symptoms",
        "Step-by-Step Guide"
      ]
    },
    format: {
      title: "F — Format (How should it look?)",
      defaultLabel: "Format",
      placeholder: "Or type custom format...",
      options: [
        "Concise (2-5 lines)",
        "Bullet Points",
        "Comparison Table",
        "Step-by-Step",
        "Q&A / Quiz",
        "Detailed Guide"
      ]
    },
    tone: {
      title: "T — Tone (Style of reply)",
      defaultLabel: "Tone",
      placeholder: "Or type custom tone...",
      options: [
        "Clear & Neutral",
        "Friendly",
        "Academic / Formal",
        "Empathetic",
        "Direct & Practical",
        "Simple (Easy Words)"
      ]
    }
  };

  const ARABIC_CHAR_MAP = {
    "ا":"a","آ":"aa","ب":"b","ٻ":"bb","پ":"p","ت":"t","ٹ":"t","ث":"s","ج":"j","ڄ":"jj",
    "چ":"ch","ح":"h","خ":"kh","د":"d","ڈ":"d","ذ":"z","ر":"r","ڑ":"r","ز":"z","س":"s",
    "ش":"sh","ص":"s","ض":"z","ط":"t","ظ":"z","ع":"a","غ":"gh","ف":"f","ق":"q","ک":"k",
    "ڪ":"k","گ":"g","ڳ":"gg","ل":"l","م":"m","ن":"n","ں":"n","و":"o","ہ":"h","ھ":"h",
    "ی":"i","ي":"i","ے":"e","؟":"?","۔":"."
  };

  const state = {
    voiceLang: localStorage.getItem("bth_voice_lang") || "en",
    length: localStorage.getItem("bth_length") || "short",
    interactiveMode: localStorage.getItem("bth_interactive") !== "false",
    grammarEnabled: localStorage.getItem("bth_grammar") !== "false",
    theme: localStorage.getItem("bth_theme") || "dark",
    apiKey: localStorage.getItem("bth_gemini_key") || "",
    autoSpeak: localStorage.getItem("bth_auto_speak") === "true",
    craft: { context: "", role: "", action: "", format: "", tone: "" },
    activeCraftKey: null,
    isListening: false,
    recognition: null
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    chatFeed: document.getElementById("chatFeed"),
    craftBar: document.getElementById("craftBar"),
    craftResetBtn: document.getElementById("craftResetBtn"),
    craftPopover: document.getElementById("craftPopover"),
    craftPopTitle: document.getElementById("craftPopTitle"),
    craftPopClose: document.getElementById("craftPopClose"),
    craftPopOptions: document.getElementById("craftPopOptions"),
    craftPopInput: document.getElementById("craftPopInput"),
    composerForm: document.getElementById("composerForm"),
    promptInput: document.getElementById("promptInput"),
    micBtn: document.getElementById("micBtn"),
    clearChatBtn: document.getElementById("clearChatBtn"),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    settingsModal: document.getElementById("settingsModal"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    resetSettingsBtn: document.getElementById("resetSettingsBtn"),
    voiceLangSelect: document.getElementById("voiceLangSelect"),
    geminiKeyInput: document.getElementById("geminiKeyInput"),
    lengthSelect: document.getElementById("lengthSelect"),
    interactiveModeToggle: document.getElementById("interactiveModeToggle"),
    grammarCheckToggle: document.getElementById("grammarCheckToggle"),
    autoSpeakToggle: document.getElementById("autoSpeakToggle")
  };

  function toRomanIfNeeded(text) {
    if (!/[\u0600-\u06FF]/.test(text || "")) return text;
    let out = "";
    for (const ch of text) {
      out += ARABIC_CHAR_MAP[ch] !== undefined ? ARABIC_CHAR_MAP[ch] : ch;
    }
    return out.replace(/\s+/g, " ").trim();
  }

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
      .replace(/`([^`]+)`/g, "<code>$1</code>")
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

  // CRAFT UI Helpers
  function hasAnyCraft() {
    return Object.values(state.craft).some((v) => v && v.trim());
  }

  function updateCraftTagsUI() {
    el.craftBar.querySelectorAll(".craft-tag").forEach((btn) => {
      const key = btn.getAttribute("data-craft");
      const val = state.craft[key];
      const valEl = btn.querySelector(".craft-val");
      btn.classList.toggle("filled", Boolean(val));
      btn.classList.toggle("open", state.activeCraftKey === key);
      valEl.textContent = val
        ? val.length > 16
          ? val.slice(0, 15) + "…"
          : val
        : CRAFT_SCHEMA[key].defaultLabel;
    });
    el.craftResetBtn.classList.toggle("hidden", !hasAnyCraft());
  }

  function openCraftPopover(key) {
    if (state.activeCraftKey === key && !el.craftPopover.classList.contains("hidden")) {
      closeCraftPopover();
      return;
    }
    state.activeCraftKey = key;
    const cfg = CRAFT_SCHEMA[key];
    el.craftPopTitle.textContent = cfg.title;
    el.craftPopInput.placeholder = cfg.placeholder;
    el.craftPopInput.value = state.craft[key] || "";

    el.craftPopOptions.innerHTML = cfg.options
      .map(
        (opt) =>
          `<button type="button" class="craft-opt ${
            state.craft[key] === opt ? "selected" : ""
          }" data-opt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`
      )
      .join("");

    el.craftPopOptions.querySelectorAll(".craft-opt").forEach((optBtn) => {
      optBtn.addEventListener("click", () => {
        const picked = optBtn.getAttribute("data-opt");
        state.craft[key] = state.craft[key] === picked ? "" : picked;
        updateCraftTagsUI();
        closeCraftPopover();
      });
    });

    el.craftPopover.classList.remove("hidden");
    updateCraftTagsUI();
    el.craftPopInput.focus();
  }

  function closeCraftPopover() {
    state.activeCraftKey = null;
    el.craftPopover.classList.add("hidden");
    updateCraftTagsUI();
  }

  function buildCraftBadgesHtml(craftObj) {
    if (!craftObj) return "";
    const entries = [
      ["C", craftObj.context],
      ["R", craftObj.role],
      ["A", craftObj.action],
      ["F", craftObj.format],
      ["T", craftObj.tone]
    ].filter(([, v]) => v && v.trim());
    if (entries.length === 0) return "";
    return `<div class="craft-applied-row">${entries
      .map(([k, v]) => `<span class="craft-applied-badge">${k}: ${escapeHtml(v)}</span>`)
      .join("")}</div>`;
  }

  function renderWelcomeHero() {
    el.chatFeed.innerHTML = `
      <div class="hero-welcome">
        <h2 class="hero-title">Beyond the Horizon</h2>
        <p class="hero-sub">
          Select CRAFT tags below or just type or speak to begin.
        </p>
      </div>
    `;
  }

  function removeHeroIfPresent() {
    const hero = el.chatFeed.querySelector(".hero-welcome");
    if (hero) hero.remove();
  }

  function appendUserBubble(text, craftSnapshot) {
    removeHeroIfPresent();
    const msg = document.createElement("div");
    msg.className = "msg user";
    msg.innerHTML = `<div class="bubble">${buildCraftBadgesHtml(craftSnapshot)}${escapeHtml(text)}</div>`;
    el.chatFeed.appendChild(msg);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
  }

  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*#|`_]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = VOICE_SPEECH_MAP[state.voiceLang]?.tts || "en-US";
    window.speechSynthesis.speak(utter);
  }

  function buildGrammarHtml(grammar) {
    if (!state.grammarEnabled || !grammar) return "";
    const issues = grammar.issues || [];
    const cleanCls = grammar.isClean ? "clean" : "";
    const body = grammar.isClean
      ? `<div>Your prompt grammar is clear.</div>`
      : `<ul class="grammar-list">
          ${issues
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
        <div class="grammar-corrected">Suggested prompt: ${escapeHtml(grammar.correctedText)}</div>`;

    return `
      <div class="grammar-box ${cleanCls}">
        <div class="grammar-head">
          <span>Grammar Identification</span>
          <span>${grammar.isClean ? "Clean" : `${issues.length} note(s)`}</span>
        </div>
        ${body}
      </div>
    `;
  }

  function appendAgentBubble({ answer, domainLabel, grammar, includeGrammar, craftSnapshot }) {
    const msg = document.createElement("div");
    msg.className = "msg agent";
    const titleLabel = domainLabel
      ? `Beyond the Horizon · ${escapeHtml(domainLabel)}`
      : "Beyond the Horizon";

    msg.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <span class="agent-name-tag">${titleLabel}</span>
          <button type="button" class="speak-btn" title="Listen">🔊 Listen</button>
        </div>
        ${buildCraftBadgesHtml(craftSnapshot)}
        <div class="response-body">
          ${renderMarkdown(answer)}
        </div>
        ${includeGrammar ? buildGrammarHtml(grammar) : ""}
      </div>
    `;

    msg.querySelector(".speak-btn").addEventListener("click", () => speakText(answer));
    el.chatFeed.appendChild(msg);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    if (state.autoSpeak) speakText(answer);
  }

  async function callBackend(path, payload) {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`Backend HTTP ${res.status}`);
    return res.json();
  }

  async function askBackendAndRender({ prompt, details, includeGrammar, craftSnapshot }) {
    const loading = document.createElement("div");
    loading.className = "msg agent";
    loading.innerHTML = `<div class="bubble"><span class="muted">Researching live sources...</span></div>`;
    el.chatFeed.appendChild(loading);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    try {
      const data = await callBackend("/api/ask", {
        prompt,
        details,
        length: state.length,
        apiKey: state.apiKey,
        craft: craftSnapshot
      });
      loading.remove();
      appendAgentBubble({
        answer: data.answer,
        domainLabel: data.domainLabel,
        grammar: data.grammar,
        includeGrammar,
        craftSnapshot
      });
    } catch (err) {
      loading.remove();
      appendAgentBubble({
        answer: `Backend error: ${err.message}. Please run Launch Beyond the Horizon.bat.`,
        domainLabel: "",
        grammar: null,
        includeGrammar: false,
        craftSnapshot: null
      });
    }
  }

  function renderClarificationBubble(prompt, clarifyResp, craftSnapshot) {
    const iq = clarifyResp.clarify;
    const selectedMap = {};
    const card = document.createElement("div");
    card.className = "msg agent";

    const questionsHtml = (iq.questions || [])
      .map(
        (q) => `
        <div class="iq-block" data-qid="${escapeHtml(q.id)}">
          <div class="iq-label">${escapeHtml(q.prompt)}</div>
          <div class="iq-options">
            ${(q.options || [])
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

    card.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <span class="agent-name-tag">Beyond the Horizon</span>
        </div>

        <div class="interactive-card">
          <div class="interactive-intro">${formatInline(escapeHtml(iq.intro))}</div>
          ${questionsHtml}
          <input type="text" class="iq-custom-input" placeholder="${escapeHtml(iq.customPlaceholder || "")}" />
          <div class="iq-actions">
            <button type="button" class="btn-neon iq-submit-btn">Research &amp; Answer</button>
            <button type="button" class="btn-glass iq-skip-btn">Answer Directly</button>
          </div>
        </div>

        ${buildGrammarHtml(clarifyResp.grammar)}
      </div>
    `;

    card.querySelectorAll(".iq-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-qid");
        const val = btn.getAttribute("data-val");
        const wasSelected = btn.classList.contains("selected");
        card.querySelectorAll(`.iq-pill[data-qid="${qid}"]`).forEach((b) => b.classList.remove("selected"));
        if (wasSelected) delete selectedMap[qid];
        else {
          btn.classList.add("selected");
          selectedMap[qid] = val;
        }
      });
    });

    const finalize = (skip) => {
      const customText = card.querySelector(".iq-custom-input").value.trim();
      const chosen = Object.values(selectedMap);
      if (customText) chosen.push(customText);
      const details = skip ? "" : chosen.join(", ");

      card.querySelector(".interactive-card").innerHTML = `<div class="iq-summary-tag">${
        details ? `Focus selected: ${escapeHtml(details)}` : "Researching directly..."
      }</div>`;

      askBackendAndRender({ prompt, details, includeGrammar: false, craftSnapshot });
    };

    card.querySelector(".iq-submit-btn").addEventListener("click", () => finalize(false));
    card.querySelector(".iq-skip-btn").addEventListener("click", () => finalize(true));
    card.querySelector(".iq-custom-input").addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") {
        ev.preventDefault();
        finalize(false);
      }
    });

    el.chatFeed.appendChild(card);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const rawInput = el.promptInput.value.trim();
    if (!rawInput) return;

    closeCraftPopover();
    const craftSnapshot = { ...state.craft };
    const cleanPrompt = toRomanIfNeeded(rawInput);
    el.promptInput.value = "";
    el.promptInput.style.height = "auto";
    appendUserBubble(cleanPrompt, craftSnapshot);

    // If user already configured CRAFT tags clearly (2+ tags), go straight to tailored answer!
    const filledCraftCount = Object.values(craftSnapshot).filter((v) => v && v.trim()).length;
    if (state.interactiveMode && filledCraftCount < 2) {
      const loading = document.createElement("div");
      loading.className = "msg agent";
      loading.innerHTML = `<div class="bubble"><span class="muted">Analyzing your request...</span></div>`;
      el.chatFeed.appendChild(loading);
      el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

      try {
        const clarifyResp = await callBackend("/api/clarify", {
          prompt: cleanPrompt,
          craft: craftSnapshot
        });
        loading.remove();
        renderClarificationBubble(cleanPrompt, clarifyResp, craftSnapshot);
      } catch (err) {
        loading.remove();
        appendAgentBubble({
          answer: `Backend unreachable: ${err.message}. Start Beyond the Horizon via Launch Beyond the Horizon.bat.`,
          domainLabel: "",
          grammar: null,
          includeGrammar: false,
          craftSnapshot: null
        });
      }
    } else {
      await askBackendAndRender({
        prompt: cleanPrompt,
        details: "",
        includeGrammar: true,
        craftSnapshot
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

    const cfg = VOICE_SPEECH_MAP[state.voiceLang] || VOICE_SPEECH_MAP.en;

    const startRec = (speechCode, allowFallback) => {
      const rec = new SpeechRecognition();
      rec.lang = speechCode;
      rec.interimResults = true;
      rec.continuous = false;

      rec.onstart = () => {
        state.isListening = true;
        state.recognition = rec;
        el.micBtn.classList.add("listening");
      };

      rec.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        el.promptInput.value = toRomanIfNeeded(transcript);
      };

      rec.onerror = (event) => {
        if (allowFallback && cfg.fallback && event.error === "language-not-supported") {
          startRec(cfg.fallback, false);
          return;
        }
        state.isListening = false;
        el.micBtn.classList.remove("listening");
      };

      rec.onend = () => {
        state.isListening = false;
        el.micBtn.classList.remove("listening");
      };

      rec.start();
    };

    startRec(cfg.speech, true);
  }

  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    el.themeToggleBtn.textContent = theme === "dark" ? "☀️" : "🌙";
    localStorage.setItem("bth_theme", theme);
  }

  function init() {
    applyTheme(state.theme);
    updateCraftTagsUI();
    renderWelcomeHero();

    el.craftBar.querySelectorAll(".craft-tag").forEach((btn) => {
      btn.addEventListener("click", () => openCraftPopover(btn.getAttribute("data-craft")));
    });

    el.craftPopClose.addEventListener("click", closeCraftPopover);

    el.craftPopInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && state.activeCraftKey) {
        e.preventDefault();
        state.craft[state.activeCraftKey] = el.craftPopInput.value.trim();
        closeCraftPopover();
      } else if (e.key === "Escape") {
        closeCraftPopover();
      }
    });

    el.craftResetBtn.addEventListener("click", () => {
      state.craft = { context: "", role: "", action: "", format: "", tone: "" };
      closeCraftPopover();
    });

    el.themeToggleBtn.addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    });

    el.promptInput.addEventListener("input", () => {
      el.promptInput.style.height = "auto";
      el.promptInput.style.height = `${Math.min(el.promptInput.scrollHeight, 140)}px`;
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
      state.apiKey = el.geminiKeyInput.value.trim();
      state.length = el.lengthSelect.value;
      state.interactiveMode = el.interactiveModeToggle.checked;
      state.grammarEnabled = el.grammarCheckToggle.checked;
      state.autoSpeak = el.autoSpeakToggle.checked;

      localStorage.setItem("bth_voice_lang", state.voiceLang);
      localStorage.setItem("bth_gemini_key", state.apiKey);
      localStorage.setItem("bth_length", state.length);
      localStorage.setItem("bth_interactive", String(state.interactiveMode));
      localStorage.setItem("bth_grammar", String(state.grammarEnabled));
      localStorage.setItem("bth_auto_speak", String(state.autoSpeak));

      el.settingsModal.classList.add("hidden");
    });

    el.resetSettingsBtn.addEventListener("click", () => {
      el.geminiKeyInput.value = "";
      state.apiKey = "";
      localStorage.removeItem("bth_gemini_key");
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
