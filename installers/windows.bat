<# :
@echo off
setlocal
title Lead Intel Installer
set "LEADINTEL_INSTALLER=%~f0"
set "LEADINTEL_MODE=%~1"
powershell -NoProfile -ExecutionPolicy Bypass -Command "& ([ScriptBlock]::Create([IO.File]::ReadAllText($env:LEADINTEL_INSTALLER)))"
set "EC=%ERRORLEVEL%"
echo.
if not "%EC%"=="0" echo Setup did not finish (error %EC%). Fix the problem shown above and run this file again.
pause
exit /b %EC%
#>

# ---------------------------------------------------------------------------
# Lead Intel installer for Windows 10/11.
# This file is both a batch file and a PowerShell script: the batch part above
# starts PowerShell, which runs everything below. Nothing needs admin rights.
#
# What it does:
#   - downloads a private copy of Node.js into %USERPROFILE%\LeadIntel\runtime
#   - downloads Lead Intel from GitHub into %USERPROFILE%\LeadIntel\app
#   - asks for your AI API key and checks that it works
#   - installs dependencies, creates the database, builds the app
#   - creates shortcuts
# Run it again (or use "Update Lead Intel") to update. Your data is kept.
#
# Unattended install: set LEADINTEL_NONINTERACTIVE=1 and optionally
# LEADINTEL_LLM_BASE_URL / LEADINTEL_LLM_API_KEY / LEADINTEL_LLM_MODEL.
# Every question then takes its default; LEADINTEL_NO_SHORTCUTS=1 skips shortcuts.
# ---------------------------------------------------------------------------

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Tier    = '__LEADINTEL_TIER__'
$Repo    = '__LEADINTEL_REPO__'
$Ref     = '__LEADINTEL_REF__'
$Site    = '__LEADINTEL_SITE__'
$Mode    = "$env:LEADINTEL_MODE".Trim().ToLower()
$Unattended  = ($env:LEADINTEL_NONINTERACTIVE -eq '1')
$NoShortcuts = ($env:LEADINTEL_NO_SHORTCUTS -eq '1')
$HasUpdater   = ($Tier -eq 'pro' -or $Tier -eq 'agency')
$HasAgencyKit = ($Tier -eq 'agency')

$Home_   = if ($env:LEADINTEL_HOME) { $env:LEADINTEL_HOME } else { Join-Path $env:USERPROFILE 'LeadIntel' }
$Runtime = Join-Path $Home_ 'runtime'
$App     = Join-Path $Home_ 'app'
$Backups = Join-Path $Home_ 'backups'
$Tmp     = Join-Path $Home_ 'tmp'

function Say([string]$m)  { Write-Host $m }
function Step([string]$m) { Write-Host ''; Write-Host "==> $m" -ForegroundColor Cyan }
function Ok([string]$m)   { Write-Host "    $m" -ForegroundColor Green }
function Warn([string]$m) { Write-Host "    $m" -ForegroundColor Yellow }
function Die([string]$m)  { Write-Host ''; Write-Host "ERROR: $m" -ForegroundColor Red; exit 1 }

function Ask([string]$q, [string]$default) {
  $suffix = if ($default) { " [$default]" } else { '' }
  if ($Unattended) { Say "$q$suffix -> $default"; return $default }
  $a = Read-Host "$q$suffix"
  if ([string]::IsNullOrWhiteSpace($a)) { return $default }
  return $a.Trim()
}

function AskYesNo([string]$q, [bool]$default) {
  $hint = if ($default) { 'Y/n' } else { 'y/N' }
  if ($Unattended) { Say "$q ($hint) -> $default"; return $default }
  while ($true) {
    $a = Read-Host "$q ($hint)"
    if ([string]::IsNullOrWhiteSpace($a)) { return $default }
    switch -Regex ($a.Trim()) { '^(y|yes)$' { return $true } '^(n|no)$' { return $false } }
  }
}

function AskSecret([string]$q) {
  $sec = Read-Host $q -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)
  try { return ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)).Trim() }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

