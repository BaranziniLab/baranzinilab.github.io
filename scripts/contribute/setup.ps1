<#
Set up a Windows computer to work on the Baranzini Lab website.

  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\contribute\setup.ps1 -Check
      report what is present and what is missing; change nothing
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\contribute\setup.ps1
      show what it will install, ask, then install it
  powershell -NoProfile -ExecutionPolicy Bypass -File scripts\contribute\setup.ps1 -Yes
      install without asking (for an agent, after the person agreed)

  -WithImages   also install ImageMagick (to prepare pictures)
  -WithPython   also install Python 3 (to add publications)

Installs Git, the GitHub CLI (gh) and Node.js 22 with winget (the Windows Package Manager). Inside a
copy of the website it then installs the project packages (npm ci) and, when Google Chrome is
missing, Playwright's Chromium for the QA checks. Anything already present is left alone, so it is
safe to run again. Windows may ask "Do you want to allow this app to make changes to your device?"
during an install: the person clicks Yes.

macOS and Linux: use scripts/contribute/setup.sh.
#>
[CmdletBinding()]
param(
  [switch]$Check,
  [switch]$Yes,
  [switch]$WithImages,
  [switch]$WithPython,
  [switch]$Help
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

if ($Help) {
  $lines = @(Get-Content -LiteralPath $PSCommandPath)
  $end = [Array]::IndexOf($lines, '#>')
  if ($end -gt 1) { $lines[1..($end - 1)] | ForEach-Object { Write-Host $_ } }
  exit 0
}

# ------------------------------------------------------------------ helpers
function Update-SessionPath {
  # winget installs change the PATH for new terminals; add the new folders to this one too. Folders
  # already on this window's PATH stay where they are (including ones added only for this session);
  # the new ones go first, so a tool installed just now is the one found.
  $current = @($env:Path -split ';' | Where-Object { $_ })
  $saved = @(([Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')) -split ';' | Where-Object { $_ })
  $new = @($saved | Where-Object { $current -notcontains $_ } | Select-Object -Unique)
  if ($new.Count -gt 0) { $env:Path = (@($new) + @($current)) -join ';' }
}

function Test-Command([string]$Name) {
  return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

# Run a native command and return its first output line, or $null. Never throws.
function Invoke-Quiet([string]$Command, [string[]]$Arguments) {
  $ErrorActionPreference = 'Continue'
  try {
    $out = & $Command @Arguments 2>$null
    if ($LASTEXITCODE -ne 0) { return $null }
    $first = @($out) | Select-Object -First 1
    if ($null -eq $first) { return '' }
    return ([string]$first).Trim()
  } catch {
    return $null
  }
}

function Write-Row([string]$Status, [string]$Label, [string]$Detail) {
  Write-Host ('  {0,-9} {1,-26} {2}' -f $Status, $Label, $Detail)
}

# The site's build tool (Vite 8) needs Node.js ^20.19 or >=22.12 (newer versions such as 24 or 26 work
# too); the deploy uses 22.
function Test-NodeVersion([string]$Version) {
  if (-not $Version) { return $false }
  $parts = $Version.TrimStart('v').Split('.')
  if ($parts.Count -lt 2) { return $false }
  $major = 0; $minor = 0
  if (-not [int]::TryParse($parts[0], [ref]$major)) { return $false }
  if (-not [int]::TryParse($parts[1], [ref]$minor)) { return $false }
  return ($major -gt 22) -or ($major -eq 22 -and $minor -ge 12) -or ($major -eq 20 -and $minor -ge 19)
}

function Get-NodeVersion {
  if (-not (Test-Command 'node')) { return $null }
  return (Invoke-Quiet 'node' @('--version'))
}

# Where Playwright's channel "chrome" looks for Google Chrome.
function Test-Chrome {
  $roots = @($env:LOCALAPPDATA, $env:ProgramFiles, ${env:ProgramFiles(x86)}) | Where-Object { $_ }
  foreach ($root in $roots) {
    if (Test-Path (Join-Path $root 'Google\Chrome\Application\chrome.exe')) { return $true }
  }
  return $false
}

function Get-PythonVersion {
  if (Test-Command 'py') {
    $v = Invoke-Quiet 'py' @('-3', '--version')
    if ($v) { return $v }
  }
  # Skip the Microsoft Store placeholder in WindowsApps, which only opens the Store.
  $cmd = Get-Command python -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($cmd -and ($cmd.Path -notlike '*\WindowsApps\*')) { return (Invoke-Quiet 'python' @('--version')) }
  return $null
}

function Test-Repo([string]$Dir) {
  if (-not $Dir) { return $false }
  $pkg = Join-Path $Dir 'package.json'
  if (-not (Test-Path $pkg)) { return $false }
  return [bool](Select-String -LiteralPath $pkg -Pattern '"name": "baranzini-lab-website"' -SimpleMatch -Quiet)
}

$Repo = $null
$candidate = $null
try { $candidate = (Resolve-Path (Join-Path $PSScriptRoot '..\..') -ErrorAction Stop).Path } catch { $candidate = $null }
if (Test-Repo $candidate) {
  $Repo = $candidate
} elseif (Test-Repo (Get-Location).Path) {
  $Repo = (Get-Location).Path
}

function Test-Packages {
  if (-not $Repo) { return $false }
  $installed = Join-Path $Repo 'node_modules\.package-lock.json'
  $lock = Join-Path $Repo 'package-lock.json'
  if (-not (Test-Path $installed)) { return $false }
  if (-not (Test-Path $lock)) { return $true }
  return ((Get-Item $installed).LastWriteTimeUtc -ge (Get-Item $lock).LastWriteTimeUtc)
}

function Test-Chromium {
  if (-not (Test-Packages)) { return $false }
  $ErrorActionPreference = 'Continue'
  Push-Location $Repo
  try {
    & node -e "const {chromium}=require('playwright');process.exit(require('fs').existsSync(chromium.executablePath())?0:1)" 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  } finally {
    Pop-Location
  }
}

$Hints = @{
  winget   = 'install "App Installer" from the Microsoft Store (or https://aka.ms/getwinget), then run this again'
  git      = 'winget install --id Git.Git -e --source winget'
  gh       = 'winget install --id GitHub.cli -e --source winget'
  node     = 'winget install --id OpenJS.NodeJS.22 -e --source winget'
  python   = 'winget install --id Python.Python.3.13 -e --source winget'
  magick   = 'winget install --id ImageMagick.ImageMagick -e --source winget'
  browser  = 'npx.cmd playwright install chromium (inside the website folder)'
  packages = 'npm.cmd ci (inside the website folder)'
}
$Names = @{
  winget   = 'winget'
  git      = 'Git'
  gh       = 'GitHub CLI (gh)'
  node     = 'Node.js 22 (with npm)'
  python   = 'Python 3'
  magick   = 'ImageMagick'
  browser  = "Playwright's Chromium (for the checks)"
  packages = 'the project packages (npm ci)'
}
function Get-Friendly([string[]]$Ids) {
  return (($Ids | ForEach-Object { $Names[$_] }) -join ', ')
}

# True when one of the tools winget installs is missing (the project packages and the browser come from npm).
function Test-NeedsWinget($List) {
  foreach ($id in @('git', 'gh', 'node', 'python', 'magick')) {
    if ($List.Contains($id)) { return $true }
  }
  return $false
}

# ------------------------------------------------------------------ report
function Get-Report {
  $missing = New-Object System.Collections.Generic.List[string]
  $arch = $env:PROCESSOR_ARCHITECTURE
  Write-Host ''
  Write-Host "Baranzini Lab website: computer setup (windows, $arch)"
  Write-Host ''

  $gitVersion = $null
  if (Test-Command 'git') { $gitVersion = Invoke-Quiet 'git' @('--version') }
  if ($gitVersion) { Write-Row 'OK' 'Git' ($gitVersion -replace '^git version ', '') } else { Write-Row 'MISSING' 'Git' $Hints.git; $missing.Add('git') }

  $ghVersion = $null
  if (Test-Command 'gh') { $ghVersion = Invoke-Quiet 'gh' @('--version') }
  if ($ghVersion) { Write-Row 'OK' 'GitHub CLI (gh)' (($ghVersion -split ' ')[2]) } else { Write-Row 'MISSING' 'GitHub CLI (gh)' $Hints.gh; $missing.Add('gh') }

  $nodeVersion = Get-NodeVersion
  $nodeOk = Test-NodeVersion $nodeVersion
  if ($nodeOk) {
    Write-Row 'OK' 'Node.js' $nodeVersion
  } elseif ($nodeVersion) {
    Write-Row 'MISSING' 'Node.js' ("$nodeVersion is too old (needs 20.19+ or 22.12+): " + $Hints.node); $missing.Add('node')
  } else {
    Write-Row 'MISSING' 'Node.js' $Hints.node; $missing.Add('node')
  }
  $npmVersion = $null
  if ($nodeOk -and (Test-Command 'npm.cmd')) { $npmVersion = Invoke-Quiet 'npm.cmd' @('--version') }
  if ($npmVersion) { Write-Row 'OK' 'npm' $npmVersion } elseif ($nodeOk) { Write-Row 'MISSING' 'npm' $Hints.node; if (-not $missing.Contains('node')) { $missing.Add('node') } } else { Write-Row 'MISSING' 'npm' 'comes with Node.js' }

  if (Test-Chrome) {
    Write-Row 'OK' 'Browser for checks' 'Google Chrome'
  } elseif (Test-Chromium) {
    Write-Row 'OK' 'Browser for checks' "Playwright's Chromium"
  } elseif ($Repo) {
    Write-Row 'MISSING' 'Browser for checks' $Hints.browser; $missing.Add('browser')
  } else {
    Write-Row 'LATER' 'Browser for checks' 'set up after the code is downloaded (run this script again inside the website folder)'
  }

  $pythonVersion = Get-PythonVersion
  if ($pythonVersion) {
    Write-Row 'OK' 'Python 3' ($pythonVersion -replace '^Python ', '')
  } elseif ($WithPython) {
    Write-Row 'MISSING' 'Python 3' $Hints.python; $missing.Add('python')
  } else {
    Write-Row 'OPTIONAL' 'Python 3' ('only to add publications (-WithPython): ' + $Hints.python)
  }
  if (Test-Command 'magick') {
    $magickVersion = Invoke-Quiet 'magick' @('-version')
    Write-Row 'OK' 'ImageMagick' (($magickVersion -split ' ') | Select-Object -Index 2)
  } elseif ($WithImages) {
    Write-Row 'MISSING' 'ImageMagick' $Hints.magick; $missing.Add('magick')
  } else {
    Write-Row 'OPTIONAL' 'ImageMagick' ('only to prepare pictures (-WithImages): ' + $Hints.magick)
  }

  # winget installs the tools above; it is needed only while one of them is missing.
  $wingetVersion = $null
  if (Test-Command 'winget') { $wingetVersion = Invoke-Quiet 'winget' @('--version') }
  if ($null -ne $wingetVersion) {
    Write-Row 'OK' 'winget' $wingetVersion
  } elseif (Test-NeedsWinget $missing) {
    Write-Row 'MISSING' 'winget' $Hints.winget; $missing.Add('winget')
  } else {
    Write-Row 'NOTE' 'winget' 'not found (not needed now: the tools it installs are present)'
  }

  if ($gitVersion) {
    $name = Invoke-Quiet 'git' @('config', '--global', 'user.name')
    $email = Invoke-Quiet 'git' @('config', '--global', 'user.email')
    if ($name -and $email) { Write-Row 'OK' 'Git name and email' "$name <$email>" } else { Write-Row 'TODO' 'Git name and email' 'ask the person: git config --global user.name "Name"; git config --global user.email "email"' }
  }
  if ($ghVersion) {
    if ($null -ne (Invoke-Quiet 'gh' @('auth', 'status'))) { Write-Row 'OK' 'GitHub sign-in' 'signed in' } else { Write-Row 'TODO' 'GitHub sign-in' 'gh auth login --web --git-protocol https (the person finishes in the browser)' }
  }

  if ($Repo) {
    if (Test-Packages) {
      Write-Row 'OK' 'Project packages' "installed in $Repo"
    } elseif ($nodeOk) {
      Write-Row 'MISSING' 'Project packages' $Hints.packages; $missing.Add('packages')
    } else {
      Write-Row 'LATER' 'Project packages' 'installed once Node.js is'; $missing.Add('packages')
    }
  } else {
    Write-Row 'LATER' 'Website code' 'not downloaded yet (Step 2 of the skill)'
  }
  Write-Host ''
  return , $missing
}

$Missing = Get-Report
if ($Check) {
  if ($Missing.Count -eq 0) { Write-Host 'Nothing to install.'; exit 0 }
  Write-Host ('Missing: ' + (Get-Friendly $Missing.ToArray()) + '. To install, run this script again with -Yes instead of -Check (after the person agrees).')
  exit 1
}
if ($Missing.Count -eq 0) { Write-Host 'Nothing to install.'; exit 0 }
if ($Missing.Contains('winget')) {
  Write-Host 'winget (the Windows Package Manager) is needed first. Ask the person to install "App Installer" from the Microsoft Store, or open https://aka.ms/getwinget, then run this script again.'
  exit 1
}

# ------------------------------------------------------------------ plan and confirmation
Write-Host ('This will install: ' + (Get-Friendly $Missing.ToArray()) + '.')
if (Test-NeedsWinget $Missing) {
  Write-Host 'winget installs the tools. Windows may ask "Do you want to allow this app to make changes to your device?": click Yes.'
  Write-Host 'Installing accepts each tool''s license (Git, the GitHub CLI, Node.js and the others are free and open source).'
}
if (-not $Yes) {
  if ([Console]::IsInputRedirected) {
    Write-Host 'Run again with -Yes after the person agrees to these installs.'
    exit 2
  }
  $answer = Read-Host 'Install now? [y/N]'
  if ($answer -notmatch '^(y|yes)$') { Write-Host 'Nothing installed.'; exit 0 }
}

function Install-WingetPackage([string]$Id, [string]$Name) {
  Write-Host "Installing $Name ($Id)..."
  $ErrorActionPreference = 'Continue'
  & winget install --id $Id -e --source winget --accept-package-agreements --accept-source-agreements
  if ($LASTEXITCODE -ne 0) { Write-Host "  winget ended with code $LASTEXITCODE for $Name. The check below shows whether it is installed." }
  Update-SessionPath
}

if ($Missing.Contains('git')) { Install-WingetPackage 'Git.Git' 'Git' }
if ($Missing.Contains('gh')) { Install-WingetPackage 'GitHub.cli' 'GitHub CLI' }
if ($Missing.Contains('node')) { Install-WingetPackage 'OpenJS.NodeJS.22' 'Node.js 22' }
if ($Missing.Contains('python')) { Install-WingetPackage 'Python.Python.3.13' 'Python 3' }
if ($Missing.Contains('magick')) { Install-WingetPackage 'ImageMagick.ImageMagick' 'ImageMagick' }

# ------------------------------------------------------------------ project packages and browser
if ($Repo -and (Test-NodeVersion (Get-NodeVersion))) {
  $ErrorActionPreference = 'Continue'
  Push-Location $Repo
  try {
    if (-not (Test-Packages)) {
      Write-Host "Installing the project packages (npm ci) in $Repo..."
      & npm.cmd ci
    }
    if (-not (Test-Chrome) -and -not (Test-Chromium)) {
      Write-Host "Google Chrome is not installed, so installing Playwright's Chromium for the QA checks..."
      & npx.cmd playwright install chromium
    }
  } finally {
    Pop-Location
  }
  $ErrorActionPreference = 'Stop'
}

$Missing = Get-Report
if ($Missing.Count -eq 0) {
  Write-Host 'Done. Close this terminal and open a new one (or restart the agent) if a command is still not found.'
  exit 0
}
Write-Host ('Still missing: ' + (Get-Friendly $Missing.ToArray()) + '. Open a new terminal, run this script again, and see references/setup.md.')
exit 1
