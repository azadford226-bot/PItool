import { Pool, PoolConfig } from 'pg';
import { createLogger } from '../utils/logger';

const logger = createLogger('Database');

let mainPool: Pool | null = null;
const tenantPools: Map<string, Pool> = new Map();

export interface TenantDatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

export async function initializeDatabase() {
  // Parse connection string to add SSL if needed
  const connectionString = process.env.DATABASE_URL || '';
  const isNeon = connectionString.includes('neon.tech');
  
  const config: PoolConfig = {
    connectionString,
    min: parseInt(process.env.DATABASE_POOL_MIN || '1'),
    max: parseInt(process.env.DATABASE_POOL_MAX || '5'),
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000, // Increased to 10 seconds for Neon cold starts
    // Add SSL for Neon and other cloud databases
    ...(isNeon && {
      ssl: {
        rejectUnauthorized: false,
      },
    }),
  };

  mainPool = new Pool(config);

  mainPool.on('error', (err) => {
    logger.error('Unexpected database pool error', err);
  });

  // Test connection with retry logic
  const maxRetries = 3;
  let retryCount = 0;
  
  while (retryCount < maxRetries) {
    try {
      const client = await mainPool.connect();
      client.release();
      logger.info('Main database connection established');
      return;
    } catch (error: any) {
      retryCount++;
      logger.warn(`Database connection attempt ${retryCount}/${maxRetries} failed`, {
        error: error.message,
      });
      
      if (retryCount >= maxRetries) {
        logger.error('Failed to connect to main database after retries', error);
        throw error;
      }
      
      // Wait before retry (exponential backoff)
      await new Promise((resolve) => setTimeout(resolve, 1000 * retryCount));
    }
  }
}

export function getMainPool(): Pool {
  if (!mainPool) {
    throw new Error('Database pool not initialized');
  }
  return mainPool;
}

export async function getTenantPool(tenantId: string, config: TenantDatabaseConfig): Promise<Pool> {
  if (tenantPools.has(tenantId)) {
    return tenantPools.get(tenantId)!;
  }

  const pool = new Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: config.password,
    ssl: {
      rejectUnauthorized: false, // For cloud databases like Neon
    },
    min: 1,
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000, // Increased for cloud databases
  });

  pool.on('error', (err) => {
    logger.error(`Tenant ${tenantId} database pool error`, err);
  });

  tenantPools.set(tenantId, pool);
  return pool;
}

export async function closeTenantPool(tenantId: string) {
  const pool = tenantPools.get(tenantId);
  if (pool) {
    await pool.end();
    tenantPools.delete(tenantId);
    logger.info(`Closed database pool for tenant ${tenantId}`);
  }
}

export async function closeAllPools() {
  await Promise.all(
    Array.from(tenantPools.values()).map((pool) => pool.end())
  );
  tenantPools.clear();

  if (mainPool) {
    await mainPool.end();
    mainPool = null;
  }

  logger.info('All database pools closed');
}

