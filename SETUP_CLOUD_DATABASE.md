# Setup Cloud Database (Free Options)

## Recommended Free Database Services

### Option 1: Supabase (Recommended - PostgreSQL)
- **URL**: https://supabase.com
- **Free Tier**: 500MB database, unlimited API requests
- **Setup**:
  1. Sign up at https://supabase.com
  2. Create a new project
  3. Go to Settings → Database
  4. Copy the connection string (URI format)
  5. Update `backend/.env` with the connection string

### Option 2: Neon (Serverless PostgreSQL)
- **URL**: https://neon.tech
- **Free Tier**: 3GB storage, unlimited projects
- **Setup**:
  1. Sign up at https://neon.tech
  2. Create a new project
  3. Copy the connection string
  4. Update `backend/.env`

### Option 3: Railway (PostgreSQL)
- **URL**: https://railway.app
- **Free Tier**: $5 credit/month
- **Setup**:
  1. Sign up at https://railway.app
  2. Create new project → Add PostgreSQL
  3. Copy connection string
  4. Update `backend/.env`

### Option 4: ElephantSQL (PostgreSQL)
- **URL**: https://www.elephantsql.com
- **Free Tier**: 20MB database
- **Setup**:
  1. Sign up at https://www.elephantsql.com
  2. Create instance (Tiny Turtle - Free)
  3. Copy connection string
  4. Update `backend/.env`

## Connection String Format

All services provide a connection string like:
```
postgresql://username:password@host:port/database
```

Update `backend/.env`:
```
DATABASE_URL=postgresql://username:password@host:port/database
```

## After Setup

1. Run migrations on cloud database
2. Restart backend
3. Application will use cloud database instead of local