function Download([string]$url, [string]$dest) {
  for ($i = 1; $i -le 3; $i++) {
    try { Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing; return }
    catch { if ($i -eq 3) { Die "Could not download $url`n       $($_.Exception.Message)`n       Check your internet connection and try again." }; Start-Sleep -Seconds 3 }
  }
}

# Windows 10 1803+ ships tar.exe, which unpacks zips far faster than Expand-Archive.
function Expand-Zip([string]$zip, [string]$dest) {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  $tar = Join-Path $env:SystemRoot 'System32\tar.exe'
  if (Test-Path -LiteralPath $tar) {
    & $tar -xf $zip -C $dest
    if ($LASTEXITCODE -eq 0) { return }
    Remove-Item -LiteralPath $dest -Recurse -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
  }
  Expand-Archive -LiteralPath $zip -DestinationPath $dest -Force
}

function EnvQuote([string]$v) {
  if ($v -match '["\r\n]') { Die 'Values cannot contain quotes or line breaks.' }
  return '"' + $v + '"'
}

# Set KEY="value" in a .env file, adding the line if the key is missing.
function Set-EnvValue([string]$file, [string]$key, [string]$value) {
  $lines = @()
  if (Test-Path -LiteralPath $file) { $lines = @(Get-Content -LiteralPath $file -Encoding UTF8) }
  $line = "$key=$(EnvQuote $value)"
  $found = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match "^\s*$([regex]::Escape($key))\s*=") { $lines[$i] = $line; $found = $true }
  }
  if (-not $found) { $lines += $line }
  $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
  [IO.File]::WriteAllLines($file, [string[]]$lines, $utf8NoBom)
}

function Get-EnvValue([string]$file, [string]$key) {
  if (-not (Test-Path -LiteralPath $file)) { return '' }
  foreach ($l in Get-Content -LiteralPath $file -Encoding UTF8) {
    if ($l -match "^\s*$([regex]::Escape($key))\s*=\s*(.*)$") { return $matches[1].Trim().Trim('"') }
  }
  return ''
}

function Run-Node([string[]]$nodeArgs) {
  & $script:NodeExe @nodeArgs
  if ($LASTEXITCODE -ne 0) { Die "Command failed: node $($nodeArgs -join ' ')`n       Details are above and in $App\data\logs\app.log" }
}

# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '  Lead Intel installer' -ForegroundColor White
Write-Host "  Plan: $Tier    Install folder: $Home_"
Write-Host ''

if ($Tier -like '__*' -or $Repo -like '__*') { Die 'This installer file is incomplete. Download it again from your purchase page.' }
if ($Mode -eq 'update' -and -not $HasUpdater) { Die 'One-click updates are part of the Pro and Agency plans.' }
if (-not [Environment]::Is64BitOperatingSystem) { Die 'Lead Intel needs 64-bit Windows.' }

$isUpdate = Test-Path -LiteralPath (Join-Path $App '.env')
if ($isUpdate) { Say 'An existing installation was found. It will be updated; your settings and data are kept.' }

New-Item -ItemType Directory -Force -Path $Home_, $Runtime, $Backups, $Tmp | Out-Null

