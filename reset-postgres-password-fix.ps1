# PostgreSQL Password Reset - Alternative Methods
# This script tries different methods to connect and reset the password

Write-Host "=== PostgreSQL Password Reset Helper ===" -ForegroundColor Cyan
Write-Host ""

# Method 1: Try connecting with Windows Authentication
Write-Host "Method 1: Trying Windows Authentication..." -ForegroundColor Yellow
$windowsUser = $env:USERNAME
Write-Host "Attempting connection as: $windowsUser" -ForegroundColor Gray

$test = psql -U $windowsUser -d postgres -c "SELECT current_user;" 2>&1
if ($LASTEXITCODE -eq 0 -or $test -match "current_user") {
    Write-Host "✅ Connected with Windows Authentication!" -ForegroundColor Green
    Write-Host "Setting password for postgres user..." -ForegroundColor Yellow
    
    # Try to set password
    psql -U $windowsUser -d postgres -c "ALTER USER postgres PASSWORD 'postgres';" 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "✅ Password set to 'postgres'" -ForegroundColor Green
        exit 0
    }
} else {
    Write-Host "❌ Windows Authentication failed" -ForegroundColor Red
}

# Method 2: Try to find pg_hba.conf and modify it temporarily
Write-Host "`nMethod 2: Checking pg_hba.conf location..." -ForegroundColor Yellow
$pgService = Get-Service -Name postgresql* -ErrorAction SilentlyContinue | Select-Object -First 1
if ($pgService) {
    $serviceInfo = Get-WmiObject win32_service -Filter "name='$($pgService.Name)'"
    $pgPath = $serviceInfo.PathName
    
    # Extract data directory from service
    if ($pgPath -match '-D\s+"([^"]+)"') {
        $dataDir = $matches[1]
        $pgHba = Join-Path $dataDir "pg_hba.conf"
        
        Write-Host "Found PostgreSQL data directory: $dataDir" -ForegroundColor Gray
        
        if (Test-Path $pgHba) {
            Write-Host "Found pg_hba.conf: $pgHba" -ForegroundColor Green
            Write-Host ""
            Write-Host "⚠️  Manual Steps Required:" -ForegroundColor Yellow
            Write-Host "1. Stop PostgreSQL service:" -ForegroundColor White
            Write-Host "   Stop-Service $($pgService.Name)" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "2. Edit pg_hba.conf (as Administrator):" -ForegroundColor White
            Write-Host "   notepad $pgHba" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "3. Find line with 'local all postgres' and change to:" -ForegroundColor White
            Write-Host "   local   all   postgres   trust" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "4. Start PostgreSQL service:" -ForegroundColor White
            Write-Host "   Start-Service $($pgService.Name)" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "5. Connect and set password:" -ForegroundColor White
            Write-Host "   psql -U postgres" -ForegroundColor Cyan
            Write-Host "   ALTER USER postgres PASSWORD 'postgres';" -ForegroundColor Cyan
            Write-Host ""
            Write-Host "6. Revert pg_hba.conf back to 'md5' or 'scram-sha-256'" -ForegroundColor White
        }
    }
}

# Method 3: Try common passwords
Write-Host "`nMethod 3: Trying common passwords..." -ForegroundColor Yellow
$passwords = @("admin", "password", "root", "123456", "")
foreach ($pwd in $passwords) {
    Write-Host "Trying: $(if($pwd){'***'}else{'<empty>'})..." -ForegroundColor Gray -NoNewline
    if ($pwd) {
        $env:PGPASSWORD = $pwd
    } else {
        Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
    }
    
    $test = psql -U postgres -c "SELECT 1;" 2>&1 | Out-String
    if ($test -match "1" -or ($LASTEXITCODE -eq 0 -and -not ($test -match "password|authentication|FATAL"))) {
        Write-Host " ✅ SUCCESS!" -ForegroundColor Green
        Write-Host "Working password: $(if($pwd){'***'}else{'<empty or Windows auth>'})" -ForegroundColor Green
        
        # Set password to 'postgres'
        if ($pwd -ne "postgres") {
            Write-Host "Setting password to 'postgres'..." -ForegroundColor Yellow
            if ($pwd) {
                $env:PGPASSWORD = $pwd
            }
            psql -U postgres -c "ALTER USER postgres PASSWORD 'postgres';" 2>&1 | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "✅ Password set to 'postgres'" -ForegroundColor Green
            }
        }
        exit 0
    } else {
        Write-Host " ❌" -ForegroundColor Red
    }
}

Write-Host "`n❌ Could not find working password" -ForegroundColor Red
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "1. Contact your database administrator for the password" -ForegroundColor White
Write-Host "2. Or use the pg_hba.conf method above to reset it" -ForegroundColor White
Write-Host "3. Or reinstall PostgreSQL with a known password" -ForegroundColor White

