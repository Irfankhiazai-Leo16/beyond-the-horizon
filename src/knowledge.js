// Multi-Website & Google Information Collector for Beyond the Horizon

(function (H) {
  function buildGoogleLinks(query, area = "all") {
    const clean = (query || "").trim();
    const encoded = encodeURIComponent(clean || "Beyond the Horizon AI");
    const links = [
      {
        label: "Google Search",
        url: `https://www.google.com/search?q=${encoded}`,
        primary: true
      }
    ];

    if (area === "politics" || area === "all") {
      links.push({
        label: "Google News",
        url: `https://news.google.com/search?q=${encoded}`,
        primary: false
      });
    }

    if (area === "education" || area === "health" || area === "psychology" || area === "all") {
      links.push({
        label: "Google Scholar",
        url: `https://scholar.google.com/scholar?q=${encoded}`,
        primary: false
      });
    }

    return links;
  }

  function extractKeywords(query) {
    const stop = new Set([
      "please", "tell", "me", "give", "make", "suggest", "discuss", "about", "what", "how",
      "why", "when", "where", "which", "who", "collaborate", "with", "my", "your", "our",
      "their", "for", "and", "the", "a", "an", "to", "of", "in", "on", "is", "are", "have",
      "has", "need", "want", "act", "as", "compare", "ideal", "scenario", "kya", "hai",
      "hain", "mujhe", "batao", "kaise"
    ]);
    const words = (query || "")
      .replace(/[^A-Za-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stop.has(w.toLowerCase()))
      .slice(0, 5);
    return words.join(" ") || (query || "").trim();
  }

  async function fetchCurrentKnowledge(query, area = "all") {
    const clean = (query || "").trim();
    if (!clean) {
      return { summary: "", webResults: [], googleLinks: buildGoogleLinks(clean, area), mode: "none" };
    }

    // 1. Prefer our local multi-website collector (/api/research) when running via horizon-server.ps1
    if (window.location.protocol.startsWith("http")) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);
      try {
        const res = await fetch(
          `/api/research?q=${encodeURIComponent(clean)}&area=${encodeURIComponent(area)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          if (data && (data.summary || (data.webResults && data.webResults.length > 0))) {
            return {
              summary: data.summary || "",
              webResults: data.webResults || [],
              googleLinks: data.googleLinks || buildGoogleLinks(clean, area),
              mode: "multi-web"
            };
          }
        }
      } catch {
        // Fall through to client-side Wikipedia fallback
      } finally {
        clearTimeout(timer);
      }
    }

    // 2. Client-side Wikipedia API fallback (works on GitHub Pages / static hosting)
    const keywords = extractKeywords(clean);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);

    try {
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        keywords
      )}&srlimit=3&format=json&origin=*`;
      const res = await fetch(searchUrl, { signal: controller.signal });
      const data = res.ok ? await res.json() : null;
      const hits = data?.query?.search || [];

      if (hits.length === 0) {
        return { summary: "", webResults: [], googleLinks: buildGoogleLinks(clean, area), mode: "links-only" };
      }

      const topTitle = hits[0].title;
      const sumRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`,
        { signal: controller.signal }
      );
      const sumData = sumRes.ok ? await sumRes.json() : null;
      const summary = sumData?.extract
        ? sumData.extract.split(". ").slice(0, 2).join(". ") + "."
        : "";

      const webResults = hits.map((h) => ({
        title: h.title,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/ /g, "_"))}`,
        snippet: (h.snippet || "").replace(/<[^>]+>/g, ""),
        source: "Wikipedia"
      }));

      return {
        summary,
        webResults,
        googleLinks: buildGoogleLinks(clean, area),
        mode: "wiki-fallback"
      };
    } catch {
      return { summary: "", webResults: [], googleLinks: buildGoogleLinks(clean, area), mode: "links-only" };
    } finally {
      clearTimeout(timer);
    }
  }

  H.buildGoogleLinks = buildGoogleLinks;
  H.fetchCurrentKnowledge = fetchCurrentKnowledge;
})((window.Horizon = window.Horizon || {}));
