# Beyond the Horizon — Backend Intelligence & Live Preview Server
# All grammar, language detection, interactive clarification, live web research, and synthesis run here on the backend.
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Split-Path -Parent $PSScriptRoot
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$Listener.Start()

Write-Host "Beyond the Horizon Backend running at $Prefix" -ForegroundColor Cyan
Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray

if (-not $NoBrowser) {
  Start-Process $Prefix
}

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".md"   = "text/markdown; charset=utf-8"
}

$RomanToEnglish = @{
  "bukhar" = "fever"; "dard" = "pain"; "ilaj" = "treatment"; "dawa" = "medicine";
  "sehat" = "health"; "bimari" = "disease"; "khansi" = "cough"; "zukam" = "cold";
  "pait" = "stomach"; "sar" = "headache"; "taleem" = "education"; "imtihan" = "exam";
  "nisab" = "syllabus"; "kitab" = "textbook"; "siyasat" = "politics"; "hakoomat" = "government";
  "maashiyat" = "economy"; "mehangai" = "inflation"; "rozgar" = "employment";
  "tareekh" = "history"; "paida" = "born"; "nafsiyat" = "psychology"; "zehni" = "mental health";
  "mustaqbil" = "future"; "karobar" = "business"; "jang" = "war"; "azadi" = "independence";
  "zindagi" = "life"; "mashwara" = "advice"; "pareshani" = "stress"; "mulk" = "country"
}

$RomanMarkers = @(
  "kya","kaise","kyun","kahan","kab","kaun","kitna","mera","meri","mere","mujhe","hum",
  "aap","tum","hai","hain","tha","thi","the","nahi","haan","chahiye","batao","batayein",
  "samjhao","karo","karein","hoga","sehat","bukhar","dard","dawa","ilaj","taleem","imtihan",
  "kitab","siyasat","awam","mulk","mustaqbil","pareshan","mashwara","madad","waqt","aur",
  "lekin","kyunki","mein","par","se","ko","ka","ki","ke"
)

function Strip-Html([string]$raw) {
  if ([string]::IsNullOrWhiteSpace($raw)) { return "" }
  $noTags = [regex]::Replace($raw, "<[^>]+>", " ")
  $decoded = [System.Net.WebUtility]::HtmlDecode($noTags)
  return ([regex]::Replace($decoded, "\s+", " ")).Trim()
}

function Detect-WrittenLanguage([string]$text) {
  $words = ($text.ToLowerInvariant() -split "[^a-z]+") | Where-Object { $_ }
  $hits = 0
  foreach ($w in $words) {
    if ($RomanMarkers -contains $w) { $hits++ }
  }
  if ($hits -ge 2 -or ($words.Count -le 4 -and $hits -ge 1)) { return "roman_ur" }
  return "en"
}

function Analyze-Grammar([string]$rawText) {
  $raw = $rawText.Trim()
  $lang = Detect-WrittenLanguage $raw
  $issues = New-Object System.Collections.Generic.List[object]
  $corrected = $raw

  if ([string]::IsNullOrWhiteSpace($raw)) {
    return [PSCustomObject]@{ writtenLang = "en"; isClean = $true; issues = @(); correctedText = "" }
  }

  # Repeated consecutive words
  if ($corrected -match "\b([A-Za-z]+)\s+\1\b") {
    $issues.Add([PSCustomObject]@{
      type = "Repetition"; original = $Matches[0]; suggestion = $Matches[1];
      explanation = "Remove the repeated word '$($Matches[1])'."
    })
    $corrected = [regex]::Replace($corrected, "\b([A-Za-z]+)\s+\1\b", '$1', "IgnoreCase")
  }

  # Capitalize start
  if ($corrected -cmatch "^[a-z]") {
    $first = $corrected.Substring(0, 1)
    $issues.Add([PSCustomObject]@{
      type = "Capitalization"; original = "$first..."; suggestion = "$($first.ToUpper())...";
      explanation = "Start the sentence with a capital letter."
    })
    $corrected = $first.ToUpper() + $corrected.Substring(1)
  }

  if ($lang -eq "en") {
    if ($corrected -cmatch "\bi\b") {
      $issues.Add([PSCustomObject]@{
        type = "Capitalization"; original = "i"; suggestion = "I";
        explanation = "The pronoun 'I' is always capitalized in English."
      })
      $corrected = [regex]::Replace($corrected, "\bi\b", "I")
    }

    $typos = @{
      "teh" = "the"; "recieve" = "receive"; "seperate" = "separate"; "definately" = "definitely";
      "symtoms" = "symptoms"; "symptons" = "symptoms"; "syllbus" = "syllabus"; "grammer" = "grammar";
      "becuase" = "because"; "wich" = "which"; "informations" = "information"; "treatement" = "treatment"
    }
    foreach ($k in $typos.Keys) {
      if ($corrected -match "\b$k\b") {
        $issues.Add([PSCustomObject]@{
          type = "Spelling"; original = $k; suggestion = $typos[$k];
          explanation = "'$k' should be spelled '$($typos[$k])'."
        })
        $corrected = [regex]::Replace($corrected, "\b$k\b", $typos[$k], "IgnoreCase")
      }
    }

    $rules = @(
      @{ pattern = "\bdiscuss about\b"; type = "Preposition"; rep = "discuss"; exp = "'Discuss' does not take 'about' after it." },
      @{ pattern = "\bsuggest me\b"; type = "Verb Pattern"; rep = "suggest to me"; exp = "Use 'suggest [something] to me' rather than 'suggest me'." },
      @{ pattern = "\bexplain me\b"; type = "Preposition"; rep = "explain to me"; exp = "Use 'explain to me' instead of 'explain me'." },
      @{ pattern = "\breturn back\b"; type = "Redundancy"; rep = "return"; exp = "'Back' is redundant after 'return'." }
    )
    foreach ($r in $rules) {
      if ($corrected -match $r.pattern) {
        $issues.Add([PSCustomObject]@{ type = $r.type; original = $Matches[0]; suggestion = $r.rep; explanation = $r.exp })
        $corrected = [regex]::Replace($corrected, $r.pattern, $r.rep, "IgnoreCase")
      }
    }

    if ($corrected -match "\b(he|she|it)\s+(have|go|do|make|need|want|give)\b") {
      $verbMap = @{ "have"="has"; "go"="goes"; "do"="does"; "make"="makes"; "need"="needs"; "want"="wants"; "give"="gives" }
      $p = $Matches[1]; $v = $Matches[2].ToLowerInvariant()
      $rep = "$p $($verbMap[$v])"
      $issues.Add([PSCustomObject]@{
        type = "Subject-Verb Agreement"; original = $Matches[0]; suggestion = $rep;
        explanation = "Singular third-person subjects require '$($verbMap[$v])'."
      })
      $corrected = [regex]::Replace($corrected, "\b(he|she|it)\s+(have|go|do|make|need|want|give)\b", $rep, "IgnoreCase")
    }
  } else {
    if ($corrected -match "\bnahe\b") {
      $issues.Add([PSCustomObject]@{ type = "Spelling"; original = "nahe"; suggestion = "nahi"; explanation = "Standard Roman Urdu spelling is 'nahi'." })
      $corrected = [regex]::Replace($corrected, "\bnahe\b", "nahi", "IgnoreCase")
    }
    if ($corrected -match "\bchahie\b") {
      $issues.Add([PSCustomObject]@{ type = "Spelling"; original = "chahie"; suggestion = "chahiye"; explanation = "Standard Roman Urdu spelling is 'chahiye'." })
      $corrected = [regex]::Replace($corrected, "\bchahie\b", "chahiye", "IgnoreCase")
    }
  }

  $wordCount = ($corrected -split "\s+" | Where-Object { $_ }).Count
  if ($wordCount -ge 4 -and $corrected -notmatch "[.?!]$") {
    $isQ = if ($lang -eq "roman_ur") {
      $corrected -match "\b(kya|kaise|kyun|kab|kahan|kaun|batao|batayein)\b"
    } else {
      $corrected -match "^(what|who|where|when|why|how|can|could|should|is|are|do|does|did|which|will)\b"
    }
    $mark = if ($isQ) { "?" } else { "." }
    $issues.Add([PSCustomObject]@{
      type = "Punctuation"; original = "(no end mark)"; suggestion = "Add '$mark'";
      explanation = if ($isQ) { "Questions end with '?'." } else { "Complete sentences end with '.'." }
    })
    $corrected += $mark
  }

  return [PSCustomObject]@{
    writtenLang   = $lang
    isClean       = ($issues.Count -eq 0)
    issues        = $issues.ToArray()
    correctedText = $corrected
  }
}

