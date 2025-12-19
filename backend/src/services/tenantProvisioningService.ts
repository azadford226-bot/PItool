import { Pool } from 'pg';
import { getMainPool } from '../database/connection';
import { createLogger } from '../utils/logger';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const logger = createLogger('TenantProvisioning');

export interface TenantProvisioningRequest {
  id: string;
  name: string;
  domain: string;
  dbConfig: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
}

export class TenantProvisioningService {
  /**
   * Provision a new tenant with dedicated database
   */
  async provisionTenant(request: TenantProvisioningRequest): Promise<void> {
    const mainPool = getMainPool();

    try {
      // 1. Create tenant record in main database
      await mainPool.query(
        `INSERT INTO tenants (
          id, name, domain, status, db_host, db_port, db_name, db_user, db_password
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          request.id,
          request.name,
          request.domain,
          'trial',
          request.dbConfig.host,
          request.dbConfig.port,
          request.dbConfig.database,
          request.dbConfig.user,
          request.dbConfig.password,
        ]
      );

      logger.info(`Tenant record created: ${request.id}`);

      // 2. Create dedicated database
      await this.createTenantDatabase(request.dbConfig);

      // 3. Run tenant schema migrations
      await this.runTenantMigrations(request.dbConfig);

      // 4. Initialize default data (roles, settings, etc.)
      await this.initializeTenantData(request.dbConfig, request.id);

      // 5. Log provisioning success
      await mainPool.query(
        `INSERT INTO tenant_provisioning_log (tenant_id, status, message)
         VALUES ($1, 'completed', 'Tenant provisioned successfully')`,
        [request.id]
      );

      logger.info(`Tenant ${request.id} provisioned successfully`);
    } catch (error) {
      logger.error(`Failed to provision tenant ${request.id}`, error);

      // Log failure
      await mainPool.query(
        `INSERT INTO tenant_provisioning_log (tenant_id, status, message)
         VALUES ($1, 'failed', $2)`,
        [request.id, (error as Error).message]
      ).catch(() => {}); // Ignore logging errors

      throw error;
    }
  }

  private async createTenantDatabase(dbConfig: any): Promise<void> {
    // This would typically use a database admin connection
    // For production, use a service account with CREATE DATABASE privileges
    const adminPool = new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: 'postgres', // Connect to default database
    });

    try {
      await adminPool.query(`CREATE DATABASE ${dbConfig.database}`);
      logger.info(`Database created: ${dbConfig.database}`);
    } finally {
      await adminPool.end();
    }
  }

  private async runTenantMigrations(dbConfig: any): Promise<void> {
    // Connect to tenant database
    const tenantPool = new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user,
      password: dbConfig.password,
    });

    try {
      // Read and execute tenant schema migration
      const fs = await import('fs');
      const path = await import('path');
      const migrationPath = path.join(__dirname, '../../migrations/002_tenant_schema.sql');
      const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

      await tenantPool.query(migrationSQL);
      logger.info(`Migrations executed for database: ${dbConfig.database}`);
    } finally {
      await tenantPool.end();
    }
  }

  private async initializeTenantData(dbConfig: any, tenantId: string): Promise<void> {
    const tenantPool = new Pool({
      host: dbConfig.host,
      port: dbConfig.port,
      database: dbConfig.database,
      user: dbConfig.user,
      password: dbConfig.password,
    });

    try {
      // Initialize default roles, settings, etc.
      // This is a placeholder - add actual initialization logic
      logger.info(`Tenant data initialized for: ${tenantId}`);
    } finally {
      await tenantPool.end();
    }
  }

  /**
   * Suspend a tenant
   */
  async suspendTenant(tenantId: string): Promise<void> {
    const mainPool = getMainPool();
    await mainPool.query(
      `UPDATE tenants SET status = 'suspended', updated_at = NOW() WHERE id = $1`,
      [tenantId]
    );
    logger.info(`Tenant suspended: ${tenantId}`);
  }

  /**
   * Terminate a tenant (with data export option)
   */
  async terminateTenant(tenantId: string, exportData: boolean = false): Promise<void> {
    const mainPool = getMainPool();

    if (exportData) {
      // TODO: Export tenant data before termination
      logger.info(`Exporting data for tenant: ${tenantId}`);
    }

    await mainPool.query(
      `UPDATE tenants SET status = 'terminated', updated_at = NOW() WHERE id = $1`,
      [tenantId]
    );

    logger.info(`Tenant terminated: ${tenantId}`);
  }
}

