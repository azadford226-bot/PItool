# Reset PostgreSQL Password - Step by Step

## Quick Method (Recommended)

### Step 1: Stop PostgreSQL Service
Open PowerShell **as Administrator** and run:
```powershell
Stop-Service postgresql-x64-18
```

### Step 2: Edit pg_hba.conf
```powershell
notepad "C:\Program Files\PostgreSQL\18\data\pg_hba.conf"
```

### Step 3: Find and Modify
Find this line (near the bottom):
```
local   all   postgres   md5
```

Change it to:
```
local   all   postgres   trust
```

**Save and close** the file.

### Step 4: Start PostgreSQL
```powershell
Start-Service postgresql-x64-18
```

### Step 5: Connect and Set Password
```powershell
psql -U postgres
```

Once connected, run:
```sql
ALTER USER postgres PASSWORD 'postgres';
\q
```

### Step 6: Revert pg_hba.conf (IMPORTANT for Security)
Edit the file again and change back to:
```
local   all   postgres   md5
```

Or better yet:
```
local   all   postgres   scram-sha-256
```

Save and restart PostgreSQL:
```powershell
Restart-Service postgresql-x64-18
```

### Step 7: Test Connection
```powershell
$env:PGPASSWORD="postgres"
psql -U postgres -c "SELECT 'Success!' as status;"
```

### Step 8: Restart Backend
```powershell
.\start-backend.ps1
```

## Alternative: Use pgAdmin

If you have pgAdmin installed:
1. Open pgAdmin
2. Connect to localhost (it may remember the password)
3. Right-click on "Login/Group Roles" → "postgres"
4. Go to "Definition" tab
5. Set password to: `postgres`
6. Save

## After Password is Set

Once the password is working:
1. Backend should connect automatically
2. Login at: http://localhost:5173
3. Use credentials:
   - Email: admin@piplanning.com
   - Password: admin123

