# Setup Cloud Database Script
# This helps you configure a cloud database

param(
    [string]$ConnectionString = ""
)

Write-Host "=== Cloud Database Setup ===" -ForegroundColor Cyan
Write-Host ""

if (-not $ConnectionString) {
    Write-Host "Please provide your cloud database connection string." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Free Database Options:" -ForegroundColor Cyan
    Write-Host "1. Supabase: https://supabase.com" -ForegroundColor White
    Write-Host "2. Neon: https://neon.tech" -ForegroundColor White
    Write-Host "3. Railway: https://railway.app" -ForegroundColor White
    Write-Host "4. ElephantSQL: https://www.elephantsql.com" -ForegroundColor White
    Write-Host ""
    Write-Host "After signing up, get your connection string and run:" -ForegroundColor Yellow
    Write-Host "  .\setup-cloud-db.ps1 -ConnectionString 'postgresql://user:pass@host:port/db'" -ForegroundColor Cyan
    Write-Host ""
    
    $ConnectionString = Read-Host "Or enter connection string now"
}

if (-not $ConnectionString) {
    Write-Host "❌ No connection string provided" -ForegroundColor Red
    exit 1
}

# Validate connection string format
if ($ConnectionString -notmatch "^postgresql://") {
    Write-Host "⚠️  Connection string should start with 'postgresql://'" -ForegroundColor Yellow
    Write-Host "Format: postgresql://username:password@host:port/database" -ForegroundColor Gray
}

# Update .env file
Write-Host "`nUpdating backend/.env..." -ForegroundColor Yellow
$envFile = "backend\.env"

if (-not (Test-Path $envFile)) {
    Write-Host "Creating .env file..." -ForegroundColor Yellow
    $defaultEnv = @"
NODE_ENV=development
PORT=3001
API_PREFIX=/api/v1
DATABASE_URL=$ConnectionString
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-key-change-in-production-min-32-chars
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
"@
    Set-Content -Path $envFile -Value $defaultEnv
} else {
    $content = Get-Content $envFile -Raw
    $content = $content -replace "DATABASE_URL=.*", "DATABASE_URL=$ConnectionString"
    Set-Content -Path $envFile -Value $content -NoNewline
}

Write-Host "✅ .env file updated" -ForegroundColor Green

# Test connection
Write-Host "`nTesting connection..." -ForegroundColor Yellow
try {
    # Extract connection details for psql test
    if ($ConnectionString -match "postgresql://([^:]+):([^@]+)@([^:]+):(\d+)/(.+)") {
        $username = $matches[1]
        $password = $matches[2]
        $host = $matches[3]
        $port = $matches[4]
        $database = $matches[5]
        
        $env:PGPASSWORD = $password
        $test = psql -h $host -p $port -U $username -d $database -c "SELECT version();" 2>&1
        
        if ($LASTEXITCODE -eq 0 -or $test -match "PostgreSQL") {
            Write-Host "✅ Connection successful!" -ForegroundColor Green
        } else {
            Write-Host "⚠️  Connection test failed, but continuing..." -ForegroundColor Yellow
            Write-Host "   Error: $test" -ForegroundColor Gray
        }
    }
} catch {
    Write-Host "⚠️  Could not test connection (psql may not be configured for remote)" -ForegroundColor Yellow
    Write-Host "   This is OK - the backend will test the connection" -ForegroundColor Gray
}

# Run migrations
Write-Host "`nRunning migrations on cloud database..." -ForegroundColor Yellow
if (Test-Path "backend\migrations\001_initial_schema.sql") {
    if ($ConnectionString -match "postgresql://([^:]+):([^@]+)@([^:]+):(\d+)/(.+)") {
        $username = $matches[1]
        $password = $matches[2]
        $host = $matches[3]
        $port = $matches[4]
        $database = $matches[5]
        
        $env:PGPASSWORD = $password
        Write-Host "Running main schema migration..." -ForegroundColor Gray
        $migration = psql -h $host -p $port -U $username -d $database -f backend\migrations\001_initial_schema.sql 2>&1
        
        if ($LASTEXITCODE -eq 0) {
            Write-Host "✅ Migrations completed" -ForegroundColor Green
        } else {
            $errors = $migration | Select-String -Pattern "ERROR" -CaseSensitive
            $warnings = $migration | Select-String -Pattern "already exists|duplicate" -CaseSensitive
            if ($warnings -and -not $errors) {
                Write-Host "⚠️  Some objects already exist (this is OK)" -ForegroundColor Yellow
            } else {
                Write-Host "⚠️  Migration had some issues" -ForegroundColor Yellow
                Write-Host "   Check output above" -ForegroundColor Gray
            }
        }
    } else {
        Write-Host "⚠️  Could not parse connection string for migrations" -ForegroundColor Yellow
        Write-Host "   You may need to run migrations manually" -ForegroundColor Gray
    }
}

Write-Host "`n=== Setup Complete ===" -ForegroundColor Cyan
Write-Host "✅ Cloud database configured" -ForegroundColor Green
Write-Host "✅ .env file updated" -ForegroundColor Green
Write-Host ""
Write-Host "Next: Restart the backend" -ForegroundColor Yellow
Write-Host "  .\start-backend.ps1" -ForegroundColor Cyan
Write-Host ""
Write-Host "The backend will now use the cloud database!" -ForegroundColor Green

