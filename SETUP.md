# Setup Guide

## Prerequisites

- Node.js 18+ and npm 9+
- PostgreSQL 14+
- Redis 7+
- Docker and Docker Compose (optional, for containerized setup)

## Local Development Setup

### 1. Clone and Install Dependencies

```bash
# Install root dependencies
npm install

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

### 2. Database Setup

#### Main Database (for tenant management)

```bash
# Create main database
createdb piplanning_main

# Or using psql
psql -U postgres -c "CREATE DATABASE piplanning_main;"
```

#### Run Migrations

```bash
cd backend

# Run main database migrations
psql -U postgres -d piplanning_main -f migrations/001_initial_schema.sql
```

### 3. Environment Variables

#### Backend

Create `backend/.env`:

```env
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/piplanning_main
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-super-secret-jwt-key-change-in-production
CORS_ORIGIN=http://localhost:5173
```

#### Frontend

Create `frontend/.env`:

```env
VITE_API_URL=http://localhost:3001/api/v1
VITE_WS_URL=ws://localhost:3001
```

### 4. Start Services

#### Option A: Docker Compose (Recommended)

```bash
docker-compose up
```

This will start:
- PostgreSQL (main database)
- Redis
- Backend API (port 3001)
- Frontend (port 5173)

#### Option B: Manual Start

Terminal 1 - Redis:
```bash
redis-server
```

Terminal 2 - Backend:
```bash
cd backend
npm run dev
```

Terminal 3 - Frontend:
```bash
cd frontend
npm run dev
```

### 5. Create First Tenant (Manual)

For development, you can manually create a tenant in the main database:

```sql
INSERT INTO tenants (
  id, name, domain, status, db_host, db_port, db_name, db_user, db_password
) VALUES (
  'dev-tenant-1',
  'Development Tenant',
  'dev-tenant-1.local',
  'active',
  'localhost',
  5432,
  'tenant_dev_tenant_1',
  'postgres',
  'postgres'
);

-- Create tenant database
CREATE DATABASE tenant_dev_tenant_1;

-- Run tenant schema on tenant database
\c tenant_dev_tenant_1
\i backend/migrations/002_tenant_schema.sql
```

### 6. Create First User

Access the API at `http://localhost:3001/api/v1` and register a user:

```bash
curl -X POST http://localhost:3001/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -H "X-Tenant-ID: dev-tenant-1" \
  -d '{
    "email": "admin@example.com",
    "password": "password123",
    "firstName": "Admin",
    "lastName": "User"
  }'
```

Or use the frontend at `http://localhost:5173`.

## Production Deployment

### Architecture

- **Multi-tenant**: Each customer gets a dedicated database
- **Instance-per-company**: Isolated deployments per tenant (optional, can use shared infrastructure)
- **Containerized**: Docker/Kubernetes ready

### Deployment Steps

1. **Infrastructure Setup**
   - Provision PostgreSQL cluster
   - Provision Redis cluster
   - Set up load balancer
   - Configure domain routing (subdomain per tenant)

2. **Application Deployment**
   - Build Docker images
   - Deploy to Kubernetes/ECS/Docker Swarm
   - Configure environment variables
   - Set up SSL/TLS certificates

3. **Tenant Provisioning**
   - Use admin API to provision tenants
   - Automated database creation
   - Domain configuration

4. **Monitoring & Logging**
   - Set up application monitoring
   - Configure log aggregation
   - Set up alerts

## Key Features Implemented

✅ Multi-tenant architecture with instance-per-company isolation
✅ Database schema for all core entities
✅ Authentication and authorization (JWT, RBAC)
✅ REST API with tenant isolation middleware
✅ Real-time collaboration (Socket.IO)
✅ Jira integration service
✅ RTC/ELM integration service
✅ Frontend React application with routing
✅ Docker Compose setup

## Next Steps

1. **Complete Frontend Features**
   - PI Planning workspace UI
   - Program Board visualization
   - Sprint planning interface
   - Integration management UI

2. **Complete Backend Features**
   - Tenant provisioning automation
   - Sync job processing (Bull queues)
   - Export functionality (PDF, PPT, CSV)
   - Billing integration (Stripe)

3. **Testing**
   - Unit tests
   - Integration tests
   - E2E tests

4. **Documentation**
   - API documentation
   - User guides
   - Admin guides

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running: `pg_isready`
- Check connection string in `.env`
- Verify database exists

### Redis Connection Issues

- Verify Redis is running: `redis-cli ping`
- Check REDIS_URL in `.env`

### Tenant Resolution Issues

- Ensure `X-Tenant-ID` header is set
- Or configure subdomain routing
- Verify tenant exists in main database

### CORS Issues

- Check CORS_ORIGIN in backend `.env`
- Ensure frontend URL matches

