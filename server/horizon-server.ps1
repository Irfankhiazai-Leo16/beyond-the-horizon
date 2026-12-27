# Beyond the Horizon Local Server (TcpListener) + Multi-Source Universal Research Collector
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Split-Path -Parent $PSScriptRoot
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$Listener.Start()

Write-Host "Beyond the Horizon running at $Prefix" -ForegroundColor Cyan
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

function Strip-Html([string]$raw) {
  if ([string]::IsNullOrWhiteSpace($raw)) { return "" }
  $noTags = [regex]::Replace($raw, "<[^>]+>", " ")
  $decoded = [System.Net.WebUtility]::HtmlDecode($noTags)
  return ([regex]::Replace($decoded, "\s+", " ")).Trim()
}

# Bridge common Roman Urdu terms to English keywords so web search always succeeds
$RomanToEnglish = @{
  "bukhar" = "fever"; "dard" = "pain"; "ilaj" = "treatment"; "dawa" = "medicine";
  "sehat" = "health"; "bimari" = "disease"; "khansi" = "cough"; "zukam" = "cold";
  "pait" = "stomach"; "sar" = "headache"; "taleem" = "education"; "imtihan" = "exam";
  "nisab" = "syllabus"; "kitab" = "textbook"; "siyasat" = "politics"; "hakoomat" = "government";
  "maashiyat" = "economy"; "mehangai" = "inflation"; "rozgar" = "employment";
  "tareekh" = "history"; "paida" = "born"; "nafsiyat" = "psychology"; "zehni" = "mental health";
  "mustaqbil" = "future"; "karobar" = "business"; "jang" = "war"; "azadi" = "independence"
}

