// Beyond the Horizon — Minimal Interactive UI with Free-Tier Pro Features
// Supports: CRAFT Presets & Tags, Multi-Turn Memory, Chat Persistence, File Attach (RAG),
// Copy/Export (.md), Safety Guardrail Banners, Smart Clarification Skip, and Streaming Reveal.

(function () {
  const VOICE_SPEECH_MAP = {
    en: { speech: "en-US", tts: "en-US" },
    ur: { speech: "ur-PK", tts: "ur-PK" },
    sd: { speech: "sd-PK", fallback: "ur-PK", tts: "sd-PK" },
    bal: { speech: "ur-PK", tts: "ur-PK" },
    skr: { speech: "ur-PK", tts: "ur-PK" }
  };

  const CRAFT_PRESETS = {
    language: {
      context: "Language & Grammar",
      role: "Language Terminal Coach",
      action: "Polish Grammar & Style",
      format: "Bullet Points",
      tone: "Friendly"
    },
    exam: {
      context: "Education",
      role: "Teacher / Tutor",
      action: "Create Test / MCQs",
      format: "Q&A / Quiz",
      tone: "Simple (Easy Words)"
    },
    health: {
      context: "Health",
      role: "Medical Advisor",
      action: "Analyze Symptoms",
      format: "Concise (2-5 lines)",
      tone: "Clear & Neutral"
    },
    politics: {
      context: "Politics",
      role: "Neutral Political Analyst",
      action: "Compare",
      format: "Comparison Table",
      tone: "Clear & Neutral"
    }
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

  const HISTORY_KEY = "bth_chat_history_v1";

  function loadSavedHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  const state = {
    voiceLang: localStorage.getItem("bth_voice_lang") || "en",
    length: localStorage.getItem("bth_length") || "short",
    interactiveMode: localStorage.getItem("bth_interactive") !== "false",
    streamEffect: localStorage.getItem("bth_stream") !== "false",
    grammarEnabled: localStorage.getItem("bth_grammar") !== "false",
    theme: localStorage.getItem("bth_theme") || "dark",
    apiKey: localStorage.getItem("bth_gemini_key") || "",
    autoSpeak: localStorage.getItem("bth_auto_speak") === "true",
    craft: { context: "", role: "", action: "", format: "", tone: "" },
    activeCraftKey: null,
    attachedFileName: "",
    attachedDocText: "",
    history: loadSavedHistory(),
    isListening: false,
    recognition: null
  };

  const el = {
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    chatFeed: document.getElementById("chatFeed"),
    presetRail: document.getElementById("presetRail"),
    craftBar: document.getElementById("craftBar"),
    craftResetBtn: document.getElementById("craftResetBtn"),
    craftPopover: document.getElementById("craftPopover"),
    craftPopTitle: document.getElementById("craftPopTitle"),
    craftPopClose: document.getElementById("craftPopClose"),
    craftPopOptions: document.getElementById("craftPopOptions"),
    craftPopInput: document.getElementById("craftPopInput"),
    attachedFileChip: document.getElementById("attachedFileChip"),
    fileInput: document.getElementById("fileInput"),
    attachBtn: document.getElementById("attachBtn"),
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
    streamEffectToggle: document.getElementById("streamEffectToggle"),
    grammarCheckToggle: document.getElementById("grammarCheckToggle"),
    autoSpeakToggle: document.getElementById("autoSpeakToggle")
  };

  function saveHistory() {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(state.history.slice(-24)));
    } catch {}
  }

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

      if (/^>\s+/.test(line)) {
        flushLists();
        html += `<p style="border-left:2px solid var(--neon-teal);padding-left:10px;opacity:0.9;">${formatInline(escapeHtml(line.replace(/^>\s+/, "")))}</p>`;
      } else if (/^[-*]\s+/.test(line)) {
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

  // CRAFT helpers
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

  function renderAttachedChip() {
    if (!state.attachedFileName) {
      el.attachedFileChip.classList.add("hidden");
      el.attachedFileChip.innerHTML = "";
      return;
    }
    el.attachedFileChip.classList.remove("hidden");
    el.attachedFileChip.innerHTML = `<span>📄 ${escapeHtml(state.attachedFileName)}</span><button type="button" title="Remove attachment">&times;</button>`;
    el.attachedFileChip.querySelector("button").addEventListener("click", () => {
      state.attachedFileName = "";
      state.attachedDocText = "";
      el.fileInput.value = "";
      renderAttachedChip();
    });
  }

  function renderWelcomeHero() {
    el.chatFeed.innerHTML = `
      <div class="hero-welcome">
        <h2 class="hero-title">Beyond the Horizon</h2>
        <p class="hero-sub">
          Pick a preset or CRAFT tags below, attach notes, or just type or speak.
        </p>
      </div>
    `;
  }

  function restorePersistedChat() {
    if (!state.history.length) {
      renderWelcomeHero();
      return;
    }
    el.chatFeed.innerHTML = "";
    for (const turn of state.history) {
      if (turn.role === "user") {
        appendUserBubble(turn.text, turn.craft, false);
      } else {
        appendAgentBubble({
          answer: turn.text,
          domainLabel: turn.domainLabel || "",
          grammar: turn.grammar || null,
          includeGrammar: Boolean(turn.grammar),
          craftSnapshot: turn.craft || null,
          safetyAlert: turn.safetyAlert || null,
          animateStream: false,
          persist: false
        });
      }
    }
  }

  function removeHeroIfPresent() {
    const hero = el.chatFeed.querySelector(".hero-welcome");
    if (hero) hero.remove();
  }

  function appendUserBubble(text, craftSnapshot, persist = true) {
    removeHeroIfPresent();
    const msg = document.createElement("div");
    msg.className = "msg user";
    msg.innerHTML = `<div class="bubble">${buildCraftBadgesHtml(craftSnapshot)}${escapeHtml(text)}</div>`;
    el.chatFeed.appendChild(msg);
    el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

    if (persist) {
      state.history.push({ role: "user", text, craft: craftSnapshot });
      saveHistory();
    }
  }

  function speakText(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[*#|`_>]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = VOICE_SPEECH_MAP[state.voiceLang]?.tts || "en-US";
    window.speechSynthesis.speak(utter);
  }

  function exportMarkdownFile(content, label) {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = (label || "horizon-notes").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    a.href = url;
    a.download = `${safeName}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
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

  function streamRenderText(targetEl, fullMarkdown) {
    const words = fullMarkdown.split(/(\s+)/);
    let idx = 0;
    let built = "";
    const step = () => {
      const chunk = words.slice(idx, idx + 8).join("");
      built += chunk;
      idx += 8;
      targetEl.innerHTML = renderMarkdown(built);
      el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
      if (idx < words.length) {
        requestAnimationFrame(() => setTimeout(step, 18));
      } else {
        targetEl.innerHTML = renderMarkdown(fullMarkdown);
      }
    };
    step();
  }

  function appendAgentBubble({
    answer,
    domainLabel,
    grammar,
    includeGrammar,
    craftSnapshot,
    safetyAlert,
    animateStream = true,
    persist = true
  }) {
    const msg = document.createElement("div");
    msg.className = "msg agent";
    const titleLabel = domainLabel
      ? `Beyond the Horizon · ${escapeHtml(domainLabel)}`
      : "Beyond the Horizon";

    const safetyHtml = safetyAlert?.message
      ? `<div class="safety-banner">${formatInline(escapeHtml(safetyAlert.message))}</div>`
      : "";

    msg.innerHTML = `
      <div class="bubble">
        <div class="agent-header">
          <span class="agent-name-tag">${titleLabel}</span>
          <div class="agent-actions">
            <button type="button" class="action-mini-btn copy-btn" title="Copy reply">Copy</button>
            <button type="button" class="action-mini-btn export-btn" title="Export as Markdown note">Export .md</button>
            <button type="button" class="speak-btn" title="Listen">🔊 Listen</button>
          </div>
        </div>
        ${buildCraftBadgesHtml(craftSnapshot)}
        ${safetyHtml}
        <div class="response-body"></div>
        ${includeGrammar ? buildGrammarHtml(grammar) : ""}
      </div>
    `;

    const bodyEl = msg.querySelector(".response-body");
    el.chatFeed.appendChild(msg);

    if (animateStream && state.streamEffect && answer.length > 20) {
      streamRenderText(bodyEl, answer);
    } else {
      bodyEl.innerHTML = renderMarkdown(answer);
      el.chatFeed.scrollTop = el.chatFeed.scrollHeight;
    }

    msg.querySelector(".speak-btn").addEventListener("click", () => speakText(answer));
    msg.querySelector(".export-btn").addEventListener("click", () => exportMarkdownFile(answer, domainLabel));
    const copyBtn = msg.querySelector(".copy-btn");
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(answer);
        copyBtn.textContent = "Copied";
        setTimeout(() => (copyBtn.textContent = "Copy"), 1500);
      } catch {}
    });

    if (persist) {
      state.history.push({
        role: "model",
        text: answer,
        domainLabel,
        grammar: includeGrammar ? grammar : null,
        craft: craftSnapshot,
        safetyAlert
      });
      saveHistory();
    }

    if (persist && state.autoSpeak) speakText(answer);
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
      const priorHistory = state.history.slice(-7, -1).map((t) => ({ role: t.role, text: t.text }));
      const data = await callBackend("/api/ask", {
        prompt,
        details,
        length: state.length,
        apiKey: state.apiKey,
        craft: craftSnapshot,
        history: priorHistory,
        docText: state.attachedDocText
      });
      loading.remove();
      appendAgentBubble({
        answer: data.answer,
        domainLabel: data.domainLabel,
        grammar: data.grammar,
        includeGrammar,
        craftSnapshot,
        safetyAlert: data.safetyAlert || null,
        animateStream: true,
        persist: true
      });
    } catch (err) {
      loading.remove();
      appendAgentBubble({
        answer: `Backend error: ${err.message}. Please run Launch Beyond the Horizon.bat.`,
        domainLabel: "",
        grammar: null,
        includeGrammar: false,
        craftSnapshot: null,
        animateStream: false,
        persist: false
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

    const priorCount = state.history.length;
    appendUserBubble(cleanPrompt, craftSnapshot, true);

    if (state.interactiveMode && priorCount === 0 && Object.values(craftSnapshot).filter((v) => v && v.trim()).length < 2) {
      const loading = document.createElement("div");
      loading.className = "msg agent";
      loading.innerHTML = `<div class="bubble"><span class="muted">Analyzing your request...</span></div>`;
      el.chatFeed.appendChild(loading);
      el.chatFeed.scrollTop = el.chatFeed.scrollHeight;

      try {
        const clarifyResp = await callBackend("/api/clarify", {
          prompt: cleanPrompt,
          craft: craftSnapshot,
          history: state.history.slice(0, -1)
        });
        loading.remove();
        if (clarifyResp.skip || !clarifyResp.clarify) {
          await askBackendAndRender({
            prompt: cleanPrompt,
            details: "",
            includeGrammar: true,
            craftSnapshot
          });
        } else {
          renderClarificationBubble(cleanPrompt, clarifyResp, craftSnapshot);
        }
      } catch (err) {
        loading.remove();
        appendAgentBubble({
          answer: `Backend unreachable: ${err.message}. Start Beyond the Horizon via Launch Beyond the Horizon.bat.`,
          domainLabel: "",
          grammar: null,
          includeGrammar: false,
          craftSnapshot: null,
          animateStream: false,
          persist: false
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
    restorePersistedChat();

    // One-click CRAFT presets
    el.presetRail.querySelectorAll(".preset-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        const pKey = chip.getAttribute("data-preset");
        if (CRAFT_PRESETS[pKey]) {
          state.craft = { ...CRAFT_PRESETS[pKey] };
          updateCraftTagsUI();
          closeCraftPopover();
          el.promptInput.focus();
        }
      });
    });

    // Attach notes / textbook file (.txt, .md, .csv, .json)
    el.attachBtn.addEventListener("click", () => el.fileInput.click());
    el.fileInput.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        state.attachedFileName = file.name;
        state.attachedDocText = String(reader.result || "").slice(0, 24000);
        renderAttachedChip();
      };
      reader.readAsText(file);
    });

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

    el.clearChatBtn.addEventListener("click", () => {
      state.history = [];
      saveHistory();
      renderWelcomeHero();
    });

    el.openSettingsBtn.addEventListener("click", () => {
      el.voiceLangSelect.value = state.voiceLang;
      el.geminiKeyInput.value = state.apiKey;
      el.lengthSelect.value = state.length;
      el.interactiveModeToggle.checked = state.interactiveMode;
      el.streamEffectToggle.checked = state.streamEffect;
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
      state.streamEffect = el.streamEffectToggle.checked;
      state.grammarEnabled = el.grammarCheckToggle.checked;
      state.autoSpeak = el.autoSpeakToggle.checked;

      localStorage.setItem("bth_voice_lang", state.voiceLang);
      localStorage.setItem("bth_gemini_key", state.apiKey);
      localStorage.setItem("bth_length", state.length);
      localStorage.setItem("bth_interactive", String(state.interactiveMode));
      localStorage.setItem("bth_stream", String(state.streamEffect));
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
