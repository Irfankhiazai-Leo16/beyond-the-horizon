# Beyond the Horizon

A clean, minimal, voice-enabled AI Agent Studio with a Neon/Aurora interface, automatic Grammar Identification, and interactive inline links woven directly into responses across **Education**, **Health**, **Psychology**, **Politics**, and **General Research**.

## Key Features

- **Minimal Distraction-Free Interface:** Shows only **Beyond the Horizon**, the conversation stream (with hidden scrollbars), active **Voice** mic input, typing bar, and **Ask Horizon** button.
- **Voice & Written Flow:**
  - **Voice Input & Speech:** Tap the Mic to speak in **Sindhi**, **Balochi**, **Seraiki**, **Urdu**, or **English** (voice language configurable in Preferences `⚙`).
  - **Written Output:** Clear **English** or **Roman Urdu** responses with live **Grammar Identification**.
- **Interactive Inline Links:** Rather than listing separate links at the bottom, answers weave clickable links directly into the explanation (e.g., links to explore details, history/origin, news, or academic research).
- **Multi-Website Collector (`server/horizon-server.ps1` + `src/knowledge.js`):** Collects live info from Wikipedia, DuckDuckGo web search, and Google News RSS.

## Quick Start (Windows)

1. Double-click **`Launch Beyond the Horizon.bat`** (or run `powershell -ExecutionPolicy Bypass -File .\server\horizon-server.ps1`).
2. Open `http://localhost:8080/` in Microsoft Edge or Google Chrome.