function Get-QueryIntent([string]$query, [string]$area) {
  $q = $query.ToLowerInvariant()
  if ($area -ne "all" -and -not [string]::IsNullOrWhiteSpace($area)) { return $area }

  if ($q -match "(symptom|fever|cough|pain|headache|chest|stomach|rash|dizzy|diabetes|blood pressure|treatment|medicine|doctor|bukhar|dard|ilaj|dawa|bimari)") {
    return "health"
  }
  if ($q -match "(syllabus|textbook|exam|test prep|quiz|mcq|make notes|short notes|study|imtihan|nisab|kitab|taleem)") {
    return "education"
  }
  if ($q -match "(stress|anxiety|depress|future career|mental|psycholog|need of the hour|pareshan|zehni|nafsiyat|mustaqbil)") {
    return "psychology"
  }
  if ($q -match "(political party|election|manifesto|neutral observer|parliament|siyasat|awam|hakoomat)") {
    return "politics"
  }
  if ($q -match "(latest|today|2026|news|current|economy|inflation|price|update|taza|maashiyat|mehangai)") {
    return "current_news"
  }
  if ($q -match "(when was|born|died|history of|who founded|who was|biography|origin of|kab paida|tareekh|history|author|writer)") {
    return "bio_history"
  }
  if ($q -match "(what is|define|meaning of|pronounce|phonology|explain|kya hai|matlab)") {
    return "concept_term"
  }
  if ($q -match "(how to|tips|guide|steps|plan|build|start|compare|difference|kaise|tareeqa)") {
    return "practical_howto"
  }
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

function Invoke-WebResearch([string]$query, [string]$area) {
  $cleanQuery = $query.Trim()
  $intent = Get-QueryIntent $cleanQuery $area
  $subject = Get-TopicSubject $cleanQuery
  $encodedSubject = [System.Uri]::EscapeDataString($subject)
  $encodedRaw = [System.Uri]::EscapeDataString($cleanQuery)

  $webResults = New-Object System.Collections.Generic.List[object]
  $wikiExtract = ""
  $wikiTitle = ""
  $wikiUrl = ""
  $pronunciation = ""
  $perspectives = New-Object System.Collections.Generic.List[object]

  $headers = @{ "User-Agent" = "BeyondTheHorizonAgent/2.2 (Research Assistant)" }

  # 1. Wikipedia Search + Full Intro Extract
  try {
    $wikiSearchUrl = "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=$encodedSubject&srlimit=3&format=json"
    $wikiResp = Invoke-RestMethod -Uri $wikiSearchUrl -Headers $headers -TimeoutSec 3
    $hits = $wikiResp.query.search
    if ($hits -and $hits.Count -gt 0) {
      $wikiTitle = $hits[0].title
      $urlTitle = $wikiTitle -replace " ", "_"
      $wikiUrl = "https://en.wikipedia.org/wiki/$([System.Uri]::EscapeDataString($urlTitle))"

      $extractUrl = "https://en.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&titles=$([System.Uri]::EscapeDataString($wikiTitle))&format=json"
      try {
        $extResp = Invoke-RestMethod -Uri $extractUrl -Headers $headers -TimeoutSec 3
        $pages = $extResp.query.pages
        foreach ($prop in $pages.PSObject.Properties) {
          if ($prop.Value.extract) {
            $rawExt = [string]$prop.Value.extract
            $sentences = ($rawExt -split "(?<=[.!?])\s+") | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -First 5
            $wikiExtract = ($sentences -join " ").Trim()
            break
          }
        }
      } catch {}

      $webResults.Add([PSCustomObject]@{
        title   = $wikiTitle
        url     = $wikiUrl
        snippet = $wikiExtract
        source  = "Wikipedia"
      })
    }
  } catch {}

  # 2. DuckDuckGo Instant Answer JSON API (fast structured knowledge & related topics)
  try {
    $ddgApiUrl = "https://api.duckduckgo.com/?q=$encodedSubject&format=json&no_html=1&skip_disambig=1"
    $ddgJson = Invoke-RestMethod -Uri $ddgApiUrl -Headers $headers -TimeoutSec 3
    if ($ddgJson) {
      if ([string]::IsNullOrWhiteSpace($wikiExtract) -and -not [string]::IsNullOrWhiteSpace($ddgJson.AbstractText)) {
        $wikiExtract = [string]$ddgJson.AbstractText
      }
      if (-not [string]::IsNullOrWhiteSpace($ddgJson.AbstractURL) -and -not [string]::IsNullOrWhiteSpace($ddgJson.AbstractSource)) {
        if ($ddgJson.AbstractURL -ne $wikiUrl) {
          $webResults.Add([PSCustomObject]@{
            title   = if ($ddgJson.Heading) { [string]$ddgJson.Heading } else { $subject }
            url     = [string]$ddgJson.AbstractURL
            snippet = [string]$ddgJson.AbstractText
            source  = [string]$ddgJson.AbstractSource
          })
        }
      }
      if ($ddgJson.RelatedTopics) {
        foreach ($rt in ($ddgJson.RelatedTopics | Select-Object -First 3)) {
          if ($rt.Text -and $rt.FirstURL -and $webResults.Count -lt 3) {
            $hostName = try { ([System.Uri]$rt.FirstURL).Host -replace "^www\.", "" } catch { "Web" }
            $webResults.Add([PSCustomObject]@{
              title   = ([string]$rt.Text).Split("-")[0].Trim()
              url     = [string]$rt.FirstURL
              snippet = [string]$rt.Text
              source  = $hostName
            })
          }
        }
      }
    }
  } catch {}

  # 3. Dictionary / Phonology IPA ONLY for short concept/term lookups
  if ($intent -eq "concept_term" -and ($subject.Split(' ').Count -le 2)) {
    try {
      $dictWord = [System.Uri]::EscapeDataString($subject.ToLowerInvariant())
      $dictResp = Invoke-RestMethod -Uri "https://api.dictionaryapi.dev/api/v2/entries/en/$dictWord" -Headers $headers -TimeoutSec 2
      if ($dictResp -and $dictResp.Count -gt 0) {
        $entry = $dictResp[0]
        if ($entry.phonetic) { $pronunciation = [string]$entry.phonetic }
        elseif ($entry.phonetics) {
          $p = $entry.phonetics | Where-Object { $_.text } | Select-Object -First 1
          if ($p) { $pronunciation = [string]$p.text }
        }
      }
    } catch {}
  }

  # 4. OpenLibrary Books / Authors lookup for bio_history & education perspectives
  if (($intent -eq "bio_history" -or $intent -eq "education") -and -not [string]::IsNullOrWhiteSpace($subject)) {
    try {
      $olUrl = "https://openlibrary.org/search.json?q=$encodedSubject&limit=2"
      $olResp = Invoke-RestMethod -Uri $olUrl -Headers $headers -TimeoutSec 3
      if ($olResp.docs) {
        foreach ($doc in ($olResp.docs | Select-Object -First 2)) {
          if ($doc.title -and $doc.key) {
            $author = if ($doc.author_name) { ($doc.author_name | Select-Object -First 1) } else { "Author" }
            $year = if ($doc.first_publish_year) { " ($($doc.first_publish_year))" } else { "" }
            $perspectives.Add([PSCustomObject]@{
              title   = "$($doc.title)$year"
              url     = "https://openlibrary.org$($doc.key)"
              snippet = "Notable work '$($doc.title)'$year by $author."
              source  = "OpenLibrary ($author)"
            })
          }
        }
      }
    } catch {}
  }

  # 5. DuckDuckGo HTML Multi-Website Search (if we still need up to 3 web sources)
  if ($webResults.Count -lt 3) {
    try {
      $ddgUrl = "https://html.duckduckgo.com/html/?q=$encodedSubject"
      $ddgHtml = (Invoke-WebRequest -Uri $ddgUrl -Headers $headers -TimeoutSec 3 -UseBasicParsing).Content
      $linkMatches = [regex]::Matches($ddgHtml, '<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
      $snipMatches = [regex]::Matches($ddgHtml, '<a[^>]*class="result__snippet"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)

      $maxCount = [Math]::Min(4, $linkMatches.Count)
      for ($i = 0; $i -lt $maxCount; $i++) {
        $rawHref = $linkMatches[$i].Groups[1].Value
        $title = Strip-Html $linkMatches[$i].Groups[2].Value
        $snippet = if ($i -lt $snipMatches.Count) { Strip-Html $snipMatches[$i].Groups[1].Value } else { "" }

        $finalUrl = $rawHref
        if ($rawHref -match "uddg=([^&]+)") {
          $finalUrl = [System.Uri]::UnescapeDataString($Matches[1])
        } elseif ($rawHref.StartsWith("//")) {
          $finalUrl = "https:$rawHref"
        }

        if ($finalUrl -match "^https?://" -and -not [string]::IsNullOrWhiteSpace($title)) {
          $hostName = ([System.Uri]$finalUrl).Host -replace "^www\.", ""
          if ($hostName -eq "en.wikipedia.org" -and $wikiUrl) { continue }
          $webResults.Add([PSCustomObject]@{
            title   = $title
            url     = $finalUrl
            snippet = $snippet
            source  = $hostName
          })
          if ($intent -eq "bio_history" -and $perspectives.Count -lt 2 -and $snippet.Length -gt 25) {
            $perspectives.Add([PSCustomObject]@{ title = $title; url = $finalUrl; snippet = $snippet; source = $hostName })
          }
        }
        if ($webResults.Count -ge 3) { break }
      }
    } catch {}
  }

  # 6. Google News ONLY when intent is current_news or politics
  if ($intent -eq "current_news" -or $intent -eq "politics") {
    try {
      $gNewsUrl = "https://news.google.com/rss/search?q=$encodedSubject&hl=en-PK&gl=PK&ceid=PK:en"
      $rssRaw = (Invoke-WebRequest -Uri $gNewsUrl -Headers $headers -TimeoutSec 2 -UseBasicParsing).Content
      [xml]$rssXml = $rssRaw
      $items = $rssXml.rss.channel.item | Select-Object -First 2
      foreach ($item in $items) {
        if ($item.title -and $item.link) {
          $pub = if ($item.source."#text") { $item.source."#text" } else { "News" }
          $webResults.Add([PSCustomObject]@{
            title   = [string]$item.title
            url     = [string]$item.link
            snippet = [string]$item.title
            source  = $pub
          })
        }
      }
    } catch {}
  }

  return [PSCustomObject]@{
    query         = $cleanQuery
    subject       = $subject
    intent        = $intent
    summary       = $wikiExtract
    pronunciation = $pronunciation
    webResults    = @($webResults | Select-Object -First 3)
    perspectives  = @($perspectives | Select-Object -First 2)
  }
}

function Send-HttpResponse([System.Net.Sockets.NetworkStream]$stream, [int]$code, [string]$statusText, [string]$contentType, [byte[]]$body) {
  $header = "HTTP/1.1 $code $statusText`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($body.Length -gt 0) {
    $stream.Write($body, 0, $body.Length)
  }
}

function Parse-QueryString([string]$qs) {
  $dict = @{}
  if ([string]::IsNullOrWhiteSpace($qs)) { return $dict }
  foreach ($pair in $qs.Split('&')) {
    $parts = $pair.Split('=', 2)
    $k = [System.Uri]::UnescapeDataString($parts[0].Replace('+', ' '))
    $v = if ($parts.Length -gt 1) { [System.Uri]::UnescapeDataString($parts[1].Replace('+', ' ')) } else { "" }
    $dict[$k] = $v
  }
  return $dict
}

try {
  while ($true) {
    $client = $Listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrWhiteSpace($requestLine)) {
        $client.Close()
        continue
      }

      while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }

      $tokens = $requestLine.Split(' ')
      $rawTarget = if ($tokens.Length -ge 2) { $tokens[1] } else { "/" }
      $splitIdx = $rawTarget.IndexOf('?')
      $urlPath = if ($splitIdx -ge 0) { $rawTarget.Substring(0, $splitIdx) } else { $rawTarget }
      $queryStr = if ($splitIdx -ge 0) { $rawTarget.Substring($splitIdx + 1) } else { "" }

      if ($urlPath -eq "/api/research") {
        $params = Parse-QueryString $queryStr
        $q = if ($params.ContainsKey("q") -and -not [string]::IsNullOrWhiteSpace($params["q"])) { $params["q"] } else { "current affairs" }
        $area = if ($params.ContainsKey("area") -and -not [string]::IsNullOrWhiteSpace($params["area"])) { $params["area"] } else { "all" }

        $payload = Invoke-WebResearch -query $q -area $area
        $json = $payload | ConvertTo-Json -Depth 5
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
        Send-HttpResponse $stream 200 "OK" "application/json; charset=utf-8" $bytes
        continue
      }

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
      # Ignore transient socket errors
    } finally {
      $client.Close()
    }
  }
} finally {
  $Listener.Stop()
}
