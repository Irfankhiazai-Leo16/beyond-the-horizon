# Beyond the Horizon

A clean, backend-driven, voice-enabled AI Agent Studio. All grammar analysis, interactive clarification, live multi-source web research, and answer synthesis run on the backend (`server/horizon-server.ps1`), while the frontend (`index.html`, `styles.css`, `src/app.js`) provides a minimal distraction-free Neon interface.

## Architecture

```text
├── index.html                   # Minimal UI shell
├── styles.css                   # Scrollbar-free Neon/Aurora theme
├── Launch Beyond the Horizon.bat# One-click Windows live launcher
├── server/
│   └── horizon-server.ps1       # Backend engine (/api/clarify, /api/ask + live web collectors)
└── src/
    └── app.js                   # Pure UI & voice controller
```

## Quick Start (Windows)

1. Double-click **`Launch Beyond the Horizon.bat`** (or run `powershell -ExecutionPolicy Bypass -File .\server\horizon-server.ps1`).
2. Open `http://localhost:8080/` in Microsoft Edge or Google Chrome.