# --- 1. Node.js runtime (private copy, no admin, does not touch your PATH) ---
Step 'Setting up Node.js'
$arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
$script:NodeExe = Join-Path $Runtime 'node\node.exe'
$needNode = $true
if (Test-Path -LiteralPath $script:NodeExe) {
  $v = (& $script:NodeExe -v) 2>$null
  if ($v -match '^v(\d+)\.(\d+)') {
    $maj = [int]$matches[1]; $min = [int]$matches[2]
    if ($maj -gt 20 -or ($maj -eq 20 -and $min -ge 9)) { $needNode = $false; Ok "Node.js $v already set up" }
  }
}
if ($needNode) {
  try { $index = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -UseBasicParsing }
  catch { Die "Could not reach nodejs.org: $($_.Exception.Message)" }
  $rel = $index | Where-Object { $_.lts -and $_.files -contains "win-$arch-zip" } | Select-Object -First 1
  if (-not $rel) { Die 'Could not find a Node.js LTS build for this PC.' }
  $ver = $rel.version
  $zip = Join-Path $Tmp 'node.zip'
  Say "    Downloading Node.js $ver ($arch)..."
  Download "https://nodejs.org/dist/$ver/node-$ver-win-$arch.zip" $zip
  $nodeDir = Join-Path $Runtime 'node'
  if (Test-Path -LiteralPath $nodeDir) { Remove-Item -LiteralPath $nodeDir -Recurse -Force }
  $ex = Join-Path $Tmp 'node-extract'
  if (Test-Path -LiteralPath $ex) { Remove-Item -LiteralPath $ex -Recurse -Force }
  Expand-Zip $zip $ex
  $inner = Get-ChildItem -LiteralPath $ex -Directory | Select-Object -First 1
  Move-Item -LiteralPath $inner.FullName -Destination $nodeDir
  Remove-Item -LiteralPath $zip, $ex -Recurse -Force
  if (-not (Test-Path -LiteralPath $script:NodeExe)) { Die 'Node.js download looks broken. Run the installer again.' }
  Ok "Node.js $ver ready"
}
$env:Path = (Split-Path $script:NodeExe) + ';' + $env:Path

# --- 2. Download Lead Intel ---------------------------------------------------
Step 'Downloading Lead Intel'
$srcZip = Join-Path $Tmp 'source.zip'
if ($env:LEADINTEL_SOURCE_ZIP) { Copy-Item -LiteralPath $env:LEADINTEL_SOURCE_ZIP -Destination $srcZip -Force }
else { Download "https://github.com/$Repo/archive/refs/heads/$Ref.zip" $srcZip }
$srcEx = Join-Path $Tmp 'source-extract'
if (Test-Path -LiteralPath $srcEx) { Remove-Item -LiteralPath $srcEx -Recurse -Force }
Expand-Zip $srcZip $srcEx
$srcRoot = Get-ChildItem -LiteralPath $srcEx -Directory | Select-Object -First 1
if (-not $srcRoot -or -not (Test-Path -LiteralPath (Join-Path $srcRoot.FullName 'scripts\launch.mjs'))) { Die 'The downloaded Lead Intel package is not valid.' }
Ok 'Downloaded'

# Stop a running copy before replacing files.
$lock = Join-Path $App 'data\launcher.lock'
if (Test-Path -LiteralPath $lock) {
  try {
    $pidOld = (Get-Content -LiteralPath $lock -Raw | ConvertFrom-Json).pid
    if ($pidOld -and (Get-Process -Id $pidOld -ErrorAction SilentlyContinue)) {
      Warn 'Lead Intel is running. Close its window, then press Enter.'
      if (-not $Unattended) { Read-Host | Out-Null }
      if (Get-Process -Id $pidOld -ErrorAction SilentlyContinue) { & taskkill /F /T /PID $pidOld | Out-Null }
    }
  } catch {}
}

$newApp = $srcRoot.FullName
if ($isUpdate) {
  Step 'Backing up your data'
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $bk = Join-Path $Backups $stamp
  New-Item -ItemType Directory -Force -Path $bk | Out-Null
  Copy-Item -LiteralPath (Join-Path $App '.env') -Destination $bk
  $dbDir = Join-Path $App 'prisma\prisma'
  if (Test-Path -LiteralPath $dbDir) {
    New-Item -ItemType Directory -Force -Path (Join-Path $bk 'database') | Out-Null
    Copy-Item -Path (Join-Path $dbDir '*') -Destination (Join-Path $bk 'database') -Recurse -Force
  }
  Ok "Backup saved to $bk"

  # Carry settings, database and generated files into the new version.
  Copy-Item -LiteralPath (Join-Path $App '.env') -Destination $newApp -Force
  if (Test-Path -LiteralPath $dbDir) {
    $to = Join-Path $newApp 'prisma\prisma'
    New-Item -ItemType Directory -Force -Path $to | Out-Null
    Copy-Item -Path (Join-Path $dbDir '*') -Destination $to -Recurse -Force
  }
  $dataDir = Join-Path $App 'data'
  if (Test-Path -LiteralPath $dataDir) {
    $to = Join-Path $newApp 'data'
    New-Item -ItemType Directory -Force -Path $to | Out-Null
    Copy-Item -Path (Join-Path $dataDir '*') -Destination $to -Recurse -Force
  }
}

