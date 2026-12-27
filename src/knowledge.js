// Universal Intent-Aware Web & Knowledge Collector for Beyond the Horizon

(function (H) {
  const ROMAN_TO_ENGLISH = {
    bukhar: "fever",
    dard: "pain",
    ilaj: "treatment",
    dawa: "medicine",
    sehat: "health",
    bimari: "disease",
    khansi: "cough",
    zukam: "cold",
    pait: "stomach",
    sar: "headache",
    taleem: "education",
    imtihan: "exam",
    nisab: "syllabus",
    kitab: "textbook",
    siyasat: "politics",
    hakoomat: "government",
    maashiyat: "economy",
    mehangai: "inflation",
    rozgar: "employment",
    tareekh: "history",
    paida: "born",
    nafsiyat: "psychology",
    zehni: "mental health",
    mustaqbil: "future",
    karobar: "business",
    jang: "war",
    azadi: "independence"
  };

  function detectIntentClient(query, area = "all") {
    if (area && area !== "all") return area;
    const q = (query || "").toLowerCase();
    if (/(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|bukhar|dard|ilaj|dawa|bimari)/.test(q)) {
      return "health";
    }
    if (/(syllabus|textbook|exam|test prep|quiz|mcq|make notes|short notes|study|imtihan|nisab|kitab|taleem)/.test(q)) {
      return "education";
    }
    if (/(stress|anxiety|depress|future career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat|mustaqbil)/.test(q)) {
      return "psychology";
    }
    if (/(political party|election|manifesto|neutral observer|parliament|siyasat|awam|hakoomat)/.test(q)) {
      return "politics";
    }
    if (/(latest|today|2026|news|current|economy|inflation|price|update|taza|maashiyat|mehangai)/.test(q)) {
      return "current_news";
    }
    if (/(when was|born|died|history of|who founded|who was|biography|origin of|kab paida|tareekh|history|author|writer)/.test(q)) {
      return "bio_history";
    }
    if (/(what is|define|meaning of|pronounce|phonology|explain|kya hai|matlab)/.test(q)) {
      return "concept_term";
    }
    if (/(how to|tips|guide|steps|plan|build|start|compare|difference|kaise|tareeqa)/.test(q)) {
      return "practical_howto";
    }
    return "general";
  }

  function extractSubject(query) {
    const stop = new Set([
      "please", "tell", "me", "give", "make", "suggest", "discuss", "about", "what", "is", "are",
      "was", "were", "how", "why", "when", "where", "which", "who", "born", "died", "explain",
      "define", "meaning", "of", "the", "a", "an", "in", "on", "for", "and", "to", "do", "does",
      "did", "can", "you", "with", "detail", "details", "focus", "aspect", "region", "depth",
      "kya", "hai", "hain", "kab", "huay", "hua", "mujhe", "batao", "batayein", "kaise", "ke",
      "ki", "ka", "aur", "ko", "se", "mein", "par", "karne", "karein", "bare", "baare", "mutalliq",
      "din", "hafte", "mahine", "saal", "halki", "darmiyani", "tez"
    ]);

    const tokens = (query || "")
      .replace(/[^A-Za-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter(Boolean);

    const out = [];
    for (const t of tokens) {
      const low = t.toLowerCase();
      if (stop.has(low)) continue;
      if (ROMAN_TO_ENGLISH[low]) {
        out.push(ROMAN_TO_ENGLISH[low]);
      } else if (t.length > 1) {
        out.push(t);
      }
      if (out.length >= 6) break;
    }

    return out.join(" ") || (query || "").trim();
  }

  async function fetchCurrentKnowledge(query, area = "all") {
    const clean = (query || "").trim();
    const fallbackIntent = detectIntentClient(clean, area);
    const fallbackSubject = extractSubject(clean);

    if (!clean) {
      return {
        query: clean,
        subject: "",
        intent: fallbackIntent,
        summary: "",
        pronunciation: "",
        webResults: [],
        perspectives: []
      };
    }

    // 1. Local multi-source backend (/api/research)
    if (window.location.protocol.startsWith("http")) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      try {
        const res = await fetch(
          `/api/research?q=${encodeURIComponent(clean)}&area=${encodeURIComponent(area)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          if (data) {
            return {
              query: data.query || clean,
              subject: data.subject || fallbackSubject,
              intent: data.intent || fallbackIntent,
              summary: data.summary || "",
              pronunciation: data.pronunciation || "",
              webResults: data.webResults || [],
              perspectives: data.perspectives || []
            };
          }
        }
      } catch {
        // Fall through to client-side APIs
      } finally {
        clearTimeout(timer);
      }
    }

    // 2. Client-side Wikipedia + DuckDuckGo Instant Answer fallback (GitHub Pages / offline-safe)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      let summary = "";
      const webResults = [];

      const [wikiRes, ddgRes] = await Promise.allSettled([
        fetch(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
            fallbackSubject
          )}&srlimit=2&format=json&origin=*`,
          { signal: controller.signal }
        ).then((r) => (r.ok ? r.json() : null)),
        fetch(
          `https://api.duckduckgo.com/?q=${encodeURIComponent(
            fallbackSubject
          )}&format=json&no_html=1&skip_disambig=1`,
          { signal: controller.signal }
        ).then((r) => (r.ok ? r.json() : null))
      ]);

      const wikiData = wikiRes.status === "fulfilled" ? wikiRes.value : null;
      const hits = wikiData?.query?.search || [];
      if (hits.length > 0) {
        const topTitle = hits[0].title;
        try {
          const extRes = await fetch(
            `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(
              topTitle
            )}&format=json&origin=*`,
            { signal: controller.signal }
          );
          if (extRes.ok) {
            const extData = await extRes.json();
            const pages = extData?.query?.pages || {};
            for (const k of Object.keys(pages)) {
              if (pages[k]?.extract) {
                summary = pages[k].extract.split(/(?<=[.!?])\s+/).slice(0, 5).join(" ").trim();
                break;
              }
            }
          }
        } catch {}

        webResults.push({
          title: topTitle,
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle.replace(/ /g, "_"))}`,
          snippet: summary || (hits[0].snippet || "").replace(/<[^>]+>/g, ""),
          source: "Wikipedia"
        });
      }

      const ddgData = ddgRes.status === "fulfilled" ? ddgRes.value : null;
      if (ddgData) {
        if (!summary && ddgData.AbstractText) {
          summary = ddgData.AbstractText;
        }
        if (ddgData.AbstractURL && ddgData.AbstractSource && webResults.length < 3) {
          webResults.push({
            title: ddgData.Heading || fallbackSubject,
            url: ddgData.AbstractURL,
            snippet: ddgData.AbstractText || "",
            source: ddgData.AbstractSource
          });
        }
      }

      return {
        query: clean,
        subject: fallbackSubject,
        intent: fallbackIntent,
        summary,
        pronunciation: "",
        webResults: webResults.slice(0, 3),
        perspectives: []
      };
    } catch {
      return {
        query: clean,
        subject: fallbackSubject,
        intent: fallbackIntent,
        summary: "",
        pronunciation: "",
        webResults: [],
        perspectives: []
      };
    } finally {
      clearTimeout(timer);
    }
  }

  H.detectIntentClient = detectIntentClient;
  H.extractSubject = extractSubject;
  H.fetchCurrentKnowledge = fetchCurrentKnowledge;
})((window.Horizon = window.Horizon || {}));
