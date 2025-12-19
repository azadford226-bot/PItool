-- Tenant database schema
-- This runs on each tenant's dedicated database

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash TEXT,
    first_name VARCHAR(255) NOT NULL,
    last_name VARCHAR(255) NOT NULL,
    tenant_id VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, inactive, suspended
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_tenant ON users(tenant_id);

-- Roles
CREATE TABLE IF NOT EXISTS user_roles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(100) NOT NULL, -- platform_super_admin, org_admin, rte, product_manager, scrum_master, product_owner, team_member, stakeholder, etc.
    tenant_id VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, role, tenant_id)
);

CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_tenant ON user_roles(tenant_id);

-- Teams
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    tenant_id VARCHAR(255) NOT NULL,
    art_id UUID, -- References arts table
    velocity_config JSONB DEFAULT '{}'::jsonb, -- story points per sprint, focus factor, etc.
    working_agreements TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_teams_tenant ON teams(tenant_id);
CREATE INDEX idx_teams_art ON teams(art_id);

-- Team Members
CREATE TABLE IF NOT EXISTS team_members (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(100), -- scrum_master, product_owner, developer, tester, etc.
    capacity_hours_per_sprint INTEGER,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(team_id, user_id)
);

CREATE INDEX idx_team_members_team ON team_members(team_id);
CREATE INDEX idx_team_members_user ON team_members(user_id);

-- Agile Release Trains (ARTs)
CREATE TABLE IF NOT EXISTS arts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    tenant_id VARCHAR(255) NOT NULL,
    description TEXT,
    pi_cadence_days INTEGER DEFAULT 91, -- Default 13 weeks
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_arts_tenant ON arts(tenant_id);

-- Program Increments (PIs)
CREATE TABLE IF NOT EXISTS pis (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    art_id UUID NOT NULL REFERENCES arts(id) ON DELETE CASCADE,
    tenant_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'draft', -- draft, in_planning, committed, in_execution, completed, archived
    confidence_vote_average DECIMAL(3,2),
    confidence_vote_count INTEGER DEFAULT 0,
    committed_at TIMESTAMP,
    committed_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_pis_art ON pis(art_id);
CREATE INDEX idx_pis_tenant ON pis(tenant_id);
CREATE INDEX idx_pis_status ON pis(status);
CREATE INDEX idx_pis_dates ON pis(start_date, end_date);

-- Iterations/Sprints
CREATE TABLE IF NOT EXISTS iterations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pi_id UUID NOT NULL REFERENCES pis(id) ON DELETE CASCADE,
    tenant_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    iteration_number INTEGER NOT NULL,
    is_ip_sprint BOOLEAN DEFAULT FALSE, -- Innovation & Planning sprint
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(pi_id, iteration_number)
);

CREATE INDEX idx_iterations_pi ON iterations(pi_id);
CREATE INDEX idx_iterations_tenant ON iterations(tenant_id);
CREATE INDEX idx_iterations_dates ON iterations(start_date, end_date);

-- Work Items (Epic, Feature, Story, Enabler, Bug, Task)
CREATE TABLE IF NOT EXISTS work_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- epic, feature, story, enabler, bug, task, spike
    title VARCHAR(500) NOT NULL,
    description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'backlog', -- backlog, in_progress, done, blocked, etc.
    priority VARCHAR(50), -- high, medium, low
    story_points INTEGER,
    effort_hours DECIMAL(10,2),
    parent_id UUID REFERENCES work_items(id) ON DELETE SET NULL,
    art_id UUID REFERENCES arts(id),
    pi_id UUID REFERENCES pis(id),
    iteration_id UUID REFERENCES iterations(id),
    team_id UUID REFERENCES teams(id),
    assignee_id UUID REFERENCES users(id),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    external_id VARCHAR(255), -- ID from Jira/RTC
    external_url TEXT, -- Link to Jira/RTC
    metadata JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX idx_work_items_tenant ON work_items(tenant_id);
CREATE INDEX idx_work_items_type ON work_items(type);
CREATE INDEX idx_work_items_status ON work_items(status);
CREATE INDEX idx_work_items_parent ON work_items(parent_id);
CREATE INDEX idx_work_items_art ON work_items(art_id);
CREATE INDEX idx_work_items_pi ON work_items(pi_id);
CREATE INDEX idx_work_items_iteration ON work_items(iteration_id);
CREATE INDEX idx_work_items_team ON work_items(team_id);
CREATE INDEX idx_work_items_external ON work_items(external_id);

