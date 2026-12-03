# Мини-сервер кабинета сотрудника 
param([int]$Port = 3001)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mime = @{
  '.html' = 'text/html; charset=utf-8'
  '.css'  = 'text/css; charset=utf-8'
  '.js'   = 'text/javascript; charset=utf-8'
  '.svg'  = 'image/svg+xml'
  '.png'  = 'image/png'
  '.ico'  = 'image/x-icon'
  '.woff2' = 'font/woff2'
}

$allowedPages = @('index.html', 'cabinet.html', 'support.html')

function Get-SecurityHeaders {
  return @(
    'X-Content-Type-Options: nosniff',
    'X-Frame-Options: DENY',
    'Referrer-Policy: no-referrer',
    'Permissions-Policy: geolocation=(), microphone=(), camera=()',
    'Cross-Origin-Opener-Policy: same-origin',
    'Cross-Origin-Resource-Policy: same-origin',
    'X-Permitted-Cross-Domain-Policies: none',
    "Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
  ) -join "`r`n"
}

function Send-Response {
  param(
    [System.IO.Stream]$Stream,
    [int]$Status,
    [string]$Reason,
    [string]$ContentType,
    [byte[]]$Body,
    [bool]$HeadOnly
  )

  $headers = "HTTP/1.1 $Status $Reason`r`n" +
    "Content-Type: $ContentType`r`n" +
    "Content-Length: $($Body.Length)`r`n" +
    "Cache-Control: no-cache`r`n" +
    "Connection: close`r`n" +
    (Get-SecurityHeaders) + "`r`n`r`n"

  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headers)
  $Stream.Write($headerBytes, 0, $headerBytes.Length)
  if (-not $HeadOnly -and $Body.Length -gt 0) {
    $Stream.Write($Body, 0, $Body.Length)
  }
  $Stream.Flush()
}

function Send-Text {
  param([System.IO.Stream]$Stream, [int]$Status, [string]$Reason, [string]$Text, [bool]$HeadOnly)
  $body = [System.Text.Encoding]::UTF8.GetBytes($Text)
  Send-Response -Stream $Stream -Status $Status -Reason $Reason -ContentType 'text/plain; charset=utf-8' -Body $body -HeadOnly ([bool]$HeadOnly)
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
try {
  $listener.Start()
} catch {
  Write-Host "Не удалось занять порт $Port. Возможно, сервер уже запущен."
  Start-Sleep -Seconds 5
  exit 1
}

Write-Host "Кабинет сотрудника: http://127.0.0.1:$Port"
Write-Host "Сервер на PowerShell, Node.js не требуется."

while ($true) {
  $client = $null
  try {
    $client = $listener.AcceptTcpClient()
    $client.ReceiveTimeout = 5000
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)

    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }

    while ($true) {
      $line = $reader.ReadLine()
      if ($null -eq $line -or $line -eq '') { break }
    }

    $parts = $requestLine -split ' '
    if ($parts.Count -lt 2) {
      Send-Text -Stream $stream -Status 400 -Reason 'Bad Request' -Text 'Некорректный запрос' -HeadOnly $false
      continue
    }

    $method = $parts[0].ToUpperInvariant()
    $target = $parts[1]
    $headOnly = $method -eq 'HEAD'

    if ($method -ne 'GET' -and $method -ne 'HEAD') {
      Send-Text -Stream $stream -Status 405 -Reason 'Method Not Allowed' -Text 'Метод не поддерживается' -HeadOnly $headOnly
      continue
    }

    $path = ($target -split '\?')[0]
    try {
      $path = [System.Uri]::UnescapeDataString($path)
    } catch {
      Send-Text -Stream $stream -Status 400 -Reason 'Bad Request' -Text 'Некорректный путь' -HeadOnly $headOnly
      continue
    }

    if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }
    if ($path.Contains('..') -or $path -match "`0") {
      Send-Text -Stream $stream -Status 400 -Reason 'Bad Request' -Text 'Некорректный путь' -HeadOnly $headOnly
      continue
    }

    $rel = $path.TrimStart('/')
    $isAllowed = ($allowedPages -contains $rel) -or
      $rel.StartsWith('assets/') -or
      $rel.StartsWith('bootstrap/css/')

    if (-not $isAllowed) {
      Send-Text -Stream $stream -Status 404 -Reason 'Not Found' -Text 'Страница не найдена' -HeadOnly $headOnly
      continue
    }

    $ext = [System.IO.Path]::GetExtension($rel).ToLowerInvariant()
    if (-not $mime.ContainsKey($ext)) {
      Send-Text -Stream $stream -Status 404 -Reason 'Not Found' -Text 'Страница не найдена' -HeadOnly $headOnly
      continue
    }

    $full = Join-Path $root $rel
    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) {
      Send-Text -Stream $stream -Status 404 -Reason 'Not Found' -Text 'Страница не найдена' -HeadOnly $headOnly
      continue
    }

    $body = [System.IO.File]::ReadAllBytes($full)
    Send-Response -Stream $stream -Status 200 -Reason 'OK' -ContentType $mime[$ext] -Body $body -HeadOnly $headOnly
  } catch {
    # один сбойный запрос не должен останавливать сервер
    Write-Host ("Ошибка запроса: " + $_.Exception.Message)
  } finally {
    if ($client) { $client.Close() }
  }
}

