param(
  [Parameter(Mandatory = $true)]
  [string]$LogPath,

  [string]$FallbackUrl = 'http://localhost:3005',

  [int]$TimeoutSeconds = 45
)

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$opened = $false

while ((Get-Date) -lt $deadline) {
  if (Test-Path -LiteralPath $LogPath) {
    $content = Get-Content -LiteralPath $LogPath -Raw -ErrorAction SilentlyContinue
    if ($content) {
      $match = [regex]::Match($content, 'https?://(?:localhost|127\.0\.0\.1):\d+')
      if ($match.Success) {
        Start-Process $match.Value
        Write-Output "Opened $($match.Value)"
        $opened = $true
        break
      }
    }
  }

  Start-Sleep -Milliseconds 750
}

if (-not $opened) {
  Start-Process $FallbackUrl
  Write-Output "Opened fallback $FallbackUrl"
}
