# PostgreSQL Connection Helper
# This script helps you connect and set up PostgreSQL

Write-Host "=== PostgreSQL Connection Helper ===" -ForegroundColor Cyan
Write-Host ""

# Try common passwords
$passwords = @("postgres", "admin", "password", "root", "")

Write-Host "Trying to connect with common passwords..." -ForegroundColor Yellow
Write-Host ""

$connected = $false
$workingPassword = ""

foreach ($pwd in $passwords) {
    Write-Host "Trying: $(if($pwd){'***'}else{'<empty> or Windows auth'})..." -ForegroundColor Gray -NoNewline
    
    if ($pwd) {
        $env:PGPASSWORD = $pwd
    } else {
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }
    
    $test = psql -U postgres -c "SELECT 'SUCCESS' as test;" 2>&1 | Out-String
    
    if ($test -match "SUCCESS" -or ($LASTEXITCODE -eq 0 -and -not ($test -match "password|authentication|FATAL"))) {
        Write-Host " ✅ SUCCESS!" -ForegroundColor Green
        $connected = $true
        $workingPassword = $pwd
        break
    } else {
        Write-Host " ❌ Failed" -ForegroundColor Red
    }
}

if ($connected) {
    Write-Host "`n✅ Connection successful!" -ForegroundColor Green
    Write-Host "Working password: $(if($workingPassword){'***'}else{'Windows authentication or empty'})" -ForegroundColor Green
    Write-Host ""
    
    # Set password to 'postgres' if it's not already
    if ($workingPassword -ne "postgres") {
        Write-Host "Setting password to 'postgres'..." -ForegroundColor Yellow
        if ($workingPassword) {
            $env:PGPASSWORD = $workingPassword
        }
        psql -U postgres -c "ALTER USER postgres PASSWORD 'postgres';" 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Password set to 'postgres'" -ForegroundColor Green
            $workingPassword = "postgres"
        }
    }
    
    # Create database
    Write-Host "`nCreating database..." -ForegroundColor Yellow
    $env:PGPASSWORD = $workingPassword
    $dbExists = psql -U postgres -t -c "SELECT 1 FROM pg_database WHERE datname='piplanning_main'" 2>&1 | Where-Object { $_ -match "1" }
    
    if ($dbExists) {
        Write-Host "✅ Database 'piplanning_main' already exists" -ForegroundColor Green
    } else {
        psql -U postgres -c "CREATE DATABASE piplanning_main;" 2>&1 | Out-Null
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Database created" -ForegroundColor Green
        }
    }
    
    # Run migrations
    Write-Host "`nRunning migrations..." -ForegroundColor Yellow
    if (Test-Path "backend\migrations\001_initial_schema.sql") {
        $migration = psql -U postgres -d piplanning_main -f backend\migrations\001_initial_schema.sql 2>&1
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Migrations completed" -ForegroundColor Green
        } else {
            $errors = $migration | Select-String -Pattern "ERROR" -CaseSensitive
            $warnings = $migration | Select-String -Pattern "already exists|duplicate" -CaseSensitive
            if ($warnings -and -not $errors) {
                Write-Host "⚠️  Some objects already exist (this is OK)" -ForegroundColor Yellow
            } else {
                Write-Host "⚠️  Migration had some issues" -ForegroundColor Yellow
            }
        }
    }
    
    # Update .env
    Write-Host "`nUpdating .env file..." -ForegroundColor Yellow
    $envFile = "backend\.env"
    if (Test-Path $envFile) {
        $content = Get-Content $envFile -Raw
        $dbUrl = "DATABASE_URL=postgresql://postgres:$workingPassword@localhost:5432/piplanning_main"
        $content = $content -replace "DATABASE_URL=.*", $dbUrl
        Set-Content -Path $envFile -Value $content -NoNewline
        Write-Host "✅ .env file updated" -ForegroundColor Green
    }
    
    Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
    Write-Host "You can now connect with:" -ForegroundColor Green
    Write-Host "  psql -U postgres" -ForegroundColor Cyan
    Write-Host "  (Password: $workingPassword)" -ForegroundColor Cyan
    
} else {
    Write-Host "`n❌ Could not connect with any common passwords" -ForegroundColor Red
    Write-Host ""
    Write-Host "You need to:" -ForegroundColor Yellow
    Write-Host "1. Find your PostgreSQL password" -ForegroundColor White
    Write-Host "2. Or reset it using pgAdmin or by editing pg_hba.conf" -ForegroundColor White
    Write-Host ""
    Write-Host "To connect manually:" -ForegroundColor Yellow
    Write-Host "  psql -U postgres -W" -ForegroundColor Cyan
    Write-Host "  (This will prompt for password)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Or set password using:" -ForegroundColor Yellow
    Write-Host "  psql -U postgres -c \"ALTER USER postgres PASSWORD 'postgres';\"" -ForegroundColor Cyan
}

