# Database Setup Helper Script
# Run this script to test and configure your database connections

Write-Host "=== PI Planning Platform - Database Setup ===" -ForegroundColor Cyan
Write-Host ""

# Test PostgreSQL Connection
Write-Host "1. Testing PostgreSQL Connection..." -ForegroundColor Yellow
$pgPassword = Read-Host "Enter PostgreSQL password for user 'postgres' (or press Enter to skip)"

if ($pgPassword) {
    $env:PGPASSWORD = $pgPassword
    
    # Test connection
    $pgTest = psql -U postgres -c "SELECT version();" 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Host "   ✅ PostgreSQL connection successful" -ForegroundColor Green
        
        # Check if database exists
        $dbExists = psql -U postgres -t -c "SELECT 1 FROM pg_database WHERE datname='piplanning_main'" 2>&1 | Where-Object { $_ -match "1" }
        
        if ($dbExists) {
            Write-Host "   ✅ Database 'piplanning_main' already exists" -ForegroundColor Green
        } else {
            Write-Host "   Creating database 'piplanning_main'..." -ForegroundColor Yellow
            psql -U postgres -c "CREATE DATABASE piplanning_main;" 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "   ✅ Database created successfully" -ForegroundColor Green
            }
        }
        
        # Run migrations
        Write-Host "`n2. Running database migrations..." -ForegroundColor Yellow
        if (Test-Path "backend\migrations\001_initial_schema.sql") {
            psql -U postgres -d piplanning_main -f backend\migrations\001_initial_schema.sql 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "   ✅ Migrations completed" -ForegroundColor Green
            } else {
                Write-Host "   ⚠️  Migration had some issues (may be OK if tables already exist)" -ForegroundColor Yellow
            }
        }
        
        # Update .env file
        Write-Host "`n3. Updating backend/.env file..." -ForegroundColor Yellow
        $envFile = "backend\.env"
        if (Test-Path $envFile) {
            $content = Get-Content $envFile -Raw
            $newDbUrl = "DATABASE_URL=postgresql://postgres:$pgPassword@localhost:5432/piplanning_main"
            if ($content -match "DATABASE_URL=.*") {
                $content = $content -replace "DATABASE_URL=.*", $newDbUrl
            } else {
                $content += "`n$newDbUrl"
            }
            Set-Content -Path $envFile -Value $content -NoNewline
            Write-Host "   ✅ Updated DATABASE_URL in .env" -ForegroundColor Green
        }
    } else {
        Write-Host "   ❌ PostgreSQL connection failed" -ForegroundColor Red
        Write-Host "   Please check your password and try again" -ForegroundColor Yellow
    }
} else {
    Write-Host "   ⏭️  Skipped PostgreSQL setup" -ForegroundColor Yellow
}

# Test Redis Connection
Write-Host "`n4. Testing Redis Connection..." -ForegroundColor Yellow
$redisTest = redis-cli ping 2>&1
if ($redisTest -match "PONG") {
    Write-Host "   ✅ Redis is running" -ForegroundColor Green
} else {
    Write-Host "   ❌ Redis is not running" -ForegroundColor Red
    Write-Host "   Install Redis:" -ForegroundColor Yellow
    Write-Host "     - Using Chocolatey: choco install redis-64" -ForegroundColor Cyan
    Write-Host "     - Using Docker: docker run -d -p 6379:6379 redis:7-alpine" -ForegroundColor Cyan
}

Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
Write-Host "Next: Restart the backend server (npm run dev)" -ForegroundColor Yellow