function Get-QueryIntent([string]$query) {
  $q = $query.ToLowerInvariant()
  if ($q -match "(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|disease|infection|bukhar|dard|ilaj|dawa|bimari)") { return "health" }
  if ($q -match "(syllabus|textbook|exam|test prep|quiz|mcq|notes|study|imtihan|nisab|kitab|taleem)") { return "education" }
  if ($q -match "(stress|anxiety|depress|future|career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat|mustaqbil)") { return "psychology" }
  if ($q -match "(political|party|election|manifesto|neutral observer|parliament|democracy|siyasat|awam|hakoomat)") { return "politics" }
  if ($q -match "(latest|today|2026|news|current|economy|inflation|price|update|taza|maashiyat|mehangai)") { return "current_news" }
  if ($q -match "(when was|born|died|history of|who founded|who was|biography|origin of|kab paida|tareekh|history|author|writer)") { return "bio_history" }
  if ($q -match "(what is|define|meaning of|pronounce|phonology|explain|kya hai|matlab)") { return "concept_term" }
  return "general"
}

function Get-TopicSubject([string]$query) {
  $stop = @(
    "please","tell","me","give","make","suggest","discuss","about","what","is","are","was",
    "were","how","why","when","where","which","who","born","died","explain","define","meaning",
    "of","the","a","an","in","on","for","and","to","do","does","did","can","you","with",
    "detail","details","focus","aspect","region","depth","kya","hai","hain","kab","huay","hua",
    "mujhe","batao","batayein","kaise","ke","ki","ka","aur","ko","se","mein","par","karne",
    "karein","bare","baare","mutalliq","din","hafte","mahine","saal","halki","darmiyani","tez"
  )
  $tokens = ($query -replace "[^\p{L}\p{N}\s-]", " ").Split(" ", [System.StringSplitOptions]::RemoveEmptyEntries)
  $mapped = New-Object System.Collections.Generic.List[string]
  foreach ($t in $tokens) {
    $low = $t.ToLowerInvariant()
    if ($stop -contains $low) { continue }
    if ($RomanToEnglish.ContainsKey($low)) {
      $mapped.Add($RomanToEnglish[$low])
    } elseif ($t.Length -gt 1) {
      $mapped.Add($t)
    }
    if ($mapped.Count -ge 6) { break }
  }
  if ($mapped.Count -eq 0) { return $query.Trim() }
  return ($mapped -join " ")
}

