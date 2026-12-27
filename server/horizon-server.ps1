# Beyond the Horizon Local Server (TcpListener) + Multi-Website & Google Collector
param(
  [int]$Port = 8080,
  [switch]$NoBrowser
)

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Root = Split-Path -Parent $PSScriptRoot
$Prefix = "http://localhost:$Port/"

$Listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$Listener.Start()

Write-Host "Beyond the Horizon Neon Studio running at $Prefix" -ForegroundColor Cyan
Write-Host "Multi-website collector active at ${Prefix}api/research" -ForegroundColor Green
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

function Get-QueryKeywords([string]$query) {
  $stop = @(
    "please","tell","me","give","make","suggest","discuss","about","what","how","why",
    "when","where","which","who","collaborate","with","my","your","our","their","for",
    "and","the","a","an","to","of","in","on","is","are","have","has","need","want",
    "act","as","compare","ideal","scenario","kya","hai","hain","mujhe","batao","kaise"
  )
  $tokens = ($query -replace "[^\p{L}\p{N}\s]", " ").Split(" ", [System.StringSplitOptions]::RemoveEmptyEntries)
  $kept = @($tokens | Where-Object { $_.Length -gt 2 -and ($stop -notcontains $_.ToLowerInvariant()) } | Select-Object -First 6)
  if ($kept.Count -eq 0) { return $query.Trim() }
  return ($kept -join " ")
}

function Invoke-WebResearch([string]$query, [string]$area) {
  $cleanQuery = $query.Trim()
  $keywords = Get-QueryKeywords $cleanQuery
  $searchTerm = if ($area -eq "politics") { "$keywords current politics" } elseif ($area -eq "health") { "$keywords medical guidance" } else { $keywords }
  $encoded = [System.Uri]::EscapeDataString($searchTerm)
  $encodedRaw = [System.Uri]::EscapeDataString($cleanQuery)

  $webResults = New-Object System.Collections.Generic.List[object]
  $wikiSummary = ""
  $headers = @{ "User-Agent" = "BeyondTheHorizonAgent/2.0 (Research Assistant)" }

  # 1. Wikipedia API
  try {
    $wikiSearchUrl = "https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=$encoded&srlimit=2&format=json"
    $wikiResp = Invoke-RestMethod -Uri $wikiSearchUrl -Headers $headers -TimeoutSec 4
    $hits = $wikiResp.query.search
    if ($hits -and $hits.Count - 0) { }
    if ($hits -and $hits.Count -gt 0) {
      $topTitle = $hits[0].title
      $sumUrl = "https://en.wikipedia.org/api/rest_v1/page/summary/$([System.Uri]::EscapeDataString($topTitle))"
      try {
        $sumResp = Invoke-RestMethod -Uri $sumUrl -Headers $headers -TimeoutSec 4
        if ($sumResp.extract) {
          $sentences = ($sumResp.extract -split "(?<=[.!?])\s+") | Select-Object -First 2
          $wikiSummary = ($sentences -join " ").Trim()
        }
      } catch {}

      foreach ($h in ($hits | Select-Object -First 2)) {
        $urlTitle = $h.title -replace " ", "_"
        $webResults.Add([PSCustomObject]@{
          title   = $h.title
          url     = "https://en.wikipedia.org/wiki/$([System.Uri]::EscapeDataString($urlTitle))"
          snippet = (Strip-Html $h.snippet)
          source  = "Wikipedia"
        })
      }
    }
  } catch {}

  # 2. DuckDuckGo Multi-Website Search
  try {
    $ddgUrl = "https://html.duckduckgo.com/html/?q=$encoded"
    $ddgHtml = (Invoke-WebRequest -Uri $ddgUrl -Headers $headers -TimeoutSec 5 -UseBasicParsing).Content
    $linkMatches = [regex]::Matches($ddgHtml, '<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)
    $snipMatches = [regex]::Matches($ddgHtml, '<a[^>]*class="result__snippet"[^>]*>(.*?)</a>', [System.Text.RegularExpressions.RegexOptions]::Singleline)

    $maxCount = [Math]::Min(3, $linkMatches.Count)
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
        $webResults.Add([PSCustomObject]@{
          title   = $title
          url     = $finalUrl
          snippet = $snippet
          source  = $hostName
        })
      }
    }
  } catch {}

  # 3. Google News RSS
  try {
    $gNewsUrl = "https://news.google.com/rss/search?q=$encoded&hl=en-PK&gl=PK&ceid=PK:en"
    $rssRaw = (Invoke-WebRequest -Uri $gNewsUrl -Headers $headers -TimeoutSec 4 -UseBasicParsing).Content
    [xml]$rssXml = $rssRaw
    $items = $rssXml.rss.channel.item | Select-Object -First 2
    foreach ($item in $items) {
      if ($item.title -and $item.link) {
        $pub = if ($item.source."#text") { $item.source."#text" } else { "Google News" }
        $webResults.Add([PSCustomObject]@{
          title   = [string]$item.title
          url     = [string]$item.link
          snippet = "Latest headline via $pub"
          source  = $pub
        })
      }
    }
  } catch {}

  $googleLinks = @(
    [PSCustomObject]@{ label = "Google Search"; url = "https://www.google.com/search?q=$encodedRaw"; primary = $true },
    [PSCustomObject]@{ label = "Google News"; url = "https://news.google.com/search?q=$encoded"; primary = $false },
    [PSCustomObject]@{ label = "Google Scholar"; url = "https://scholar.google.com/scholar?q=$encoded"; primary = $false }
  )

  return [PSCustomObject]@{
    query       = $cleanQuery
    keywords    = $keywords
    summary     = $wikiSummary
    webResults  = $webResults
    googleLinks = $googleLinks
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

      # Drain headers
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

      if (-not $fullFile.StartsWith($fullRoot) -or -not (Test-Path $fullFile -PathType Leaf)) {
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
