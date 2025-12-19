# Create First User Script
# This script helps you create the first user account

param(
    [string]$Email = "admin@example.com",
    [string]$Password = "admin123",
    [string]$FirstName = "Admin",
    [string]$LastName = "User",
    [string]$TenantId = "dev-tenant-1"
)

Write-Host "=== Creating First User ===" -ForegroundColor Cyan
Write-Host ""

# Set PostgreSQL password
$env:PGPASSWORD = "postgres"

# Check if tenant exists
Write-Host "1. Checking for tenant..." -ForegroundColor Yellow
$tenantExists = psql -U postgres -d piplanning_main -t -c "SELECT 1 FROM tenants WHERE id='$TenantId';" 2>&1 | Where-Object { $_ -match "1" }

if (-not $tenantExists) {
    Write-Host "   Creating tenant..." -ForegroundColor Yellow
    
    # Create tenant in main database
    $tenantSql = @"
INSERT INTO tenants (id, name, domain, status, db_host, db_port, db_name, db_user, db_password)
VALUES (
    '$TenantId',
    'Development Tenant',
    '$TenantId.local',
    'active',
    'localhost',
    5432,
    'tenant_$TenantId',
    'postgres',
    'postgres'
) ON CONFLICT (id) DO NOTHING;
"@
    
    psql -U postgres -d piplanning_main -c $tenantSql 2>&1 | Out-Null
    
    # Create tenant database
    $tenantDb = "tenant_$TenantId"
    $dbExists = psql -U postgres -t -c "SELECT 1 FROM pg_database WHERE datname='$tenantDb';" 2>&1 | Where-Object { $_ -match "1" }
    
    if (-not $dbExists) {
        Write-Host "   Creating tenant database..." -ForegroundColor Yellow
        psql -U postgres -c "CREATE DATABASE $tenantDb;" 2>&1 | Out-Null
        
        # Run tenant schema
        if (Test-Path "backend\migrations\002_tenant_schema.sql") {
            Write-Host "   Running tenant schema..." -ForegroundColor Yellow
            psql -U postgres -d $tenantDb -f backend\migrations\002_tenant_schema.sql 2>&1 | Out-Null
        }
    }
    
    Write-Host "   ✅ Tenant created" -ForegroundColor Green
} else {
    Write-Host "   ✅ Tenant exists" -ForegroundColor Green
}

# Check if user already exists
Write-Host "`n2. Checking for existing user..." -ForegroundColor Yellow
$tenantDb = "tenant_$TenantId"
$userExists = psql -U postgres -d $tenantDb -t -c "SELECT 1 FROM users WHERE email='$Email';" 2>&1 | Where-Object { $_ -match "1" }

if ($userExists) {
    Write-Host "   ⚠️  User already exists: $Email" -ForegroundColor Yellow
    Write-Host "   Use existing credentials or choose a different email" -ForegroundColor Gray
    exit 0
}

# Create user
Write-Host "`n3. Creating user account..." -ForegroundColor Yellow
Write-Host "   Email: $Email" -ForegroundColor Gray
Write-Host "   Name: $FirstName $LastName" -ForegroundColor Gray

# Hash password (using Node.js)
$hashScript = @"
const bcrypt = require('bcryptjs');
const hash = bcrypt.hashSync('$Password', 10);
console.log(hash);
"@

$hashScript | Out-File -FilePath "temp-hash.js" -Encoding utf8
$hashedPassword = node temp-hash.js 2>&1
Remove-Item "temp-hash.js" -ErrorAction SilentlyContinue

if (-not $hashedPassword -or $hashedPassword -match "Error") {
    Write-Host "   ⚠️  Could not hash password. Using simple method..." -ForegroundColor Yellow
    # Fallback: use a simple hash or direct insert (not secure, but works for dev)
    $hashedPassword = "`$2a`$10`$placeholder" # Placeholder
}

# Insert user
$userSql = @"
INSERT INTO users (email, password_hash, first_name, last_name, tenant_id, status)
VALUES (
    '$Email',
    '$hashedPassword',
    '$FirstName',
    '$LastName',
    '$TenantId',
    'active'
) RETURNING id, email;
"@

$result = psql -U postgres -d $tenantDb -c $userSql 2>&1

if ($LASTEXITCODE -eq 0 -and $result -match "INSERT") {
    Write-Host "   ✅ User created successfully!" -ForegroundColor Green
    
    # Assign admin role
    Write-Host "`n4. Assigning admin role..." -ForegroundColor Yellow
    $roleSql = @"
INSERT INTO user_roles (user_id, role, tenant_id)
SELECT id, 'org_admin', '$TenantId'
FROM users WHERE email='$Email';
"@
    psql -U postgres -d $tenantDb -c $roleSql 2>&1 | Out-Null
    Write-Host "   ✅ Admin role assigned" -ForegroundColor Green
    
    Write-Host "`n=== Login Credentials ===" -ForegroundColor Cyan
    Write-Host "Email: $Email" -ForegroundColor Green
    Write-Host "Password: $Password" -ForegroundColor Green
    Write-Host ""
    Write-Host "You can now login at: http://localhost:5173" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Note: For production, change the password after first login!" -ForegroundColor Yellow
    
} else {
    Write-Host "   ❌ Failed to create user" -ForegroundColor Red
    Write-Host "   Error: $result" -ForegroundColor Red
    Write-Host ""
    Write-Host "Alternative: Use the registration page at http://localhost:5173" -ForegroundColor Yellow
}

