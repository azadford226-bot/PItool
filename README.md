# PI Planning & Sprint Planning SaaS Platform

A comprehensive cloud-hosted SaaS platform for SAFe Program Increment (PI) Planning, Sprint Planning, and Agile Release Train (ART) management with bi-directional integration to IBM RTC and Atlassian Jira.

## Features

### Core Planning
- **PI Planning Workspace**: Real-time collaborative planning with team breakout boards
- **Sprint Planning**: Team-level sprint planning with capacity management
- **Program Board**: Visual dependency tracking and milestone management
- **Risks & ROAM**: Risk management with Resolve, Own, Accept, Mitigate workflow
- **Confidence Vote**: Team and ART-level confidence voting

### Multi-Tenant Architecture
- **Instance-per-company**: Isolated tenant instances with dedicated databases
- **Tenant Lifecycle**: Trial, Active, Suspended, Terminated states
- **Automated Provisioning**: Infrastructure as Code tenant provisioning

### Integrations
- **Jira Integration**: Bi-directional sync with field mapping and webhooks
- **IBM RTC/ELM Integration**: OSLC/REST API integration with scheduled sync
- **Multiple Sync Modes**: Reference-only, bi-directional, or tool-as-master

### Enterprise Features
- **SSO Support**: OIDC/SAML authentication with MFA
- **RBAC**: Role-based access control with tenant-scoped permissions
- **Audit Logging**: Comprehensive audit trails for compliance
- **Billing & Subscriptions**: Per-seat pricing with Stripe integration
- **Export & Reporting**: PDF, PPT, CSV exports for plans and reports

## Tech Stack

### Backend
- Node.js + TypeScript
- Express.js (REST API)
- PostgreSQL (with per-tenant databases)
- Socket.io (real-time collaboration)
- Passport.js (authentication)
- Bull (job queues for integrations)

### Frontend
- React + TypeScript
- Vite (build tool)
- React Router (routing)
- Socket.io Client (real-time)
- Material-UI / Tailwind CSS (UI components)
- React Query (data fetching)

## Project Structure

```
.
├── backend/          # Backend API and services
│   ├── src/
│   │   ├── api/     # REST API routes
│   │   ├── services/ # Business logic
│   │   ├── models/  # Database models
│   │   ├── integrations/ # Jira/RTC connectors
│   │   └── middleware/ # Auth, tenant isolation, etc.
│   └── migrations/  # Database migrations
├── frontend/        # React frontend application
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── hooks/
│   │   └── services/
└── infrastructure/  # IaC (Terraform/CloudFormation)
```

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL 14+
- Redis (for job queues and caching)

### Installation

```bash
# Install dependencies
npm install

# Set up environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Run database migrations
cd backend
npm run migrate

# Start development servers
npm run dev
```

### Environment Variables

#### Backend (.env)
```
NODE_ENV=development
PORT=3001
DATABASE_URL=postgresql://user:pass@localhost:5432/piplanning
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
OIDC_CLIENT_ID=...
OIDC_CLIENT_SECRET=...
SAML_ENTRY_POINT=...
STRIPE_SECRET_KEY=...
```

#### Frontend (.env)
```
VITE_API_URL=http://localhost:3001
VITE_WS_URL=ws://localhost:3001
```

## Development

```bash
# Run both backend and frontend
npm run dev

# Run only backend
npm run dev:backend

# Run only frontend
npm run dev:frontend
```

## Testing

```bash
npm test
```

## Deployment

The platform supports containerized deployment with:
- Docker & Docker Compose (local/dev)
- Kubernetes (production)
- Terraform/CloudFormation (infrastructure)

See `infrastructure/` directory for deployment configurations.

## License

Proprietary - All rights reserved

