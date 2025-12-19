# Setting PostgreSQL Password - Step by Step

## Current Status
✅ `.env` file is configured with password "postgres"
⚠️ Need to verify/set the password in PostgreSQL

## Method 1: Interactive Setup (Recommended)

1. **Open a new PowerShell or Command Prompt window**

2. **Connect to PostgreSQL:**
   ```powershell
   psql -U postgres
   ```
   
   If it prompts for a password:
   - Try: `postgres`
   - Or try: (press Enter for no password)
   - Or try: Your Windows password

3. **Once connected, set the password:**
   ```sql
   ALTER USER postgres PASSWORD 'postgres';
   ```

4. **Create the database:**
   ```sql
   CREATE DATABASE piplanning_main;
   ```

5. **Exit psql:**
   ```sql
   \q
   ```

6. **Run migrations:**
   ```powershell
   cd backend
   $env:PGPASSWORD="postgres"
   psql -U postgres -d piplanning_main -f migrations\001_initial_schema.sql
   ```

## Method 2: Using pgAdmin (GUI)

1. Open pgAdmin (if installed)
2. Connect to localhost server
3. Right-click on "Login/Group Roles" → "postgres"
4. Go to "Definition" tab
5. Set password to: `postgres`
6. Save

## Method 3: Windows Authentication

If PostgreSQL is configured for Windows authentication:

1. Update `backend/.env`:
   ```
   DATABASE_URL=postgresql://YOUR_WINDOWS_USERNAME@localhost:5432/piplanning_main
   ```

2. Or use your Windows username:
   ```
   DATABASE_URL=postgresql://$env:USERNAME@localhost:5432/piplanning_main
   ```

## Verify Connection

After setting password, test:
```powershell
$env:PGPASSWORD="postgres"
psql -U postgres -c "SELECT version();"
```

If successful, you should see PostgreSQL version info.

## Quick Command Reference

```powershell
# Set password environment variable
$env:PGPASSWORD="postgres"

# Test connection
psql -U postgres -c "SELECT 1;"

# Create database
psql -U postgres -c "CREATE DATABASE piplanning_main;"

# Run migrations
cd backend
psql -U postgres -d piplanning_main -f migrations\001_initial_schema.sql
```

