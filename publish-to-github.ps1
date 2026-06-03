param(
  [string]$RepoUrl,
  [string]$GitName,
  [string]$GitEmail,
  [string]$CommitMessage = "Initial frontend publish"
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $projectRoot

function Require-Command {
  param([string]$Name)
  if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
    throw "Required command not found on PATH: $Name"
  }
}

Require-Command git

if (-not $GitName) {
  $GitName = Read-Host "Enter git author name"
}

if (-not $GitEmail) {
  $GitEmail = Read-Host "Enter git author email"
}

if (-not $RepoUrl) {
  $RepoUrl = Read-Host "Enter GitHub repository URL"
}

if (-not (Test-Path ".git")) {
  git init -b main | Out-Host
}

git config user.name $GitName
git config user.email $GitEmail

git add .

$status = git status --porcelain
if ($status) {
  git commit -m $CommitMessage | Out-Host
}
else {
  Write-Host "No new changes to commit."
}

git branch -M main | Out-Host

$remoteExists = $false
try {
  $existingRemote = git remote get-url origin 2>$null
  if ($LASTEXITCODE -eq 0 -and $existingRemote) {
    $remoteExists = $true
  }
}
catch {
  $remoteExists = $false
}

if ($remoteExists) {
  git remote set-url origin $RepoUrl | Out-Host
}
else {
  git remote add origin $RepoUrl | Out-Host
}

git push -u origin main | Out-Host

Write-Host ""
Write-Host "GitHub publish completed from:" $projectRoot
