# Database Setup Guide

## Current Status

✅ PostgreSQL is installed and running
❌ Need PostgreSQL password to create database
❌ Redis needs to be installed/started

## Step 1: PostgreSQL Password

Your PostgreSQL installation requires a password. You have two options:

### Option A: Use Your Existing Password

If you know your PostgreSQL password, update `backend/.env`:
```
DATABASE_URL=postgresql://postgres:YOUR_ACTUAL_PASSWORD@localhost:5432/piplanning_main
```

### Option B: Reset PostgreSQL Password

1. Open Command Prompt as Administrator
2. Navigate to PostgreSQL bin directory (usually `C:\Program Files\PostgreSQL\18\bin`)
3. Run:
   ```cmd
   psql -U postgres
   ```
   (If it asks for password, you may need to use Windows authentication or reset)

4. Once connected, set password:
   ```sql
   ALTER USER postgres PASSWORD 'postgres';
   ```

### Option C: Use Windows Authentication

If PostgreSQL is configured for Windows authentication, you can use:
```
DATABASE_URL=postgresql://YOUR_WINDOWS_USER@localhost:5432/piplanning_main
```

## Step 2: Create Database

Once you have the correct password, run:

```powershell
# Set password (replace with your actual password)
$env:PGPASSWORD="your_password_here"

# Create database
psql -U postgres -c "CREATE DATABASE piplanning_main;"
```

Or manually in psql:
```sql
CREATE DATABASE piplanning_main;
```

## Step 3: Run Migrations

```powershell
cd backend
$env:PGPASSWORD="your_password_here"
psql -U postgres -d piplanning_main -f migrations\001_initial_schema.sql
```

## Step 4: Install/Start Redis

### Option A: Using Chocolatey (Windows)
```powershell
choco install redis-64
redis-server
```

### Option B: Using Docker
```powershell
docker run -d -p 6379:6379 redis:7-alpine
```

### Option C: Download and Install
1. Download from: https://github.com/microsoftarchive/redis/releases
2. Extract and run `redis-server.exe`

## Step 5: Update Environment File

Make sure `backend/.env` has:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/piplanning_main
REDIS_URL=redis://localhost:6379
```

## Step 6: Verify Setup

1. Test PostgreSQL connection:
   ```powershell
   $env:PGPASSWORD="your_password"
   psql -U postgres -d piplanning_main -c "SELECT 1;"
   ```

2. Test Redis connection:
   ```powershell
   redis-cli ping
   ```
   Should return: `PONG`

3. Restart backend (it should auto-connect now)

## Quick Test Script

Save this as `test-connection.ps1`:

```powershell
# Test PostgreSQL
Write-Host "Testing PostgreSQL..."
$env:PGPASSWORD="your_password"
psql -U postgres -d piplanning_main -c "SELECT 'PostgreSQL OK' as status;" 2>&1

# Test Redis
Write-Host "`nTesting Redis..."
redis-cli ping 2>&1
```

