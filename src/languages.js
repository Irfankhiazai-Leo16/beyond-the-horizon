// Voice Languages (Speak Only): Sindhi, Balochi, Seraiki, Urdu, English
// Written Languages (Text & Replies): Strictly English or Roman Urdu

(function (H) {
  const VOICE_LANGUAGES = {
    en: {
      code: "en",
      name: "English",
      speechLang: "en-US",
      ttsLang: "en-US"
    },
    ur: {
      code: "ur",
      name: "Urdu",
      speechLang: "ur-PK",
      ttsLang: "ur-PK"
    },
    sd: {
      code: "sd",
      name: "Sindhi",
      speechLang: "sd-PK",
      fallbackSpeechLang: "ur-PK",
      ttsLang: "sd-PK"
    },
    bal: {
      code: "bal",
      name: "Balochi",
      speechLang: "ur-PK",
      ttsLang: "ur-PK"
    },
    skr: {
      code: "skr",
      name: "Seraiki",
      speechLang: "ur-PK",
      ttsLang: "ur-PK"
    }
  };

  const WRITTEN_LANGUAGES = {
    en: { code: "en", name: "English" },
    roman_ur: { code: "roman_ur", name: "Roman Urdu" }
  };

  const ARABIC_SCRIPT = /[\u0600-\u06FF]/;

  const ROMAN_URDU_MARKERS = [
    "kya", "kaise", "kyun", "kahan", "kab", "kaun", "kitna", "mera", "meri", "mere",
    "mujhe", "hum", "humara", "aap", "tum", "tuhinjo", "munhinjo", "meda", "teda",
    "mani", "tayi", "hai", "hain", "tha", "thi", "the", "nahi", "haan", "jee",
    "chahiye", "batao", "batayein", "samjhao", "karo", "karein", "hoga", "raha",
    "sehat", "bukhar", "dard", "dawa", "ilaj", "taleem", "imtihan", "sabaq", "kitab",
    "siyasat", "awam", "mulk", "mustaqbil", "pareshan", "mashwara", "madad", "waqt",
    "zaroorat", "aur", "lekin", "kyunki", "mein", "par", "se", "ko", "ka", "ki", "ke"
  ];

  // Lightweight Perso-Arabic to Roman/Latin transliterator so spoken regional voice converts to Roman script
  const CHAR_MAP = {
    "ا": "a", "آ": "aa", "أ": "a", "ب": "b", "ٻ": "bb", "پ": "p", "ت": "t", "ٹ": "t",
    "ٽ": "t", "ث": "s", "ج": "j", "ڄ": "jj", "چ": "ch", "ح": "h", "خ": "kh",
    "د": "d", "ڈ": "d", "ڊ": "d", "ذ": "z", "ر": "r", "ڑ": "r", "ز": "z", "ژ": "zh",
    "س": "s", "ش": "sh", "ص": "s", "ض": "z", "ط": "t", "ظ": "z", "ع": "a", "غ": "gh",
    "ف": "f", "ق": "q", "ک": "k", "ڪ": "k", "گ": "g", "ڳ": "gg", "ل": "l", "م": "m",
    "ن": "n", "ں": "n", "ڻ": "n", "و": "o", "ؤ": "o", "ہ": "h", "ھ": "h", "ء": "",
    "ی": "i", "ي": "i", "ے": "e", "ئ": "y", "؟": "?", "۔": ".", "،": ","
  };

  function transliterateToRoman(text) {
    if (!ARABIC_SCRIPT.test(text || "")) return text;
    let out = "";
    for (const ch of text) {
      if (CHAR_MAP[ch] !== undefined) {
        out += CHAR_MAP[ch];
      } else {
        out += ch;
      }
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function detectWrittenLanguage(text, userOverride = "auto") {
    if (userOverride === "en" || userOverride === "roman_ur") {
      return userOverride;
    }
    const clean = transliterateToRoman(text || "").toLowerCase();
    if (!clean) return "en";

    const words = clean.split(/[^a-z]+/).filter(Boolean);
    let hits = 0;
    for (const w of words) {
      if (ROMAN_URDU_MARKERS.includes(w)) hits++;
    }
    if (hits >= 2 || (words.length <= 4 && hits >= 1)) {
      return "roman_ur";
    }
    return "en";
  }

  const EN_TYPO_MAP = {
    teh: "the",
    recieve: "receive",
    seperate: "separate",
    definately: "definitely",
    occured: "occurred",
    enviroment: "environment",
    goverment: "government",
    psycholgy: "psychology",
    symtoms: "symptoms",
    symptons: "symptoms",
    syllbus: "syllabus",
    tution: "tuition",
    grammer: "grammar",
    becuase: "because",
    wich: "which",
    whihc: "which",
    peoples: "people",
    informations: "information",
    advices: "advice",
    suggetion: "suggestion",
    treatement: "treatment"
  };

  function analyzeGrammar(rawText, writtenOverride = "auto") {
    const hadArabicScript = ARABIC_SCRIPT.test(rawText || "");
    const raw = transliterateToRoman((rawText || "").trim());
    const writtenLang = detectWrittenLanguage(raw, writtenOverride);
    const langLabel = WRITTEN_LANGUAGES[writtenLang].name;

    if (!raw) {
      return {
        writtenLang,
        langName: langLabel,
        hadArabicScript,
        isClean: true,
        issues: [],
        correctedText: raw,
        summary: "Ready to check English or Roman Urdu grammar."
      };
    }

    const issues = [];
    let corrected = raw;

    if (hadArabicScript) {
      issues.push({
        type: "Script Rule (English / Roman Urdu)",
        original: "(regional/Arabic script)",
        suggestion: corrected,
        explanation: "Converted spoken/regional script to Roman format so written text stays in English or Roman Urdu."
      });
    }

    // Repeated words
    const dupMatch = corrected.match(/\b([A-Za-z]+)\s+\1\b/i);
    if (dupMatch) {
      issues.push({
        type: "Repetition",
        original: dupMatch[0],
        suggestion: dupMatch[1],
        explanation: `Repeated word "${dupMatch[1]}" found; remove the duplicate.`
      });
      corrected = corrected.replace(/\b([A-Za-z]+)\s+\1\b/gi, "$1");
    }

    // First letter capitalization
    if (/^[a-z]/.test(corrected)) {
      const first = corrected[0];
      issues.push({
        type: "Capitalization",
        original: `${first}...`,
        suggestion: `${first.toUpperCase()}...`,
        explanation: "Start your sentence with a capital letter."
      });
      corrected = first.toUpperCase() + corrected.slice(1);
    }

    if (writtenLang === "en") {
      if (/\bi\b/.test(corrected)) {
        issues.push({
          type: "Capitalization",
          original: "i",
          suggestion: "I",
          explanation: 'The English pronoun "I" is always capitalized.'
        });
        corrected = corrected.replace(/\bi\b/g, "I");
      }

      for (const [wrong, right] of Object.entries(EN_TYPO_MAP)) {
        const re = new RegExp(`\\b${wrong}\\b`, "gi");
        if (re.test(corrected)) {
          issues.push({
            type: "Spelling / Usage",
            original: wrong,
            suggestion: right,
            explanation: `"${wrong}" should be spelled "${right}".`
          });
          corrected = corrected.replace(re, right);
        }
      }

      const enRules = [
        {
          re: /\bdiscuss about\b/i,
          type: "Preposition",
          suggestion: "discuss",
          explanation: '"Discuss" does not take "about" after it.'
        },
        {
          re: /\breturn back\b/i,
          type: "Redundancy",
          suggestion: "return",
          explanation: '"Back" is redundant after "return".'
        },
        {
          re: /\bsuggest me\b/i,
          type: "Verb Pattern",
          suggestion: "suggest to me",
          explanation: 'Use "suggest [something] to me" rather than "suggest me".'
        },
        {
          re: /\bexplain me\b/i,
          type: "Preposition",
          suggestion: "explain to me",
          explanation: 'Use "explain to me" instead of "explain me".'
        },
        {
          re: /\b(he|she|it)\s+(have|go|do|make|need|want|give)\b/i,
          type: "Subject-Verb Agreement",
          suggestion: (m, p, v) => {
            const map = { have: "has", go: "goes", do: "does", make: "makes", need: "needs", want: "wants", give: "gives" };
            return `${p} ${map[v.toLowerCase()] || v + "s"}`;
          },
          explanation: "Singular third-person subjects (he/she/it) require the -s/es verb form."
        },
        {
          re: /\b(they|we|you)\s+(is|was|has)\b/i,
          type: "Subject-Verb Agreement",
          suggestion: (m, p, v) => {
            const map = { is: "are", was: "were", has: "have" };
            return `${p} ${map[v.toLowerCase()]}`;
          },
          explanation: 'Plural/second-person subjects pair with "are", "were", or "have".'
        },
        {
          re: /\b(can|could|should|must|will|would|may|might)\s+to\s+([a-z]+)/i,
          type: "Modal Verb",
          suggestion: (m, mod, v) => `${mod} ${v}`,
          explanation: 'Do not place "to" directly after a modal verb.'
        },
        {
          re: /\bdid\s+(went|came|took|saw|made|had|gave|wrote)\b/i,
          type: "Tense Form",
          suggestion: (m, past) => {
            const base = { went: "go", came: "come", took: "take", saw: "see", made: "make", had: "have", gave: "give", wrote: "write" };
            return `did ${base[past.toLowerCase()]}`;
          },
          explanation: 'Use the base verb form after "did".'
        }
      ];

      for (const rule of enRules) {
        const match = corrected.match(rule.re);
        if (match) {
          const replacement =
            typeof rule.suggestion === "function" ? rule.suggestion(...match) : rule.suggestion;
          if (replacement.toLowerCase() !== match[0].toLowerCase()) {
            issues.push({
              type: rule.type,
              original: match[0],
              suggestion: replacement,
              explanation: rule.explanation
            });
            corrected = corrected.replace(rule.re, replacement);
          }
        }
      }

      const words = corrected.split(/\s+/).filter(Boolean);
      if (words.length >= 4 && !/[.?!]$/.test(corrected)) {
        const isQ = /^(what|who|where|when|why|how|can|could|should|is|are|do|does|did|which|will)\b/i.test(corrected);
        issues.push({
          type: "Punctuation",
          original: "(no end mark)",
          suggestion: isQ ? "Add '?'" : "Add '.'",
          explanation: isQ ? "End questions with '?'." : "End statements with '.'."
        });
        corrected += isQ ? "?" : ".";
      }
    } else {
      // Roman Urdu Grammar & Spelling Identification
      const romanRules = [
        {
          re: /\b(mera\s+naam|tera\s+naam|yeh\s+masla)\s+[a-z]+\s+hain\b/i,
          type: "Roman Urdu Agreement",
          suggestion: (m) => m.replace(/\bhain\b/i, "hai"),
          explanation: 'Singular subjects take "hai" instead of plural "hain".'
        },
        {
          re: /\bmujhe\s+.+\s+chahie\b/i,
          type: "Roman Urdu Spelling",
          suggestion: (m) => m.replace(/\bchahie\b/i, "chahiye"),
          explanation: 'Standard Roman Urdu spelling is "chahiye".'
        },
        {
          re: /\bnahe\b/i,
          type: "Roman Urdu Spelling",
          suggestion: "nahi",
          explanation: 'Common Roman Urdu spelling is "nahi".'
        },
        {
          re: /\bkeonke\b/i,
          type: "Roman Urdu Spelling",
          suggestion: "kyunki",
          explanation: 'Standard Roman Urdu spelling is "kyunki".'
        }
      ];

      for (const rule of romanRules) {
        const match = corrected.match(rule.re);
        if (match) {
          const replacement =
            typeof rule.suggestion === "function" ? rule.suggestion(...match) : rule.suggestion;
          if (replacement.toLowerCase() !== match[0].toLowerCase()) {
            issues.push({
              type: rule.type,
              original: match[0],
              suggestion: replacement,
              explanation: rule.explanation
            });
            corrected = corrected.replace(rule.re, replacement);
          }
        }
      }

      const words = corrected.split(/\s+/).filter(Boolean);
      if (words.length >= 4 && !/[.?!]$/.test(corrected)) {
        const isQ = /\b(kya|kaise|kyun|kab|kahan|kaun|kitna|batao|batayein)\b/i.test(corrected);
        issues.push({
          type: "Punctuation",
          original: "(no end mark)",
          suggestion: isQ ? "Add '?'" : "Add '.'",
          explanation: isQ ? "Roman Urdu questions should end with '?'." : "End complete sentences with '.'."
        });
        corrected += isQ ? "?" : ".";
      }
    }

    return {
      writtenLang,
      langName: langLabel,
      hadArabicScript,
      isClean: issues.length === 0,
      issues,
      correctedText: corrected,
      summary:
        issues.length === 0
          ? `Clean ${langLabel} grammar.`
          : `Found ${issues.length} grammar/spelling note(s) in ${langLabel}.`
    };
  }

  H.VOICE_LANGUAGES = VOICE_LANGUAGES;
  H.WRITTEN_LANGUAGES = WRITTEN_LANGUAGES;
  H.transliterateToRoman = transliterateToRoman;
  H.detectWrittenLanguage = detectWrittenLanguage;
  H.analyzeGrammar = analyzeGrammar;
})((window.Horizon = window.Horizon || {}));
