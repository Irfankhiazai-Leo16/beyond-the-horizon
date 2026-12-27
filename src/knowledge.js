// Intent-Aware Web & Knowledge Collector for Beyond the Horizon

(function (H) {
  function detectIntentClient(query, area = "all") {
    if (area && area !== "all") return area;
    const q = (query || "").toLowerCase();
    if (/(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|bukhar|dard|ilaj|dawa)/.test(q)) {
      return "health";
    }
    if (/(syllabus|textbook|exam|test prep|quiz|mcq|make notes|short notes|imtihan|nisab|kitab)/.test(q)) {
      return "education";
    }
    if (/(stress|anxiety|depress|future career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat)/.test(q)) {
      return "psychology";
    }
    if (/(political party|election|manifesto|neutral observer|parliament|siyasat|awam|hakoomat)/.test(q)) {
      return "politics";
    }
    if (/(latest|today|2026|news|current|economy|inflation|price|update|taza)/.test(q)) {
      return "current_news";
    }
    if (/(when was|born|died|history of|who founded|who was|biography|origin of|kab paida|tareekh|history|author|writer)/.test(q)) {
      return "bio_history";
    }
    if (/(what is|define|meaning of|pronounce|phonology|explain|kya hai|matlab)/.test(q)) {
      return "concept_term";
    }
    return "general";
  }

  function extractSubject(query) {
    const stop = new Set([
      "please", "tell", "me", "give", "make", "suggest", "discuss", "about", "what", "is", "are",
      "was", "were", "how", "why", "when", "where", "which", "who", "born", "died", "explain",
      "define", "meaning", "of", "the", "a", "an", "in", "on", "for", "and", "to", "do", "does",
      "did", "can", "you", "kya", "hai", "hain", "kab", "paida", "huay", "hua", "mujhe", "batao",
      "batayein", "kaise", "ke", "ki", "ka", "aur"
    ]);
    const words = (query || "")
      .replace(/[^A-Za-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !stop.has(w.toLowerCase()))
      .slice(0, 5);
    return words.join(" ") || (query || "").trim();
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

    // 1. Local multi-source collector (/api/research)
    if (window.location.protocol.startsWith("http")) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      try {
        const res = await fetch(
          `/api/research?q=${encodeURIComponent(clean)}&area=${encodeURIComponent(area)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          if (data && (data.summary || (data.webResults && data.webResults.length > 0))) {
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
        // Fall through to Wikipedia client fallback
      } finally {
        clearTimeout(timer);
      }
    }

    // 2. Client-side Wikipedia API fallback (works on GitHub Pages / static hosting)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        fallbackSubject
      )}&srlimit=2&format=json&origin=*`;
      const res = await fetch(searchUrl, { signal: controller.signal });
      const data = res.ok ? await res.json() : null;
      const hits = data?.query?.search || [];

      if (hits.length === 0) {
        return {
          query: clean,
          subject: fallbackSubject,
          intent: fallbackIntent,
          summary: "",
          pronunciation: "",
          webResults: [],
          perspectives: []
        };
      }

      const topTitle = hits[0].title;
      const extRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=${encodeURIComponent(
          topTitle
        )}&format=json&origin=*`,
        { signal: controller.signal }
      );
      let summary = "";
      if (extRes.ok) {
        const extData = await extRes.json();
        const pages = extData?.query?.pages || {};
        for (const k of Object.keys(pages)) {
          if (pages[k]?.extract) {
            summary = pages[k].extract.split(/(?<=[.!?])\s+/).slice(0, 4).join(" ").trim();
            break;
          }
        }
      }

      const webResults = hits.slice(0, 2).map((h) => ({
        title: h.title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, "_"))}`,
        snippet: (h.snippet || "").replace(/<[^>]+>/g, ""),
        source: "Wikipedia"
      }));

      return {
        query: clean,
        subject: fallbackSubject,
        intent: fallbackIntent,
        summary,
        pronunciation: "",
        webResults,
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

  H.fetchCurrentKnowledge = fetchCurrentKnowledge;
})((window.Horizon = window.Horizon || {}));
