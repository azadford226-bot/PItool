# Architecture Overview

## System Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Load Balancer / API Gateway              │
│                  (Subdomain-based routing)                  │
└──────────────────────┬──────────────────────────────────────┘
                      │
        ┌─────────────┴─────────────┐
        │                           │
   ┌────▼────┐                 ┌────▼────┐
   │ Frontend │                 │ Backend │
   │  (React) │                 │  (Node) │
   └──────────┘                 └────┬────┘
                                     │
        ┌────────────────────────────┼────────────────────────┐
        │                            │                        │
   ┌────▼────┐                  ┌────▼────┐            ┌─────▼─────┐
   │   Main   │                  │ Tenant  │            │   Redis   │
   │ Database │                  │Database │            │  (Cache)  │
   │(Tenants) │                  │  (Per   │            │           │
   │          │                  │ Tenant) │            │           │
   └──────────┘                  └─────────┘            └───────────┘
        │
        │
   ┌────▼────────────────────────────────────┐
   │     External Integrations                │
   │  ┌──────────┐      ┌──────────┐        │
   │  │   Jira   │      │   RTC    │        │
   │  └──────────┘      └──────────┘        │
   └─────────────────────────────────────────┘
```

## Multi-Tenant Architecture

### Instance-per-Company Model

Each tenant (customer company) gets:
- **Dedicated Database**: Isolated PostgreSQL database
- **Logical Isolation**: Tenant ID enforced at application layer
- **Shared Infrastructure**: Compute resources shared (can be dedicated per plan)

### Tenant Resolution

1. **Subdomain-based**: `company.piplanning.com` → resolves to tenant
2. **Header-based**: `X-Tenant-ID` header for API clients
3. **JWT-based**: Tenant ID embedded in authentication token

### Data Isolation

- **Database Level**: Separate database per tenant
- **Application Level**: Tenant middleware enforces isolation
- **Row Level**: All tables include `tenant_id` column

## Database Schema

### Main Database (Tenant Management)

- `tenants`: Tenant records with database connection info
- `tenant_provisioning_log`: Provisioning audit trail

### Tenant Database (Per Customer)

#### Core Entities
- `users`, `user_roles`: Authentication and authorization
- `teams`, `team_members`: Team structure
- `arts`: Agile Release Trains

#### Planning Entities
- `pis`: Program Increments
- `iterations`: Sprints/Iterations
- `work_items`: Epics, Features, Stories, etc.
- `pi_objectives`, `team_objectives`: Objectives and business value
- `dependencies`: Cross-team dependencies
- `risks`: Risk management with ROAM
- `milestones`: Key dates and events

#### Integration Entities
- `integration_configs`: Jira/RTC connection configs
- `external_links`: Links to external work items
- `sync_jobs`: Sync job tracking

#### Supporting Entities
- `comments`: Comments on artifacts
- `notifications`: User notifications
- `audit_logs`: Audit trail
- `subscriptions`, `invoices`: Billing

## API Architecture

### REST API Structure

```
/api/v1/
  ├── auth/          # Authentication
  ├── tenants/       # Tenant management
  ├── users/         # User management
  ├── arts/          # Agile Release Trains
  ├── pis/           # Program Increments
  ├── sprints/       # Sprint/Iteration planning
  ├── work-items/    # Work item management
  ├── integrations/  # Jira/RTC integration
  ├── dashboards/    # Analytics and reporting
  ├── billing/       # Subscription and billing
  └── admin/         # Platform administration
```

### Real-Time Communication

- **Socket.IO**: Real-time collaboration
- **Rooms**: Per-PI rooms for planning sessions
- **Events**: Plan updates, presence, notifications

## Integration Architecture

### Jira Integration

- **Authentication**: OAuth 2.0, API tokens, Basic auth
- **Sync Modes**: Reference-only, bi-directional, tool-as-master
- **Field Mapping**: Configurable field mappings
- **Webhooks**: Real-time updates from Jira
- **Polling**: Fallback for systems without webhooks

### RTC/ELM Integration

- **Authentication**: Basic auth, OAuth
- **Protocol**: OSLC (Open Services for Lifecycle Collaboration)
- **Sync**: Scheduled polling (RTC doesn't support webhooks)
- **Query-based**: OSLC Query syntax for work items

## Security Architecture

### Authentication

- **JWT Tokens**: Stateless authentication
- **SSO Support**: OIDC/SAML for enterprise
- **MFA**: Enforced via IdP (enterprise tier)

### Authorization

- **RBAC**: Role-based access control
- **Tenant Scoping**: All queries filtered by tenant
- **Permission Checks**: Middleware enforces permissions

### Data Security

- **Encryption at Rest**: Database encryption
- **Encryption in Transit**: TLS 1.3
- **Secret Management**: Encrypted credentials storage
- **Audit Logging**: Comprehensive audit trails

## Deployment Architecture

### Containerization

- **Backend**: Node.js container
- **Frontend**: Nginx container (production)
- **Database**: PostgreSQL containers (per tenant or shared)
- **Redis**: Cache and job queue

### Orchestration

- **Kubernetes**: Recommended for production
- **Docker Compose**: Development and small deployments
- **Auto-scaling**: Horizontal scaling for API servers

### Infrastructure as Code

- **Terraform/CloudFormation**: Infrastructure provisioning
- **Tenant Provisioning**: Automated database and resource creation
- **CI/CD**: Automated deployment pipelines

## Scalability Considerations

### Horizontal Scaling

- **Stateless API**: Backend can scale horizontally
- **Database Connection Pooling**: Per-tenant pools
- **Redis Clustering**: Shared cache and job queues

### Performance Optimization

- **Caching**: Redis for frequently accessed data
- **Database Indexing**: Optimized indexes on tenant_id and common queries
- **Query Optimization**: Efficient queries with proper joins
- **Pagination**: All list endpoints support pagination

## Monitoring and Observability

### Logging

- **Structured Logging**: JSON logs with context
- **Tenant Isolation**: Logs tagged with tenant ID
- **Centralized Logging**: Aggregated log collection

### Metrics

- **Application Metrics**: Request latency, error rates
- **Business Metrics**: Active users, PIs created, sync jobs
- **Infrastructure Metrics**: CPU, memory, database connections

### Tracing

- **Distributed Tracing**: Request tracing across services
- **Integration Tracing**: Track sync job execution

## Disaster Recovery

### Backup Strategy

- **Database Backups**: Per-tenant database backups
- **Point-in-Time Recovery**: Transaction log backups
- **Backup Retention**: Configurable per plan

### Recovery Procedures

- **RPO**: Recovery Point Objective (data loss tolerance)
- **RTO**: Recovery Time Objective (downtime tolerance)
- **Failover**: Automated failover for high availability

