# Start Backend Server Script
# This ensures the backend starts with correct environment

Write-Host "=== Starting Backend Server ===" -ForegroundColor Cyan
Write-Host ""

# Check if .env exists
if (-not (Test-Path "backend\.env")) {
    Write-Host "❌ backend\.env file not found!" -ForegroundColor Red
    Write-Host "Creating default .env file..." -ForegroundColor Yellow
    
    $envContent = @"
NODE_ENV=development
PORT=3001
API_PREFIX=/api/v1
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/piplanning_main
DATABASE_POOL_MIN=2
DATABASE_POOL_MAX=10
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-key-change-in-production-min-32-chars
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:5173
"@
    Set-Content -Path "backend\.env" -Value $envContent
    Write-Host "✅ Created .env file" -ForegroundColor Green
}

# Verify DATABASE_URL format
$envContent = Get-Content "backend\.env" -Raw
if ($envContent -notmatch "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/piplanning_main") {
    Write-Host "Fixing DATABASE_URL format..." -ForegroundColor Yellow
    $envContent = $envContent -replace "DATABASE_URL=.*", "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/piplanning_main"
    Set-Content -Path "backend\.env" -Value $envContent -NoNewline
    Write-Host "✅ Updated DATABASE_URL" -ForegroundColor Green
}

# Check if backend is already running
$backendRunning = Test-NetConnection -ComputerName localhost -Port 3001 -WarningAction SilentlyContinue -InformationLevel Quiet
if ($backendRunning) {
    Write-Host "⚠️  Backend is already running on port 3001" -ForegroundColor Yellow
    Write-Host "Stopping existing backend..." -ForegroundColor Yellow
    Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { 
        $_.Path -like "*PITool*" 
    } | Stop-Process -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
}

# Start backend
Write-Host "`nStarting backend server..." -ForegroundColor Yellow
Set-Location backend
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Write-Host 'Backend Server Starting...' -ForegroundColor Cyan; npm run dev"
Set-Location ..

Write-Host "✅ Backend server starting in new window" -ForegroundColor Green
Write-Host "`nWaiting 10 seconds for initialization..." -ForegroundColor Gray
Start-Sleep -Seconds 10

# Test connection
Write-Host "`nTesting backend connection..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3001/health" -TimeoutSec 5 -ErrorAction Stop
    Write-Host "✅ Backend is running!" -ForegroundColor Green
    Write-Host "   Status: $($response.StatusCode)" -ForegroundColor Gray
    Write-Host "   Response: $($response.Content)" -ForegroundColor Gray
} catch {
    Write-Host "⏳ Backend is still starting..." -ForegroundColor Yellow
    Write-Host "   Check the backend window for status" -ForegroundColor Gray
    Write-Host "   Or check: backend\logs\app.log" -ForegroundColor Gray
}

Write-Host "`n=== Backend Status ===" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "Backend API: http://localhost:3001/api/v1" -ForegroundColor White
Write-Host "Health Check: http://localhost:3001/health" -ForegroundColor White