$oldApp = Join-Path $Home_ 'app.old'
if (Test-Path -LiteralPath $oldApp) { Remove-Item -LiteralPath $oldApp -Recurse -Force }
if (Test-Path -LiteralPath $App) { Rename-Item -LiteralPath $App -NewName 'app.old' }
Move-Item -LiteralPath $newApp -Destination $App
Remove-Item -LiteralPath $srcZip, $srcEx -Recurse -Force -ErrorAction SilentlyContinue

$envFile = Join-Path $App '.env'
if (-not (Test-Path -LiteralPath $envFile)) { Copy-Item -LiteralPath (Join-Path $App '.env.example') -Destination $envFile }

# --- 3. AI API key ------------------------------------------------------------
function Test-Llm([string]$base, [string]$key, [string]$model) {
  $body = @{ model = $model; messages = @(@{ role = 'user'; content = 'Reply with OK' }) } | ConvertTo-Json -Depth 5
  try {
    Invoke-RestMethod -Method Post -Uri ($base.TrimEnd('/') + '/chat/completions') -Headers @{ Authorization = "Bearer $key" } -ContentType 'application/json' -Body $body -TimeoutSec 60 | Out-Null
    return $null
  } catch {
    $msg = $_.ErrorDetails.Message
    if (-not $msg) { $msg = $_.Exception.Message }
    return $msg
  }
}

function Show-Models([string]$base, [string]$key) {
  try {
    $r = Invoke-RestMethod -Uri ($base.TrimEnd('/') + '/models') -Headers @{ Authorization = "Bearer $key" } -TimeoutSec 30
    $ids = @($r.data | ForEach-Object { $_.id } | Sort-Object)
    if ($ids.Count -gt 0) {
      Say '    Models this key can use (first 30):'
      $ids | Select-Object -First 30 | ForEach-Object { Say "      $_" }
    }
  } catch {}
}

