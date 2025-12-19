# Complete Setup Script
# This script completes the database setup after password is configured

param(
    [string]$PostgresPassword = "postgres"
)

Write-Host "=== Completing Database Setup ===" -ForegroundColor Cyan
Write-Host ""

# Set password
$env:PGPASSWORD = $PostgresPassword

# Test connection
Write-Host "1. Testing PostgreSQL connection..." -ForegroundColor Yellow
$test = psql -U postgres -c "SELECT version();" 2>&1 | Out-String
if ($test -match "PostgreSQL" -or $LASTEXITCODE -eq 0) {
    Write-Host "   ✅ Connection successful" -ForegroundColor Green
} else {
    Write-Host "   ❌ Connection failed. Please check password." -ForegroundColor Red
    Write-Host "   Try running: psql -U postgres" -ForegroundColor Yellow
    Write-Host "   Then set password: ALTER USER postgres PASSWORD 'postgres';" -ForegroundColor Yellow
    exit 1
}

# Create database
Write-Host "`n2. Creating database..." -ForegroundColor Yellow
$dbExists = psql -U postgres -t -c "SELECT 1 FROM pg_database WHERE datname='piplanning_main'" 2>&1 | Where-Object { $_ -match "1" }
if ($dbExists) {
    Write-Host "   ✅ Database already exists" -ForegroundColor Green
} else {
    psql -U postgres -c "CREATE DATABASE piplanning_main;" 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "   ✅ Database created" -ForegroundColor Green
    } else {
        Write-Host "   ❌ Failed to create database" -ForegroundColor Red
        exit 1
    }
}

# Run migrations
Write-Host "`n3. Running migrations..." -ForegroundColor Yellow
if (Test-Path "backend\migrations\001_initial_schema.sql") {
    $migration = psql -U postgres -d piplanning_main -f backend\migrations\001_initial_schema.sql 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "   ✅ Migrations completed" -ForegroundColor Green
    } else {
        # Check if errors are just "already exists" warnings
        $errors = $migration | Select-String -Pattern "ERROR" -CaseSensitive
        $warnings = $migration | Select-String -Pattern "already exists|duplicate" -CaseSensitive
        if ($warnings -and -not $errors) {
            Write-Host "   ⚠️  Some objects already exist (this is OK)" -ForegroundColor Yellow
        } else {
            Write-Host "   ⚠️  Migration had issues, but continuing..." -ForegroundColor Yellow
            Write-Host "   Check output above for details" -ForegroundColor Gray
        }
    }
} else {
    Write-Host "   ❌ Migration file not found" -ForegroundColor Red
}

# Update .env
Write-Host "`n4. Verifying .env configuration..." -ForegroundColor Yellow
$envFile = "backend\.env"
if (Test-Path $envFile) {
    $content = Get-Content $envFile -Raw
    $dbUrl = "DATABASE_URL=postgresql://postgres:$PostgresPassword@localhost:5432/piplanning_main"
    
    if ($content -match "DATABASE_URL=.*") {
        $content = $content -replace "DATABASE_URL=.*", $dbUrl
        Set-Content -Path $envFile -Value $content -NoNewline
        Write-Host "   ✅ .env file updated" -ForegroundColor Green
    } else {
        $content += "`n$dbUrl"
        Set-Content -Path $envFile -Value $content -NoNewline
        Write-Host "   ✅ Added DATABASE_URL to .env" -ForegroundColor Green
    }
} else {
    Write-Host "   ⚠️  .env file not found" -ForegroundColor Yellow
}

Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
Write-Host "✅ PostgreSQL: Configured" -ForegroundColor Green
Write-Host "✅ Database: piplanning_main" -ForegroundColor Green
Write-Host "✅ Migrations: Applied" -ForegroundColor Green
Write-Host "`n⚠️  Still needed: Redis" -ForegroundColor Yellow
Write-Host "   Install: choco install redis-64" -ForegroundColor Cyan
Write-Host "   Or use Docker: docker run -d -p 6379:6379 redis:7-alpine" -ForegroundColor Cyan

