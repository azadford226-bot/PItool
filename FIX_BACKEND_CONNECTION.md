# Fix Backend Connection Issue

## Problem
The backend can't connect to PostgreSQL because of password authentication failure.

## Quick Fix

### Step 1: Find/Set PostgreSQL Password

Open a new PowerShell window and run:

```powershell
psql -U postgres
```

If it asks for a password:
- Try common passwords: `postgres`, `admin`, `password`, or press Enter
- If none work, you'll need to reset the password

### Step 2: Reset Password (if needed)

Once connected to psql, run:

```sql
ALTER USER postgres PASSWORD 'postgres';
\q
```

### Step 3: Update .env File

Make sure `backend/.env` has:

```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/piplanning_main
```

(Replace `postgres` with your actual password if different)

### Step 4: Restart Backend

```powershell
.\start-backend.ps1
```

Or manually:
```powershell
cd backend
npm run dev
```

## Alternative: Use Windows Authentication

If PostgreSQL is configured for Windows authentication, update `backend/.env`:

```
DATABASE_URL=postgresql://YOUR_WINDOWS_USERNAME@localhost:5432/piplanning_main
```

## Verify Connection

Test if backend is running:
```powershell
curl http://localhost:3001/health
```

Or open in browser: http://localhost:3001/health

## Login Credentials (Once Backend is Running)

- **Email**: admin@piplanning.com
- **Password**: admin123
- **URL**: http://localhost:5173

