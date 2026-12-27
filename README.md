# Beyond the Horizon — Neon AI Agent Studio

A multilingual, voice-enabled AI Agent featuring a modern Neon/Gemini-inspired glassmorphic interface, live multi-website & Google information collection, automatic Grammar Identification, and specialized intelligence across **Education**, **Health**, **Psychology**, and **Politics**.

## Key Features

- **Voice vs. Written Language Separation:**
  - **Voice Input & Speaking (`Speak`):** Supports **Sindhi**, **Balochi**, **Seraiki**, **Urdu**, and **English** via Web Speech API (automatically transliterating regional speech into Roman script).
  - **Written Text & Replies (`Write`):** Strictly in **English** or **Roman Urdu** for clean, universal readability.
- **Multi-Website & Google Collector (`server/horizon-server.ps1` + `src/knowledge.js`):**
  - Every command queries `/api/research` to collect live snippets and links from **Wikipedia**, **DuckDuckGo Web Search (external websites)**, and **Google News RSS**, alongside direct **Google Search**, **Google News**, and **Google Scholar** links.
- **4 Specialized Areas Covered (`src/domains.js`):**
  - **Education:** Concise notes, test preparation, and textbook-specific syllabus assignments.
  - **Health:** Symptom & sign identification with structured treatment guidance, specialist recommendations, and safety disclaimers.
  - **Psychology:** Empathetic counseling focused on your future, current situation, and the need of the hour.
  - **Politics:** Dual mode acting as a **Party Collaborator** and a **Neutral Observer** comparing against an ideal public-needs benchmark.
- **Grammar Identification (`src/languages.js`):**
  - Real-time and per-prompt grammar, spelling, agreement, and punctuation checks for both **English** and **Roman Urdu**.
- **Optional Gemini Integration (`src/gemini.js`):**
  - Connect your own Gemini API key in Settings for live generative responses with Google Search grounding.

## Project Structure

```text
├── index.html                  # Main Neon Studio UI
├── styles.css                  # Aurora / glassmorphic theme (Dark Neon & Light)
├── Launch Beyond the Horizon.bat # One-click Windows launcher
├── server/
│   └── horizon-server.ps1      # Local HTTP server + /api/research web collector
└── src/
    ├── app.js                  # UI controller & voice I/O
    ├── languages.js            # Voice languages, Roman transliteration & Grammar ID
    ├── knowledge.js            # Multi-website collector & Google Search link builder
    ├── domains.js              # Education, Health, Psychology & Politics synthesizer
    └── gemini.js               # Optional Gemini API + Google Search grounding
```

## Quick Start (Windows)

1. Double-click **`Launch Beyond the Horizon.bat`** (or run `powershell -ExecutionPolicy Bypass -File .\server\horizon-server.ps1`).
2. Open `http://localhost:8080/` in Microsoft Edge or Google Chrome.