$skipKey = $isUpdate -and (Get-EnvValue $envFile 'LLM_API_KEY')
if (-not $skipKey -and $Unattended) {
  Step 'Connect your AI API key'
  if ($env:LEADINTEL_LLM_API_KEY) {
    $base = if ($env:LEADINTEL_LLM_BASE_URL) { $env:LEADINTEL_LLM_BASE_URL } else { 'https://api.openai.com/v1' }
    $model = if ($env:LEADINTEL_LLM_MODEL) { $env:LEADINTEL_LLM_MODEL } else { 'gpt-4o-mini' }
    $err = Test-Llm $base $env:LEADINTEL_LLM_API_KEY $model
    if ($err) { Die "The API key test failed: $err" }
    Set-EnvValue $envFile 'LLM_BASE_URL' $base
    Set-EnvValue $envFile 'LLM_API_KEY' $env:LEADINTEL_LLM_API_KEY
    Set-EnvValue $envFile 'LLM_MODEL' $model
    Ok 'Key works and is saved.'
  } else { Warn 'No LEADINTEL_LLM_API_KEY given; AI features stay off.' }
} elseif (-not $skipKey) {
  Step 'Connect your AI API key'
  Say '    Lead Intel uses your own key for AI outreach drafts and demo websites.'
  Say '    Your key is stored only on this PC, in app\.env.'
  Say ''
  Say '    1) OpenAI          (platform.openai.com/api-keys)'
  Say '    2) OpenRouter      (openrouter.ai/keys)'
  Say '    3) Google Gemini   (aistudio.google.com/apikey)'
  Say '    4) Other OpenAI-compatible API'
  $done = $false
  while (-not $done) {
    $choice = Ask '    Choose a provider' '1'
    $base = ''; $defModel = ''
    if ($choice -eq '1') { $base = 'https://api.openai.com/v1'; $defModel = 'gpt-4o-mini' }
    elseif ($choice -eq '2') { $base = 'https://openrouter.ai/api/v1'; $defModel = 'openai/gpt-4o-mini' }
    elseif ($choice -eq '3') { $base = 'https://generativelanguage.googleapis.com/v1beta/openai'; $defModel = 'gemini-2.5-flash' }
    elseif ($choice -eq '4') { $base = Ask '    API base URL (for example https://host/v1)' '' }
    else { Warn 'Type 1, 2, 3 or 4.'; continue }
    if (-not $base) { Warn 'A base URL is required.'; continue }
    $key = AskSecret '    Paste your API key (hidden)'
    if (-not $key) { Warn 'No key entered.'; continue }
    $model = Ask '    Model' $defModel
    if (-not $model) { Warn 'A model name is required.'; continue }
    Say '    Testing the key...'
    $err = Test-Llm $base $key $model
    if (-not $err) {
      Set-EnvValue $envFile 'LLM_BASE_URL' $base
      Set-EnvValue $envFile 'LLM_API_KEY' $key
      Set-EnvValue $envFile 'LLM_MODEL' $model
      Ok 'Key works and is saved.'
      $done = $true
    } else {
      Warn "The test failed: $err"
      Show-Models $base $key
      if (-not (AskYesNo '    Try again?' $true)) {
        Warn 'Skipped. AI features stay off until you set LLM_API_KEY in app\.env and restart Lead Intel.'
        $done = $true
      }
    }
  }
}