-- PI Objectives
CREATE TABLE IF NOT EXISTS pi_objectives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pi_id UUID NOT NULL REFERENCES pis(id) ON DELETE CASCADE,
    tenant_id VARCHAR(255) NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    business_value INTEGER, -- 1-10 scale
    is_stretch BOOLEAN DEFAULT FALSE,
    confidence_percentage INTEGER, -- 0-100
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_pi_objectives_pi ON pi_objectives(pi_id);
CREATE INDEX idx_pi_objectives_tenant ON pi_objectives(tenant_id);

-- Feature to Objective mapping
CREATE TABLE IF NOT EXISTS feature_objectives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    feature_id UUID NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
    objective_id UUID NOT NULL REFERENCES pi_objectives(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(feature_id, objective_id)
);

CREATE INDEX idx_feature_objectives_feature ON feature_objectives(feature_id);
CREATE INDEX idx_feature_objectives_objective ON feature_objectives(objective_id);

-- Team Objectives
CREATE TABLE IF NOT EXISTS team_objectives (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    pi_id UUID NOT NULL REFERENCES pis(id) ON DELETE CASCADE,
    tenant_id VARCHAR(255) NOT NULL,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    business_value INTEGER,
    is_stretch BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_team_objectives_team ON team_objectives(team_id);
CREATE INDEX idx_team_objectives_pi ON team_objectives(pi_id);

-- Dependencies
CREATE TABLE IF NOT EXISTS dependencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    source_type VARCHAR(50) NOT NULL, -- work_item, team, iteration
    source_id UUID NOT NULL,
    target_type VARCHAR(50) NOT NULL,
    target_id UUID NOT NULL,
    dependency_type VARCHAR(50) NOT NULL DEFAULT 'blocking', -- blocking, related, external
    status VARCHAR(50) NOT NULL DEFAULT 'open', -- open, in_progress, resolved
    needed_by_date DATE,
    owner_id UUID REFERENCES users(id),
    description TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_dependencies_tenant ON dependencies(tenant_id);
CREATE INDEX idx_dependencies_source ON dependencies(source_type, source_id);
CREATE INDEX idx_dependencies_target ON dependencies(target_type, target_id);
CREATE INDEX idx_dependencies_status ON dependencies(status);

-- Risks
CREATE TABLE IF NOT EXISTS risks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    pi_id UUID REFERENCES pis(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    roam_state VARCHAR(50) NOT NULL DEFAULT 'open', -- resolve, own, accept, mitigate
    owner_id UUID REFERENCES users(id),
    due_date DATE,
    status VARCHAR(50) NOT NULL DEFAULT 'open', -- open, in_progress, resolved, closed
    impact VARCHAR(50), -- high, medium, low
    probability VARCHAR(50), -- high, medium, low
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_risks_tenant ON risks(tenant_id);
CREATE INDEX idx_risks_pi ON risks(pi_id);
CREATE INDEX idx_risks_roam ON risks(roam_state);
CREATE INDEX idx_risks_status ON risks(status);

-- Milestones
CREATE TABLE IF NOT EXISTS milestones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    pi_id UUID REFERENCES pis(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    date DATE NOT NULL,
    type VARCHAR(50), -- release, demo, go_live, etc.
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_milestones_tenant ON milestones(tenant_id);
CREATE INDEX idx_milestones_pi ON milestones(pi_id);
CREATE INDEX idx_milestones_date ON milestones(date);

-- Confidence Votes
CREATE TABLE IF NOT EXISTS confidence_votes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pi_id UUID NOT NULL REFERENCES pis(id) ON DELETE CASCADE,
    team_id UUID REFERENCES teams(id),
    user_id UUID REFERENCES users(id),
    tenant_id VARCHAR(255) NOT NULL,
    vote INTEGER NOT NULL, -- 1-5 scale (configurable)
    is_anonymous BOOLEAN DEFAULT FALSE,
    comment TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(pi_id, team_id, user_id) -- One vote per team/user per PI
);

CREATE INDEX idx_confidence_votes_pi ON confidence_votes(pi_id);
CREATE INDEX idx_confidence_votes_team ON confidence_votes(team_id);
CREATE INDEX idx_confidence_votes_user ON confidence_votes(user_id);

-- Comments
CREATE TABLE IF NOT EXISTS comments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    entity_type VARCHAR(50) NOT NULL, -- pi, sprint, work_item, dependency, risk
    entity_id UUID NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    content TEXT NOT NULL,
    mentions JSONB, -- Array of user IDs mentioned
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_comments_tenant ON comments(tenant_id);
CREATE INDEX idx_comments_entity ON comments(entity_type, entity_id);
CREATE INDEX idx_comments_user ON comments(user_id);

-- Notifications
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT,
    entity_type VARCHAR(50),
    entity_id UUID,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(user_id, read);
CREATE INDEX idx_notifications_tenant ON notifications(tenant_id);

-- Integration Configurations
CREATE TABLE IF NOT EXISTS integration_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL, -- jira, rtc
    name VARCHAR(255) NOT NULL,
    base_url TEXT NOT NULL,
    auth_type VARCHAR(50) NOT NULL, -- oauth, token, basic
    credentials JSONB NOT NULL, -- Encrypted credentials
    sync_mode VARCHAR(50) NOT NULL DEFAULT 'bidirectional', -- reference_only, bidirectional, tool_as_master
    sync_schedule VARCHAR(100), -- Cron expression for scheduled sync
    field_mappings JSONB DEFAULT '{}'::jsonb,
    project_mappings JSONB DEFAULT '[]'::jsonb,
    webhook_url TEXT,
    webhook_secret TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- active, inactive, error
    last_sync_at TIMESTAMP,
    last_sync_status VARCHAR(50),
    last_sync_error TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_integration_configs_tenant ON integration_configs(tenant_id);
CREATE INDEX idx_integration_configs_type ON integration_configs(type);

-- Sync Jobs
CREATE TABLE IF NOT EXISTS sync_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    integration_id UUID NOT NULL REFERENCES integration_configs(id) ON DELETE CASCADE,
    job_type VARCHAR(50) NOT NULL, -- full_sync, incremental_sync, webhook
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, running, completed, failed
    items_synced INTEGER DEFAULT 0,
    items_failed INTEGER DEFAULT 0,
    error_message TEXT,
    started_at TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_sync_jobs_tenant ON sync_jobs(tenant_id);
CREATE INDEX idx_sync_jobs_integration ON sync_jobs(integration_id);
CREATE INDEX idx_sync_jobs_status ON sync_jobs(status);

-- External Links (Jira/RTC work items linked to internal items)
CREATE TABLE IF NOT EXISTS external_links (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    integration_id UUID NOT NULL REFERENCES integration_configs(id) ON DELETE CASCADE,
    work_item_id UUID NOT NULL REFERENCES work_items(id) ON DELETE CASCADE,
    external_id VARCHAR(255) NOT NULL,
    external_url TEXT,
    sync_direction VARCHAR(50) NOT NULL DEFAULT 'bidirectional', -- pull_only, push_only, bidirectional
    last_synced_at TIMESTAMP,
    sync_status VARCHAR(50),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(integration_id, external_id)
);

CREATE INDEX idx_external_links_tenant ON external_links(tenant_id);
CREATE INDEX idx_external_links_work_item ON external_links(work_item_id);
CREATE INDEX idx_external_links_integration ON external_links(integration_id);
CREATE INDEX idx_external_links_external ON external_links(external_id);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    changes JSONB, -- Before/after state
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_tenant ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at);

-- Subscriptions (billing)
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    plan_name VARCHAR(100) NOT NULL,
    status VARCHAR(50) NOT NULL, -- active, canceled, past_due, trialing
    current_period_start TIMESTAMP NOT NULL,
    current_period_end TIMESTAMP NOT NULL,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    stripe_subscription_id VARCHAR(255),
    stripe_customer_id VARCHAR(255),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_tenant ON subscriptions(tenant_id);
CREATE INDEX idx_subscriptions_status ON subscriptions(status);
CREATE INDEX idx_subscriptions_stripe ON subscriptions(stripe_subscription_id);

-- Invoices
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    subscription_id UUID REFERENCES subscriptions(id),
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(10) DEFAULT 'USD',
    status VARCHAR(50) NOT NULL, -- draft, open, paid, void, uncollectible
    stripe_invoice_id VARCHAR(255),
    invoice_pdf_url TEXT,
    period_start TIMESTAMP,
    period_end TIMESTAMP,
    paid_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX idx_invoices_subscription ON invoices(subscription_id);
CREATE INDEX idx_invoices_status ON invoices(status);

-- Usage Metrics (for billing)
CREATE TABLE IF NOT EXISTS usage_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tenant_id VARCHAR(255) NOT NULL,
    metric_type VARCHAR(50) NOT NULL, -- active_users, api_calls, storage_gb
    value DECIMAL(10,2) NOT NULL,
    period_start TIMESTAMP NOT NULL,
    period_end TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_usage_metrics_tenant ON usage_metrics(tenant_id);
CREATE INDEX idx_usage_metrics_type ON usage_metrics(metric_type);
CREATE INDEX idx_usage_metrics_period ON usage_metrics(period_start, period_end);