function Build-ClarifyingQuestions([string]$prompt, [string]$lang, [string]$intent, [string]$subject) {
  $isRoman = ($lang -eq "roman_ur")

  switch ($intent) {
    "health" {
      return [PSCustomObject]@{
        intro = if ($isRoman) { "Aap ke sawal ($subject) par behtar rehnumai ke liye 2 baatein batayein:" } else { "To tailor medical guidance for **$subject**, please share:" }
        questions = @(
          [PSCustomObject]@{ id = "duration"; prompt = if ($isRoman) { "Alamat kab se hain?" } else { "How long have these symptoms lasted?" }; options = if ($isRoman) { @("1-2 din", "3-7 din", "1 hafte se zyada") } else { @("1-2 days", "3-7 days", "Over a week") } },
          [PSCustomObject]@{ id = "severity"; prompt = if ($isRoman) { "Shiddat kaisi hai?" } else { "Severity level?" }; options = if ($isRoman) { @("Halki (Mild)", "Darmiyani (Moderate)", "Tez / Emergency signs") } else { @("Mild", "Moderate", "Severe / Urgent signs") } }
        )
        customPlaceholder = if ($isRoman) { "Koi aur alamat ya umar likhein (optional)..." } else { "Add age, temperature, or other signs (optional)..." }
      }
    }
    "education" {
      return [PSCustomObject]@{
        intro = if ($isRoman) { "**$subject** ki tayari ke liye apni zaroorat batayein:" } else { "How would you like **$subject** prepared?" }
        questions = @(
          [PSCustomObject]@{ id = "goal"; prompt = if ($isRoman) { "Aap ko kya chahiye?" } else { "Study goal?" }; options = @("Short Notes", "Test Prep & MCQs", "Textbook Syllabus Plan") },
          [PSCustomObject]@{ id = "level"; prompt = if ($isRoman) { "Level / Board?" } else { "Level or Board?" }; options = if ($isRoman) { @("Matric (9th/10th)", "FSc / Inter", "University / O-A Levels") } else { @("High School / Matric", "College / FSc", "University / Competitive") } }
        )
        customPlaceholder = if ($isRoman) { "Textbook ya chapter ka naam likhein (optional)..." } else { "Enter textbook name or chapter (optional)..." }
      }
    }
    "psychology" {
      return [PSCustomObject]@{
        intro = if ($isRoman) { "Aap ki haalat ko behtar samajhne ke liye batayein:" } else { "To align guidance with your current situation:" }
        questions = @(
          [PSCustomObject]@{ id = "focus"; prompt = if ($isRoman) { "Asal masla kya hai?" } else { "Main challenge?" }; options = if ($isRoman) { @("Career & Mustaqbil", "Zehni Dabao / Stress", "Aham Faisla") } else { @("Career & Future", "Stress & Overthinking", "Key Life Decision") } },
          [PSCustomObject]@{ id = "horizon"; prompt = if ($isRoman) { "Kis tarah ka hal chahiye?" } else { "Timeframe focus?" }; options = if ($isRoman) { @("Aaj ka fori sukoon", "Agle 30 din ka plan") } else { @("Immediate calm today", "30-day action plan") } }
        )
        customPlaceholder = if ($isRoman) { "Apni situation thori wazeh karein (optional)..." } else { "Add context if helpful (optional)..." }
      }
    }
    "politics" {
      return [PSCustomObject]@{
        intro = if ($isRoman) { "Political analysis ke liye apna angle select karein:" } else { "Choose how to analyze **$subject**:" }
        questions = @(
          [PSCustomObject]@{ id = "role"; prompt = if ($isRoman) { "Perspective?" } else { "Perspective?" }; options = @("Both (Party + Neutral Observer)", "Party Collaborator", "Neutral Observer Benchmark") },
          [PSCustomObject]@{ id = "issue"; prompt = if ($isRoman) { "Aham awami masla?" } else { "Core public issue?" }; options = @("Economy & Inflation", "Education & Health", "Governance & Youth") }
        )
        customPlaceholder = if ($isRoman) { "Party ka naam ya halqa likhein (optional)..." } else { "Enter party name or region (optional)..." }
      }
    }
    default {
      return [PSCustomObject]@{
        intro = if ($isRoman) { "**$subject** par live research ke liye apna focus chunein:" } else { "To research **$subject** for your exact need, pick what fits best:" }
        questions = @(
          [PSCustomObject]@{ id = "angle"; prompt = if ($isRoman) { "Kis pehlu par focus karein?" } else { "What angle matters most?" }; options = if ($isRoman) { @("Wazahat aur Misal", "Tareekh aur Authors ki Raye", "Taza Suratehaal / Steps") } else { @("Clear Facts & Explanation", "History & Diverse Perspectives", "Latest Updates / Action Steps") } },
          [PSCustomObject]@{ id = "scope"; prompt = if ($isRoman) { "Context?" } else { "Scope?" }; options = @("Pakistan / Regional", "Global / Universal") }
        )
        customPlaceholder = if ($isRoman) { "Koi khas detail ya sawal likhein (optional)..." } else { "Add a specific detail or question (optional)..." }
      }
    }
  }
}