# --- 4. Browser for scraping ----------------------------------------------------
Step 'Finding a browser for scraping'
$chrome = @(
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
$edge = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
$channel = $null
if ($chrome) { $channel = 'chrome'; Ok 'Using Google Chrome' }
elseif ($edge) { $channel = 'msedge'; Ok 'Using Microsoft Edge' }
else { $channel = ''; Say '    No Chrome or Edge found; a private Chromium will be downloaded.' }
Set-EnvValue $envFile 'SCRAPER_CHANNEL' $channel

# --- 5. Agency kit: demo-site publishing ---------------------------------------
if ($HasAgencyKit -and -not $isUpdate) {
  Step 'Demo-site publishing (optional)'
  Say '    Generated demo websites can be pushed to your own GitHub repo and served'
  Say '    from a static host (GitHub Pages, Vercel, Netlify...). Needs Git installed'
  Say '    and signed in to GitHub on this PC. You can skip this and keep demos local.'
  if (AskYesNo '    Set it up now?' $false) {
    $git = Get-Command git -ErrorAction SilentlyContinue
    if (-not $git) { Warn 'Git is not installed (git-scm.com). Skipping; you can set it up later in app\.env.' }
    else {
      $repoUrl = Ask '    Your demo repo URL (https://github.com/you/demo-sites.git)' ''
      $pub = Ask '    Public URL where that repo is served (https://...)' ''
      $pin = Ask '    PIN for the demo portal page' ''
      if ($repoUrl -and $pub -and $pin) {
        Set-EnvValue $envFile 'GITHUB_DEMO_REPO_URL' $repoUrl
        Set-EnvValue $envFile 'DEMO_SITES_BASE_URL' $pub
        Set-EnvValue $envFile 'DEMO_PORTAL_PASSWORD' $pin
        Ok 'Demo publishing configured.'
      } else { Warn 'Missing values; skipped.' }
    }
  }
}

# --- 6. Install, database, build -------------------------------------------------
Step 'Installing (this takes a few minutes the first time)'
Push-Location -LiteralPath $App
try {
  Run-Node @('scripts\launch.mjs', '--prepare')
  if ($channel -eq '') {
    Say '    Downloading Chromium for scraping...'
    Run-Node @('node_modules\playwright\cli.js', 'install', 'chromium')
  }
} finally { Pop-Location }
if (Test-Path -LiteralPath $oldApp) { Remove-Item -LiteralPath $oldApp -Recurse -Force -ErrorAction SilentlyContinue }
Ok 'Installed'

# --- 7. Shortcuts ----------------------------------------------------------------
Step 'Creating shortcuts'
$startCmd = Join-Path $Home_ 'Start Lead Intel.cmd'
$startLines = @(
  '@echo off',
  'title Lead Intel',
  'cd /d "%~dp0app"',
  '"%~dp0runtime\node\node.exe" scripts\launch.mjs %*',
  'if errorlevel 1 pause'
)
[IO.File]::WriteAllLines($startCmd, [string[]]$startLines, (New-Object System.Text.ASCIIEncoding))

# Keep a copy of this installer for updates and repairs.
Copy-Item -LiteralPath $env:LEADINTEL_INSTALLER -Destination (Join-Path $Home_ 'installer.bat') -Force -ErrorAction SilentlyContinue

if ($NoShortcuts) { Ok "Skipped (LEADINTEL_NO_SHORTCUTS). Start with: $startCmd" } else {
$shell = New-Object -ComObject WScript.Shell
function New-Shortcut([string]$path, [string]$target, [string]$args_, [int]$style, [string]$desc) {
  $lnk = $shell.CreateShortcut($path)
  $lnk.TargetPath = $target
  $lnk.Arguments = $args_
  $lnk.WorkingDirectory = $Home_
  $lnk.WindowStyle = $style
  $lnk.Description = $desc
  $lnk.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
  $lnk.Save()
}
$desktop = [Environment]::GetFolderPath('Desktop')
$programs = Join-Path ([Environment]::GetFolderPath('Programs')) 'Lead Intel'
New-Item -ItemType Directory -Force -Path $programs | Out-Null
foreach ($dir in @($desktop, $programs)) {
  New-Shortcut (Join-Path $dir 'Lead Intel.lnk') $startCmd '' 1 'Start Lead Intel'
}
if ($HasUpdater) {
  $updCmd = Join-Path $Home_ 'Update Lead Intel.cmd'
  [IO.File]::WriteAllLines($updCmd, [string[]]@('@echo off', 'call "%~dp0installer.bat" update'), (New-Object System.Text.ASCIIEncoding))
  New-Shortcut (Join-Path $programs 'Update Lead Intel.lnk') $updCmd '' 1 'Update Lead Intel (keeps your data)'
  New-Shortcut (Join-Path $desktop 'Update Lead Intel.lnk') $updCmd '' 1 'Update Lead Intel (keeps your data)'
}
New-Shortcut (Join-Path $programs 'Lead Intel folder.lnk') $Home_ '' 1 'Lead Intel files'
Ok 'Desktop and Start menu shortcuts created'

if ($HasAgencyKit) {
  $startup = [Environment]::GetFolderPath('Startup')
  $autoLnk = Join-Path $startup 'Lead Intel.lnk'
  if (Test-Path -LiteralPath $autoLnk) { Ok 'Starts automatically when you sign in' }
  elseif ($Mode -ne 'update' -and (AskYesNo '    Start Lead Intel automatically when you sign in to Windows?' $true)) {
    New-Shortcut $autoLnk $startCmd '--no-open' 7 'Start Lead Intel in the background'
    Ok 'Will start automatically (minimized) when you sign in'
  }
}
}

# --- Done ----------------------------------------------------------------------
Write-Host ''
Write-Host '  Lead Intel is installed.' -ForegroundColor Green
Say "  Start it any time with the 'Lead Intel' shortcut on your desktop."
Say "  Settings: $envFile"
if ($HasUpdater) { Say "  Update later with the 'Update Lead Intel' shortcut." }
Write-Host ''
if (-not $Unattended -and (AskYesNo 'Start Lead Intel now?' $true)) {
  Start-Process -FilePath $startCmd -WorkingDirectory $Home_
}
exit 0
