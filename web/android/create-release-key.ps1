# Creates the Moto Diary release (upload) key and fills in keystore.properties.
# Run it yourself in a terminal from web\android:   powershell -ExecutionPolicy Bypass -File .\create-release-key.ps1
# The password is typed by you, never stored in git, and never shown on screen.
# KEEP THE .jks FILE AND PASSWORD SAFE: without them you can't release updates to the same app.

$ErrorActionPreference = 'Stop'
$keyDir   = Join-Path $env:USERPROFILE 'motodiary-keys'
$keyFile  = Join-Path $keyDir 'motodiary-upload.jks'
$alias    = 'motodiary'
$props    = Join-Path $keyDir 'keystore.properties'   # kept next to the key, outside the repo
$keytool  = Join-Path $PSScriptRoot 'jdk21\jdk-21.0.2+13\bin\keytool.exe'

if (Test-Path $keyFile) {
    Write-Host "A key already exists at $keyFile. Not overwriting it." -ForegroundColor Yellow
    Write-Host "Move or rename it first if you really want a new key."
    exit 1
}
if (-not (Test-Path $keytool)) { $keytool = 'keytool' }

function Read-Plain([string]$prompt) {
    $s = Read-Host -AsSecureString $prompt
    $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}

while ($true) {
    $pw = Read-Plain 'Choose a key password (at least 8 characters, English letters/numbers/symbols)'
    if ($pw.Length -lt 8) { Write-Host 'Too short, try again.' -ForegroundColor Yellow; continue }
    if ($pw -match '[^\x21-\x7E]') { Write-Host 'Use only English letters, numbers and symbols (no spaces), try again.' -ForegroundColor Yellow; continue }
    $pw2 = Read-Plain 'Type it again to confirm'
    if ($pw -ne $pw2) { Write-Host "Didn't match, try again." -ForegroundColor Yellow; continue }
    break
}

New-Item -ItemType Directory -Force $keyDir | Out-Null
& $keytool -genkeypair -keystore $keyFile -alias $alias -keyalg RSA -keysize 2048 -validity 10000 `
    -dname 'CN=Moto Diary, C=IN' -storepass $pw -keypass $pw | Out-Null
if ($LASTEXITCODE -ne 0 -or -not (Test-Path $keyFile)) { throw 'keytool failed; no key was created.' }

# .properties files treat backslash as an escape: use forward slashes and escape any backslash in the password.
$escaped = $pw.Replace('\', '\\')
@(
    '# Moto Diary release signing. Git-ignored: never commit or share this file.'
    "storeFile=$($keyFile.Replace('\', '/'))"
    "storePassword=$escaped"
    "keyAlias=$alias"
    "keyPassword=$escaped"
) | Set-Content -Encoding ASCII $props
$pw = $null; $pw2 = $null; $escaped = $null

Write-Host ''
Write-Host "Done. Key created at $keyFile" -ForegroundColor Green
Write-Host 'Now back it up: copy that .jks file somewhere safe (e.g. Google Drive or a USB stick) and save the password in a password manager.'
