# Quick Start Guide

## Current Status

✅ **Frontend**: Running on http://localhost:5173
❌ **Backend**: Not running (database connection issue)

## Prerequisites

Before starting the application, you need:

1. **PostgreSQL** - Database server
2. **Redis** - Cache and job queue

## Setup Steps

### Option 1: Using Docker Compose (Recommended)

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres-main redis

# Wait a few seconds for services to start
# Then start the application
npm run dev
```

### Option 2: Manual Setup

#### 1. Install and Start PostgreSQL

- Download from https://www.postgresql.org/download/
- Start PostgreSQL service
- Create database:
  ```sql
  CREATE DATABASE piplanning_main;
  ```

#### 2. Install and Start Redis

- Download from https://redis.io/download
- Or use: `choco install redis` (Windows)
- Start Redis: `redis-server`

#### 3. Configure Environment

Create `backend/.env` file:
```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/piplanning_main
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars
```

#### 4. Run Database Migrations

```bash
cd backend
# Run main database schema
psql -U postgres -d piplanning_main -f migrations/001_initial_schema.sql
```

#### 5. Start Application

```bash
# From root directory
npm run dev
```

## Verify Installation

1. **Frontend**: Open http://localhost:5173
2. **Backend Health**: http://localhost:3001/health
3. **Backend API**: http://localhost:3001/api/v1

## Troubleshooting

### Database Connection Error

Error: `SASL: SCRAM-SERVER-FIRST-MESSAGE: client password must be a string`

**Solution**: 
- Check your `DATABASE_URL` in `backend/.env`
- Ensure PostgreSQL is running
- Verify database exists: `psql -U postgres -l`
- Test connection: `psql -U postgres -d piplanning_main`

### Redis Connection Error

**Solution**:
- Ensure Redis is running: `redis-cli ping` (should return PONG)
- Check `REDIS_URL` in `backend/.env`

### Port Already in Use

**Solution**:
- Backend (3001): Change `PORT` in `backend/.env`
- Frontend (5173): Change port in `frontend/vite.config.ts`

## Next Steps After Startup

1. Create a tenant (via admin API or manually in database)
2. Create a user account
3. Start using the PI Planning platform!

