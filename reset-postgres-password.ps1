# PostgreSQL Password Reset Helper
# This script helps you reset or set the PostgreSQL password

Write-Host "=== PostgreSQL Password Reset Helper ===" -ForegroundColor Cyan
Write-Host ""

# Find PostgreSQL installation
$pgService = Get-Service -Name postgresql* -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not $pgService) {
    Write-Host "❌ PostgreSQL service not found" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Found PostgreSQL service: $($pgService.Name)" -ForegroundColor Green
Write-Host ""

# Get PostgreSQL data directory
$pgPath = (Get-WmiObject win32_service -Filter "name='$($pgService.Name)'").PathName
$pgBin = Split-Path $pgPath -Parent
$pgDir = Split-Path $pgBin -Parent
$dataDir = Join-Path $pgDir "data"

Write-Host "PostgreSQL installation:" -ForegroundColor Yellow
Write-Host "  Bin directory: $pgBin"
Write-Host "  Data directory: $dataDir"
Write-Host ""

# Check if pg_hba.conf exists
$pgHba = Join-Path $dataDir "pg_hba.conf"
if (Test-Path $pgHba) {
    Write-Host "✅ Found pg_hba.conf" -ForegroundColor Green
    Write-Host ""
    Write-Host "Current local connection settings:" -ForegroundColor Yellow
    Get-Content $pgHba | Select-String "local.*all.*postgres" | ForEach-Object { Write-Host "  $_" }
    Write-Host ""
} else {
    Write-Host "⚠️  pg_hba.conf not found at expected location" -ForegroundColor Yellow
    Write-Host "   Looking for alternative locations..." -ForegroundColor Yellow
}

Write-Host "=== Password Setup Options ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Option 1: Try connecting with common default passwords" -ForegroundColor Yellow
Write-Host "  Common passwords: postgres, admin, password, (empty)"
Write-Host ""
Write-Host "Option 2: Reset password via psql (if you can connect)" -ForegroundColor Yellow
Write-Host "  Run: psql -U postgres"
Write-Host "  Then: ALTER USER postgres PASSWORD 'postgres';"
Write-Host ""
Write-Host "Option 3: Use Windows Authentication" -ForegroundColor Yellow
Write-Host "  Update pg_hba.conf to use 'trust' for local connections"
Write-Host "  Then restart PostgreSQL service"
Write-Host ""

# Try common passwords
$passwords = @("postgres", "admin", "password", "")
$found = $false

foreach ($pwd in $passwords) {
    Write-Host "Trying password: $(if($pwd){'***'}else{'<empty>'})..." -ForegroundColor Gray
    if ($pwd) {
        $env:PGPASSWORD = $pwd
    } else {
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }
    
    $test = psql -U postgres -c "SELECT 'SUCCESS' as test;" 2>&1 | Out-String
    if ($test -match "SUCCESS" -or $LASTEXITCODE -eq 0) {
        Write-Host "✅ SUCCESS! Password is: $(if($pwd){'***'}else{'<empty> or Windows auth'})" -ForegroundColor Green
        $found = $true
        
        # Update .env file
        Write-Host "`nUpdating backend/.env file..." -ForegroundColor Yellow
        $envFile = "backend\.env"
        if (Test-Path $envFile) {
            $content = Get-Content $envFile -Raw
            if ($pwd) {
                $newDbUrl = "DATABASE_URL=postgresql://postgres:$pwd@localhost:5432/piplanning_main"
            } else {
                $newDbUrl = "DATABASE_URL=postgresql://postgres@localhost:5432/piplanning_main"
            }
            
            if ($content -match "DATABASE_URL=.*") {
                $content = $content -replace "DATABASE_URL=.*", $newDbUrl
            } else {
                $content += "`n$newDbUrl"
            }
            Set-Content -Path $envFile -Value $content -NoNewline
            Write-Host "✅ Updated .env file" -ForegroundColor Green
        }
        
        # Create database
        Write-Host "`nCreating database..." -ForegroundColor Yellow
        if ($pwd) {
            $env:PGPASSWORD = $pwd
        }
        psql -U postgres -c "CREATE DATABASE piplanning_main;" 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Database created or already exists" -ForegroundColor Green
        }
        
        break
    }
}

if (-not $found) {
    Write-Host "`n❌ Could not connect with common passwords" -ForegroundColor Red
    Write-Host ""
    Write-Host "Manual steps:" -ForegroundColor Yellow
    Write-Host "1. Open Command Prompt as Administrator"
    Write-Host "2. Navigate to: $pgBin"
    Write-Host "3. Run: psql -U postgres"
    Write-Host "4. If it connects, run: ALTER USER postgres PASSWORD 'postgres';"
    Write-Host "5. Update backend/.env with the password"
}

Write-Host "`n=== Done ===" -ForegroundColor Cyan

