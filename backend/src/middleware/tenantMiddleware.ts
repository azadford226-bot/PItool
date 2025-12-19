import { Request, Response, NextFunction } from 'express';
import { getMainPool } from '../database/connection';
import { getTenantPool } from '../database/connection';
import { createError } from './errorHandler';
import { createLogger } from '../utils/logger';

const logger = createLogger('TenantMiddleware');

export interface TenantRequest extends Request {
  tenantId?: string;
  tenantPool?: any;
  tenant?: {
    id: string;
    name: string;
    domain: string;
    status: string;
    dbConfig: any;
  };
}

export async function tenantMiddleware(
  req: TenantRequest,
  res: Response,
  next: NextFunction
) {
  try {
    // Extract tenant from subdomain or header
    let tenantId: string | undefined;

    // Method 1: Subdomain (e.g., company.piplanning.com)
    const host = req.get('host') || '';
    // Remove port if present (e.g., "localhost:3001" -> "localhost")
    const hostWithoutPort = host.split(':')[0];
    const subdomain = hostWithoutPort.split('.')[0];
    // Only use subdomain if it's a valid tenant identifier (not localhost, www, api, or IP addresses)
    if (subdomain && 
        subdomain !== 'www' && 
        subdomain !== 'api' && 
        subdomain !== 'localhost' && 
        !subdomain.match(/^\d+\.\d+\.\d+\.\d+$/)) { // Exclude IP addresses
      tenantId = subdomain;
    }

    // Method 2: X-Tenant-ID header (for API clients)
    if (!tenantId) {
      tenantId = req.get('X-Tenant-ID') || undefined;
    }

    // Method 3: From JWT token (if authenticated)
    if (!tenantId && (req as any).user?.tenantId) {
      tenantId = (req as any).user.tenantId;
    }

    // Development fallback: use default tenant if none provided
    if (!tenantId) {
      if (process.env.NODE_ENV === 'development') {
        tenantId = 'dev-tenant-1'; // Default development tenant
        logger.info(`Using development fallback tenant: ${tenantId}`);
      } else {
        return next(createError('Tenant not identified', 400, 'TENANT_NOT_FOUND'));
      }
    }

    logger.info(`Looking up tenant: ${tenantId}`);

    // Load tenant configuration from main database
    const mainPool = getMainPool();
    
    const tenantResult = await mainPool.query(
      `SELECT id, name, domain, status, db_host, db_port, db_name, db_user, db_password
       FROM tenants WHERE id = $1 AND status != 'terminated'`,
      [tenantId]
    );

    logger.info(`Tenant query result: ${tenantResult.rows.length} rows found for tenant ${tenantId}`);

    if (tenantResult.rows.length === 0) {
      // Debug: Check if tenant exists at all
      const allTenants = await mainPool.query(`SELECT id, status FROM tenants WHERE id = $1`, [tenantId]);
      if (allTenants.rows.length > 0) {
        logger.warn(`Tenant ${tenantId} exists but status is: ${allTenants.rows[0].status}`);
      } else {
        logger.error(`Tenant ${tenantId} does not exist in database`);
      }
      return next(createError('Tenant not found or terminated', 404, 'TENANT_NOT_FOUND'));
    }

    const tenantRow = tenantResult.rows[0];

    if (tenantRow.status === 'suspended') {
      return next(createError('Tenant account is suspended', 403, 'TENANT_SUSPENDED'));
    }

    // Get or create tenant database connection pool
    const tenantPool = await getTenantPool(tenantId, {
      host: tenantRow.db_host,
      port: tenantRow.db_port,
      database: tenantRow.db_name,
      user: tenantRow.db_user,
      password: tenantRow.db_password,
    });

    // Attach tenant info to request
    req.tenantId = tenantId;
    req.tenantPool = tenantPool;
    req.tenant = {
      id: tenantRow.id,
      name: tenantRow.name,
      domain: tenantRow.domain,
      status: tenantRow.status,
      dbConfig: {
        host: tenantRow.db_host,
        port: tenantRow.db_port,
        database: tenantRow.db_name,
      },
    };

    next();
  } catch (error) {
    logger.error('Tenant middleware error', error);
    next(createError('Failed to resolve tenant', 500, 'TENANT_RESOLUTION_ERROR'));
  }
}

