# Start PostgreSQL Service
# Run this script as Administrator, or it will try alternative methods

Write-Host "=== Starting PostgreSQL ===" -ForegroundColor Cyan
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host "⚠️  Not running as Administrator" -ForegroundColor Yellow
    Write-Host "Trying alternative methods..." -ForegroundColor Yellow
    Write-Host ""
}

# Method 1: Try service command
Write-Host "Method 1: Starting via service..." -ForegroundColor Yellow
try {
    Start-Service postgresql-x64-18 -ErrorAction Stop
    Write-Host "✅ PostgreSQL service started!" -ForegroundColor Green
    exit 0
} catch {
    Write-Host "❌ Service start failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host ""
}

# Method 2: Try pg_ctl
Write-Host "Method 2: Starting via pg_ctl..." -ForegroundColor Yellow
$pgBin = "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe"
$pgData = "C:\Program Files\PostgreSQL\18\data"

if (Test-Path $pgBin) {
    try {
        & $pgBin start -D $pgData 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ PostgreSQL started via pg_ctl!" -ForegroundColor Green
            exit 0
        }
    } catch {
        Write-Host "❌ pg_ctl start failed" -ForegroundColor Red
    }
} else {
    Write-Host "❌ pg_ctl not found at: $pgBin" -ForegroundColor Red
}

# Method 3: Check if already running
Write-Host "`nMethod 3: Checking if already running..." -ForegroundColor Yellow
$service = Get-Service -Name postgresql-x64-18 -ErrorAction SilentlyContinue
if ($service -and $service.Status -eq 'Running') {
    Write-Host "✅ PostgreSQL is already running!" -ForegroundColor Green
    exit 0
}

# If all methods failed
Write-Host "`n❌ Could not start PostgreSQL automatically" -ForegroundColor Red
Write-Host ""
Write-Host "Manual Steps:" -ForegroundColor Yellow
Write-Host "1. Right-click PowerShell → 'Run as Administrator'" -ForegroundColor White
Write-Host "2. Then run: Start-Service postgresql-x64-18" -ForegroundColor White
Write-Host ""
Write-Host "OR" -ForegroundColor Yellow
Write-Host "1. Press Win+R, type: services.msc" -ForegroundColor White
Write-Host "2. Find 'postgresql-x64-18'" -ForegroundColor White
Write-Host "3. Right-click → Start" -ForegroundColor White