function Collect-LiveWebData([string]$query, [string]$intent, [string]$subject) {
  $encodedSubject = [System.Uri]::EscapeDataString($subject)
  $headers = @{ "User-Agent" = "BeyondTheHorizonBackend/3.0" }

  $refs = New-Object System.Collections.Generic.List[object]
  $facts = New-Object System.Collections.Generic.List[string]
  $wikiExtract = ""
  $wikiUrl = ""
  $pronunciation = ""

  # 1. Live Wikipedia Search + Intro Extract
  try {
    $wikiSearch = Invoke-RestMethod -Uri "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=$encodedSubject&srlimit=2&format=json" -Headers $headers -TimeoutSec 3
    $hits = $wikiSearch.query.search
    if ($hits -and $hits.Count -gt 0) {
      $title = $hits[0].title
      $wikiUrl = "https://en.wikipedia.org/wiki/$([System.Uri]::EscapeDataString(($title -replace ' ', '_')))"
      $extResp = Invoke-RestMethod -Uri "https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=$([System.Uri]::EscapeDataString($title))&format=json" -Headers $headers -TimeoutSec 3
      foreach ($p in $extResp.query.pages.PSObject.Properties) {
        if ($p.Value.extract) {
          $sentences = ([string]$p.Value.extract -split "(?<=[.!?])\s+") | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -First 5
          $wikiExtract = ($sentences -join " ").Trim()
          break
        }
      }
      $refs.Add([PSCustomObject]@{ title = $title; url = $wikiUrl; source = "Wikipedia"; snippet = $wikiExtract })
    }
  } catch {}

  # 2. Live DuckDuckGo Instant Answer JSON
  try {
    $ddgJson = Invoke-RestMethod -Uri "https://api.duckduckgo.com/?q=$encodedSubject&format=json&no_html=1&skip_disambig=1" -Headers $headers -TimeoutSec 3
    if ($ddgJson) {
      if ([string]::IsNullOrWhiteSpace($wikiExtract) -and -not [string]::IsNullOrWhiteSpace($ddgJson.AbstractText)) {
        $wikiExtract = [string]$ddgJson.AbstractText
      }
      if ($ddgJson.AbstractURL -and $ddgJson.AbstractSource -and $ddgJson.AbstractURL -ne $wikiUrl) {
        $refs.Add([PSCustomObject]@{ title = $ddgJson.Heading; url = $ddgJson.AbstractURL; source = $ddgJson.AbstractSource; snippet = $ddgJson.AbstractText })
      }
    }
  } catch {}

  # 3. Live EuropePMC Biomedical Research (ONLY when intent = health)
  if ($intent -eq "health") {
    try {
      $epmc = Invoke-RestMethod -Uri "https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=$encodedSubject&format=json&pageSize=2&resultType=lite" -Headers $headers -TimeoutSec 3
      if ($epmc.resultList.result) {
        foreach ($r in ($epmc.resultList.result | Select-Object -First 2)) {
          if ($r.title -and $r.id) {
            $pubUrl = if ($r.pmcid) { "https://europepmc.org/article/PMC/$($r.pmcid)" } else { "https://europepmc.org/article/MED/$($r.id)" }
            $facts.Add("Recent medical literature notes: **$($r.title.TrimEnd('.'))** ($($r.pubYear)).")
            $refs.Add([PSCustomObject]@{ title = $r.title; url = $pubUrl; source = "EuropePMC"; snippet = $r.title })
          }
        }
      }
    } catch {}
  }

  # 4. Live OpenLibrary Authors / Books (ONLY for bio_history or education)
  if ($intent -eq "bio_history" -or $intent -eq "education") {
    try {
      $ol = Invoke-RestMethod -Uri "https://openlibrary.org/search.json?q=$encodedSubject&limit=2" -Headers $headers -TimeoutSec 3
      foreach ($doc in ($ol.docs | Select-Object -First 2)) {
        if ($doc.title -and $doc.key) {
          $author = if ($doc.author_name) { ($doc.author_name | Select-Object -First 1) } else { "Author" }
          $yr = if ($doc.first_publish_year) { " ($($doc.first_publish_year))" } else { "" }
          $facts.Add("Published work: '$($doc.title)'$yr by $author.")
          $refs.Add([PSCustomObject]@{ title = "$($doc.title)$yr"; url = "https://openlibrary.org$($doc.key)"; source = "OpenLibrary ($author)"; snippet = "" })
        }
      }
    } catch {}
  }

  # 5. Live Dictionary Phonology (ONLY for short concept/term queries)
  if ($intent -eq "concept_term" -and ($subject.Split(' ').Count -le 2)) {
    try {
      $dict = Invoke-RestMethod -Uri "https://api.dictionaryapi.dev/api/v2/entries/en/$([System.Uri]::EscapeDataString($subject.ToLowerInvariant()))" -Headers $headers -TimeoutSec 2
      if ($dict -and $dict[0]) {
        if ($dict[0].phonetic) { $pronunciation = [string]$dict[0].phonetic }
        elseif ($dict[0].phonetics) {
          $p = $dict[0].phonetics | Where-Object { $_.text } | Select-Object -First 1
          if ($p) { $pronunciation = [string]$p.text }
        }
      }
    } catch {}
  }

  # 6. Live DuckDuckGo Web Results (to get diverse real websites up to 3 refs)
  if ($refs.Count -lt 3) {
    try {
      $ddgHtml = (Invoke-WebRequest -Uri "https://html.duckduckgo.com/html/?q=$encodedSubject" -Headers $headers -TimeoutSec 3 -UseBasicParsing).Content
      $links = [regex]::Matches($ddgHtml, '<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
      $snips = [regex]::Matches($ddgHtml, '<a[^>]*class="result__snippet"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
      for ($i = 0; $i -lt [Math]::Min(4, $links.Count); $i++) {
        $href = $links[$i].Groups[1].Value
        if ($href -match "uddg=([^&]+)") { $href = [System.Uri]::UnescapeDataString($Matches[1]) }
        $t = Strip-Html $links[$i].Groups[2].Value
        $s = if ($i -lt $snips.Count) { Strip-Html $snips[$i].Groups[1].Value } else { "" }
        if ($href -match "^https?://" -and -not [string]::IsNullOrWhiteSpace($t)) {
          $hName = ([System.Uri]$href).Host -replace "^www\.", ""
          if ($hName -eq "en.wikipedia.org" -and $wikiUrl) { continue }
          $refs.Add([PSCustomObject]@{ title = $t; url = $href; source = $hName; snippet = $s })
          if ($s.Length -gt 30) { $facts.Add("$s ([$hName]($href))") }
        }
        if ($refs.Count -ge 3) { break }
      }
    } catch {}
  }

  # 7. Live Google News RSS (ONLY for current_news or politics)
  if ($intent -eq "current_news" -or $intent -eq "politics") {
    try {
      $rssRaw = (Invoke-WebRequest -Uri "https://news.google.com/rss/search?q=$encodedSubject&hl=en-PK&gl=PK&ceid=PK:en" -Headers $headers -TimeoutSec 2 -UseBasicParsing).Content
      [xml]$rssXml = $rssRaw
      foreach ($item in ($rssXml.rss.channel.item | Select-Object -First 2)) {
        if ($item.title -and $item.link) {
          $pub = if ($item.source."#text") { $item.source."#text" } else { "News" }
          $facts.Add("Latest ($pub): $($item.title)")
          $refs.Add([PSCustomObject]@{ title = [string]$item.title; url = [string]$item.link; source = $pub; snippet = [string]$item.title })
        }
      }
    } catch {}
  }

  return [PSCustomObject]@{
    wikiExtract   = $wikiExtract
    pronunciation = $pronunciation
    facts         = @($facts.ToArray() | Select-Object -First 3)
    refs          = @($refs.ToArray() | Select-Object -First 3)
  }
}

$ResearchCache = @{}
$CacheTtlMinutes = 15

function Test-SafetyAlert([string]$text, [string]$lang) {
  $q = $text.ToLowerInvariant()
  if ($q -match "(suicide|self[- ]?harm|kill myself|end my life|want to die|khudkushi|marna chahta|jeene ka dil nahi)") {
    return [PSCustomObject]@{
      level = "crisis"
      message = if ($lang -eq "roman_ur") {
        "**Aap akelay nahi hain.** Agar aap shaded zehni takleef mein hain to foran kisi bharosemand shakhs ya **Umang Helpline Pakistan (0311-7786264)** se rabta karein. Global helplines: [findahelpline.com](https://findahelpline.com/)."
      } else {
        "**You are not alone.** If you are in crisis or feeling overwhelmed, please reach out right now to someone you trust or **Umang Helpline Pakistan (0311-7786264)**. International helplines: [findahelpline.com](https://findahelpline.com/)."
      }
    }
  }
  if ($q -match "(chest pain|shortness of breath|difficulty breathing|can'?t breathe|unconscious|fainting|stroke|severe bleeding|seene mein dard|saans ki takleef|behoshi)") {
    return [PSCustomObject]@{
      level = "emergency"
      message = if ($lang -eq "roman_ur") {
        "**Urgent Medical Warning:** Yeh alamat emergency ho sakti hain. Foran qareebi **ER / Emergency (1122)** se rabta karein ya kisi ko hospital le kar jayein."
      } else {
        "**Urgent Medical Warning:** These symptoms may indicate a medical emergency. Seek immediate care (**ER / Rescue 1122**) rather than waiting for online advice."
      }
    }
  }
  return $null
}

function Get-RelevantDocChunks([string]$docText, [string]$query) {
  if ([string]::IsNullOrWhiteSpace($docText)) { return @() }
  $paragraphs = $docText -split "(\r?\n){2,}" | ForEach-Object { $_.Trim() } | Where-Object { $_.Length -gt 20 }
  if ($paragraphs.Count -eq 0) { return @($docText.Substring(0, [Math]::Min(600, $docText.Length))) }
  $terms = ($query.ToLowerInvariant() -split "[^a-z0-9]+") | Where-Object { $_.Length -gt 2 } | Select-Object -Unique
  $scored = foreach ($p in $paragraphs) {
    $low = $p.ToLowerInvariant()
    $score = 0
    foreach ($t in $terms) {
      if ($low.Contains($t)) { $score++ }
    }
    [PSCustomObject]@{ text = $p; score = $score }
  }
  return @($scored | Sort-Object -Property score -Descending | Select-Object -First 3 | ForEach-Object {
    if ($_.text.Length -gt 480) { $_.text.Substring(0, 480) + "..." } else { $_.text }
  })
}

function Should-SkipClarify([string]$prompt, [string]$intent, $craft, [int]$historyCount) {
  if ($historyCount -gt 0) { return $true }
  $filledCraft = 0
  if ($craft) {
    foreach ($k in @("context","role","action","format","tone")) {
      if (-not [string]::IsNullOrWhiteSpace([string]$craft.$k)) { $filledCraft++ }
    }
  }
  if ($filledCraft -ge 2) { return $true }
  $q = $prompt.Trim().ToLowerInvariant()
  if ($q -match "^(when was|who was|who invented|who founded|what year|what is the capital of|define )\b") { return $true }
  if ($intent -eq "concept_term" -and ($q -split "\s+").Count -ge 4) { return $true }
  return $false
}

function Invoke-BackendGemini([string]$apiKey, [string]$prompt, [string]$details, [string]$lang, [string]$intent, [string]$length, $webData, $craft, $history, $docChunks) {
  $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=$([System.Uri]::EscapeDataString($apiKey))"
  $langRule = if ($lang -eq "roman_ur") {
    "Write strictly in natural Roman Urdu (Latin script). Never use Urdu/Arabic script."
  } else {
    "Write in clear, natural English."
  }
  $numberedRefs = New-Object System.Collections.Generic.List[string]
  $refMap = @{}
  $rNum = 1
  foreach ($rf in $webData.refs) {
    $numberedRefs.Add("[$rNum] $($rf.source) - $($rf.title): $($rf.snippet)")
    $refMap["$rNum"] = "[$($rf.source)]($($rf.url))"
    $rNum++
  }
  $refText = $numberedRefs -join "`n"
  $docBlock = if ($docChunks -and $docChunks.Count -gt 0) { "Attached user notes/chapter excerpts:`n" + ($docChunks -join "`n---`n") } else { "" }
  $cContext = if ($craft -and $craft.context) { $craft.context } else { "Auto-detect from prompt" }
  $cRole    = if ($craft -and $craft.role)    { $craft.role }    else { "Helpful AI Agent" }
  $cAction  = if ($craft -and $craft.action)  { $craft.action }  else { "Answer directly & clearly" }
  $cFormat  = if ($craft -and $craft.format)  { $craft.format }  else { if ($length -eq "detailed") { "Detailed structured guide" } else { "Concise (2-6 lines)" } }
  $cTone    = if ($craft -and $craft.tone)    { $craft.tone }    else { "Clear & Neutral" }

  $sys = @"
You are Beyond the Horizon.
$langRule
FOLLOW THIS CRAFT SPECIFICATION STRICTLY:
- Context / Content: $cContext
- Role: Act as $cRole
- Action: $cAction
- Format: $cFormat
- Tone: $cTone

Rules:
1. Never start with boilerplate headings like "Summary:" or "Beyond the Horizon:". Start directly with the answer.
2. Only add sections relevant to the prompt and CRAFT settings.
3. CITATION RULE: Only cite verified sources using bracket IDs like [1], [2], [3] from the numbered list below. NEVER invent URLs.
$docBlock
User context/details: $details
Verified sources:
$refText
"@

  $contentsList = New-Object System.Collections.Generic.List[object]
  if ($history) {
    foreach ($turn in ($history | Select-Object -Last 6)) {
      $role = if ($turn.role -eq "model") { "model" } else { "user" }
      if (-not [string]::IsNullOrWhiteSpace([string]$turn.text)) {
        $contentsList.Add(@{ role = $role; parts = @(@{ text = [string]$turn.text }) })
      }
    }
  }
  $contentsList.Add(@{ role = "user"; parts = @(@{ text = $prompt }) })

  $payload = @{
    system_instruction = @{ parts = @(@{ text = $sys }) }
    contents = $contentsList.ToArray()
    generationConfig = @{ temperature = 0.4; maxOutputTokens = if ($length -eq "detailed") { 900 } else { 520 } }
  } | ConvertTo-Json -Depth 7

  $resp = Invoke-RestMethod -Uri $endpoint -Method Post -ContentType "application/json; charset=utf-8" -Body ([System.Text.Encoding]::UTF8.GetBytes($payload)) -TimeoutSec 14
  $parts = $resp.candidates[0].content.parts
  $text = (($parts | Where-Object { $_.text } | ForEach-Object { $_.text }) -join "`n").Trim()

  # Replace verified [1], [2], [3] markers with real markdown links
  foreach ($k in $refMap.Keys) {
    $text = $text -replace "\[$k\]", $refMap[$k]
  }
  return $text
}

function Synthesize-LiveAnswer([string]$prompt, [string]$details, [string]$lang, [string]$intent, [string]$subject, [string]$length, $webData, $craft, $grammar) {
  $sentences = @($webData.wikiExtract -split "(?<=[.!?])\s+" | Where-Object { $_.Length -gt 10 })
  $lead = ($sentences | Select-Object -First 2) -join " "
  $tail = ($sentences | Select-Object -Skip 2 -First 3) -join " "
  $out = New-Object System.Collections.Generic.List[string]

  $cRole   = if ($craft -and $craft.role)   { [string]$craft.role }   else { "" }
  $cAction = if ($craft -and $craft.action) { [string]$craft.action } else { "" }
  $cFormat = if ($craft -and $craft.format) { [string]$craft.format } else { "" }
  $cTone   = if ($craft -and $craft.tone)   { [string]$craft.tone }   else { "" }

  # Special Language Terminal / Grammar Coach action
  if ($cAction -match "Grammar|Polish" -or $cRole -match "Language") {
    $polished = if ($grammar -and $grammar.correctedText) { $grammar.correctedText } else { $prompt }
    if ($lang -eq "roman_ur") {
      $out.Add("**Behtar / Polished Jumla:** ``$polished``")
    } else {
      $out.Add("**Polished phrasing:** ``$polished``")
    }
    if ($grammar -and $grammar.issues -and $grammar.issues.Count -gt 0) {
      foreach ($iss in $grammar.issues) {
        $out.Add("- **$($iss.type):** ``$($iss.original)`` -> ``$($iss.suggestion)`` ($($iss.explanation))")
      }
    } elseif ($lang -eq "roman_ur") {
      $out.Add("Aap ka jumla grammar aur spelling ke lihaz se saaf aur durust hai.")
    } else {
      $out.Add("Your sentence is already clear and grammatically sound.")
    }
  }

  # Main live researched lead
  if (-not [string]::IsNullOrWhiteSpace($lead)) {
    if ($cFormat -match "Bullet") {
      foreach ($s in ($sentences | Select-Object -First 4)) { $out.Add("- $s") }
    } elseif ($cFormat -match "Step-by-Step") {
      $stepIdx = 1
      foreach ($s in ($sentences | Select-Object -First 4)) { $out.Add("$stepIdx. $s"); $stepIdx++ }
    } elseif ($cFormat -match "Table") {
      $out.Add("| Point | Key Detail |")
      $out.Add("| :--- | :--- |")
      $pIdx = 1
      foreach ($s in ($sentences | Select-Object -First 3)) { $out.Add("| **Fact $pIdx** | $($s -replace '\|','-') |"); $pIdx++ }
    } elseif ($cFormat -match "Q&A|Quiz") {
      $out.Add("1. **What is the core idea of $subject?** — $lead")
      if ($tail) { $out.Add("2. **Key detail to remember:** $tail") }
      $out.Add("3. **Quick check:** Explain **$subject** in your own words in 2 lines.")
    } else {
      $out.Add($lead)
    }
  } elseif ($webData.refs.Count -gt 0 -and -not [string]::IsNullOrWhiteSpace($webData.refs[0].snippet)) {
    $out.Add($webData.refs[0].snippet)
  }

  # Domain-appropriate analytical layer driven by the user's live prompt & clarified details
  switch ($intent) {
    "health" {
      if ($lang -eq "roman_ur") {
        $out.Add("Aap ki batayi hui suratehaal ($($details -replace '^$','general')) ke mutabiq munasib pani/ORS aur aaram jari rakhein, bina doctor ke mashware ke antibiotics ya tez painkillers na lein, aur zaroori lab tests (jaise CBC) ke liye physician se rujoo karein.")
      } else {
        $out.Add("Based on your reported context ($($details -replace '^$','general')), stay hydrated, avoid unprescribed antibiotics or strong NSAIDs until evaluated, and consult a licensed physician for targeted diagnostic checks.")
      }
    }
    "education" {
      if ($lang -eq "roman_ur") {
        $out.Add("**$subject ($($details -replace '^$','Study Plan')):** Topic ko Definition, Asal Tareeqa, aur 2 Practical Examples mein divide karein, phir chapter exercises aur MCQs solve karein.")
      } else {
        $out.Add("For **$subject** ($($details -replace '^$','study focus')), organize your revision into core definitions, step-by-step mechanisms, two worked examples, and timed practice questions.")
      }
    }
    "psychology" {
      if ($lang -eq "roman_ur") {
        $out.Add("Maujooda haalat ($($details -replace '^$','mental stress')) mein poore mustaqbil ka bojh ek sath uthane ke bajaye agle 24 ghante ka ek chhota qadam tay karein, 4-6 deep breathing karein, aur kisi bharosemand shakhs ya counselor se baat karein.")
      } else {
        $out.Add("With your current focus ($($details -replace '^$','future & stress')), separate what is within your control today from longer-term uncertainty: take slow 4-6 breaths, commit to one 30-minute constructive action today, and discuss your direction with a trusted mentor or counselor.")
      }
    }
    "politics" {
      if ($lang -eq "roman_ur") {
        $out.Add("Siyaasi jaize ($($details -replace '^$','collaborator & neutral check')) ke liye kisi bhi party ki karkardagi ko education, health, inflation relief, merit aur local governance ki awami delivery par parakha jata hai.")
      } else {
        $out.Add("Evaluating **$subject** ($($details -replace '^$','dual perspective')) requires pairing party constituency delivery goals (education, health, jobs, clean water) against neutral public-need benchmarks (rule of law, budget transparency, and local governance).")
      }
    }
  }

  # Concept pronunciation & key terms only for concept_term
  if ($intent -eq "concept_term" -and (-not [string]::IsNullOrWhiteSpace($webData.pronunciation) -or ($subject.Split(' ').Count -le 2))) {
    $out.Add($(if ($lang -eq "roman_ur") { "### Talaffuz aur Aham Alfaz" } else { "### Pronunciation & Key Terms" }))
    if ($webData.pronunciation) {
      $out.Add("**$subject** is pronounced ``$($webData.pronunciation)``.")
    } else {
      $out.Add("**$subject** — note its standard phonetic syllable stress and domain terminology.")
    }
  }

  # Tail / historical context / gathered live web facts
  if (-not [string]::IsNullOrWhiteSpace($tail) -and ($intent -eq "bio_history" -or $intent -eq "concept_term" -or $length -eq "detailed" -or $details -match "History|Perspectives|Tareekh")) {
    if ($intent -eq "bio_history") {
      $out.Add($(if ($lang -eq "roman_ur") { "### Tareekh aur Muqarrareen ki Raye" } else { "### Historical Context & Perspectives" }))
    }
    $out.Add($tail)
  }

  foreach ($f in $webData.facts) {
    $out.Add("- $f")
  }

  if ($out.Count -eq 0) {
    $qEnc = [System.Uri]::EscapeDataString("$prompt $details".Trim())
    if ($lang -eq "roman_ur") {
      $out.Add("**$subject** par live details ke liye [Google par results dekhein](https://www.google.com/search?q=$qEnc).")
    } else {
      $out.Add("For live results specifically matching **$subject**, explore [Google Search](https://www.google.com/search?q=$qEnc).")
    }
  } elseif ($webData.refs.Count -gt 0) {
    $linked = ($webData.refs | ForEach-Object { "[$($_.source)]($($_.url))" }) -join ", "
    if ($lang -eq "roman_ur") {
      $out.Add("Mazeed parhne ke liye $linked dekhein.")
    } else {
      $out.Add("For further reading, check $linked.")
    }
  }

  if ($intent -eq "health") {
    $out.Add($(if ($lang -eq "roman_ur") { "*Yeh ibtidai maloomat hai; sahih tashkhees ke liye licensed doctor se rujoo karein.*" } else { "*Informational guidance only — confirm diagnosis and treatment with a licensed physician.*" }))
  }

  return ($out -join "`n`n")
}

function Send-HttpResponse([System.Net.Sockets.NetworkStream]$stream, [int]$code, [string]$statusText, [string]$contentType, [byte[]]$body) {
  $header = "HTTP/1.1 $code $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($body.Length -gt 0) { $stream.Write($body, 0, $body.Length) }
}

function Read-HttpHeaders([System.IO.Stream]$stream) {
  $ms = New-Object System.IO.MemoryStream
  $prev3 = 0; $prev2 = 0; $prev1 = 0
  while ($true) {
    $b = $stream.ReadByte()
    if ($b -lt 0) { break }
    $ms.WriteByte([byte]$b)
    if ($prev3 -eq 13 -and $prev2 -eq 10 -and $prev1 -eq 13 -and $b -eq 10) { break }
    $prev3 = $prev2; $prev2 = $prev1; $prev1 = $b
    if ($ms.Length -gt 16384) { break }
  }
  return [System.Text.Encoding]::ASCII.GetString($ms.ToArray())
}

function Read-ExactBodyBytes([System.IO.Stream]$stream, [int]$contentLength) {
  if ($contentLength -le 0) { return "" }
  $buf = New-Object byte[] $contentLength
  $read = 0
  while ($read -lt $contentLength) {
    $n = $stream.Read($buf, $read, $contentLength - $read)
    if ($n -le 0) { break }
    $read += $n
  }
  return [System.Text.Encoding]::UTF8.GetString($buf, 0, $read)
}

try {
  while ($true) {
    $client = $Listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $stream.ReadTimeout = 5000
      $rawHeaders = Read-HttpHeaders $stream
      if ([string]::IsNullOrWhiteSpace($rawHeaders)) { $client.Close(); continue }

      $headerLines = $rawHeaders -split "\r\n"
      $requestLine = $headerLines[0]
      $contentLength = 0
      $expectContinue = $false
      foreach ($hl in ($headerLines | Select-Object -Skip 1)) {
        if ($hl -match "^Content-Length:\s*(\d+)") { $contentLength = [int]$Matches[1] }
        if ($hl -match "^Expect:\s*100-continue") { $expectContinue = $true }
      }

      if ($expectContinue) {
        $contBytes = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 100 Continue`r`n`r`n")
        $stream.Write($contBytes, 0, $contBytes.Length)
      }

      $tokens = $requestLine.Split(' ')
      $method = $tokens[0].ToUpperInvariant()
      $rawTarget = if ($tokens.Length -ge 2) { $tokens[1] } else { "/" }
      $urlPath = ($rawTarget.Split('?'))[0]

      if ($method -eq "POST" -and $urlPath -eq "/api/clarify") {
        $bodyRaw = Read-ExactBodyBytes $stream $contentLength
        $req = $bodyRaw | ConvertFrom-Json
        $prompt = [string]$req.prompt
        $craft = $req.craft
        $histCount = if ($req.history) { @($req.history).Count } else { 0 }
        $grammar = Analyze-Grammar $prompt
        $craftHint = if ($craft) { "$($craft.context) $($craft.role) $($craft.action)" } else { "" }
        $intent = Get-QueryIntent "$prompt $craftHint"
        $subject = Get-TopicSubject $prompt
        $skip = Should-SkipClarify $prompt $intent $craft $histCount
        $iq = if ($skip) { $null } else { Build-ClarifyingQuestions $prompt $grammar.writtenLang $intent $subject }

        $resp = [PSCustomObject]@{
          skip        = $skip
          grammar     = $grammar
          intent      = $intent
          subject     = $subject
          writtenLang = $grammar.writtenLang
          clarify     = $iq
        }
        $bytes = [System.Text.Encoding]::UTF8.GetBytes(($resp | ConvertTo-Json -Depth 6))
        Send-HttpResponse $stream 200 "OK" "application/json; charset=utf-8" $bytes
        continue
      }

      if ($method -eq "POST" -and $urlPath -eq "/api/ask") {
        $bodyRaw = Read-ExactBodyBytes $stream $contentLength
        $req = $bodyRaw | ConvertFrom-Json
        $prompt = [string]$req.prompt
        $details = [string]$req.details
        $craft = $req.craft
        $history = $req.history
        $docText = [string]$req.docText
        $length = if ($req.length) { [string]$req.length } else { "short" }
        $apiKey = if ($req.apiKey) { [string]$req.apiKey } elseif ($env:GEMINI_API_KEY) { [string]$env:GEMINI_API_KEY } else { "" }

        $grammar = Analyze-Grammar $prompt
        $safetyAlert = Test-SafetyAlert "$prompt $details" $grammar.writtenLang
        $craftHint = if ($craft) { "$($craft.context) $($craft.role) $($craft.action)" } else { "" }
        $isLanguagePolish = ($craft -and ($craft.action -match "Grammar|Polish" -or $craft.role -match "Language"))
        $intent = Get-QueryIntent "$prompt $details $craftHint"
        $subject = Get-TopicSubject $(if ($grammar.correctedText) { $grammar.correctedText } else { $prompt })

        # Attached textbook / notes RAG
        $docChunks = Get-RelevantDocChunks $docText "$prompt $subject"

        # Cache lookup (15-min TTL)
        $cacheKey = "$intent|$($subject.ToLowerInvariant())"
        $cacheHit = $false
        if ($isLanguagePolish) {
          $webData = [PSCustomObject]@{ wikiExtract = ""; pronunciation = ""; facts = @(); refs = @() }
        } elseif ($ResearchCache.ContainsKey($cacheKey) -and ((Get-Date) - $ResearchCache[$cacheKey].ts).TotalMinutes -lt $CacheTtlMinutes) {
          $webData = $ResearchCache[$cacheKey].data
          $cacheHit = $true
        } else {
          $webData = Collect-LiveWebData $prompt $intent $subject
          $ResearchCache[$cacheKey] = @{ ts = (Get-Date); data = $webData }
        }

        $answer = ""
        if (-not [string]::IsNullOrWhiteSpace($apiKey)) {
          try {
            $answer = Invoke-BackendGemini $apiKey $prompt $details $grammar.writtenLang $intent $length $webData $craft $history $docChunks
          } catch {}
        }

        if ([string]::IsNullOrWhiteSpace($answer)) {
          $answer = Synthesize-LiveAnswer $prompt $details $grammar.writtenLang $intent $subject $length $webData $craft $grammar
          if ($docChunks.Count -gt 0) {
            $docHeader = if ($grammar.writtenLang -eq "roman_ur") { "### Aap ke Attached Notes se Aham Hissa" } else { "### From Your Attached Notes" }
            $docBody = ($docChunks | ForEach-Object { "> $_" }) -join "`n`n"
            $answer = "$docHeader`n`n$docBody`n`n$answer"
          }
        }

        $areaMap = @{
          "health" = "Health"; "education" = "Education";
          "psychology" = "Psychology"; "politics" = "Politics"
        }
        $domainLabel = if ($craft -and $craft.role) {
          [string]$craft.role
        } elseif ($areaMap.ContainsKey($intent)) {
          $areaMap[$intent]
        } else { "" }

        $resp = [PSCustomObject]@{
          answer      = $answer
          domainLabel = $domainLabel
          grammar     = $grammar
          writtenLang = $grammar.writtenLang
          safetyAlert = $safetyAlert
          cacheHit    = $cacheHit
        }
        $bytes = [System.Text.Encoding]::UTF8.GetBytes(($resp | ConvertTo-Json -Depth 6))
        Send-HttpResponse $stream 200 "OK" "application/json; charset=utf-8" $bytes
        continue
      }

      # Static Frontend UI Files
      $reqPath = $urlPath.TrimStart('/')
      if ([string]::IsNullOrWhiteSpace($reqPath)) { $reqPath = "index.html" }

      $filePath = Join-Path $Root ($reqPath -replace '/', '\')
      $fullRoot = [System.IO.Path]::GetFullPath($Root)
      $fullFile = [System.IO.Path]::GetFullPath($filePath)

      if (-not $fullFile.StartsWith($FullRoot) -or -not (Test-Path $fullFile -PathType Leaf)) {
        $notFound = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
        Send-HttpResponse $stream 404 "Not Found" "text/plain; charset=utf-8" $notFound
        continue
      }

      $ext = [System.IO.Path]::GetExtension($fullFile).ToLowerInvariant()
      $ctype = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
      $bytes = [System.IO.File]::ReadAllBytes($fullFile)
      Send-HttpResponse $stream 200 "OK" $ctype $bytes
    } catch {
      Write-Host "Request error at line $($_.InvocationInfo.ScriptLineNumber):" $_.Exception.Message -ForegroundColor Red
      Write-Host $_.ScriptStackTrace -ForegroundColor Yellow
      try {
        $errMsg = "$($_.Exception.Message) (line $($_.InvocationInfo.ScriptLineNumber))"
        $errBytes = [System.Text.Encoding]::UTF8.GetBytes("{`"error`":`"$($errMsg -replace '"','\"')`"}")
        Send-HttpResponse $stream 500 "Internal Server Error" "application/json; charset=utf-8" $errBytes
      } catch {}
    } finally {
      $client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
