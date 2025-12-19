import { Pool } from 'pg';
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});
const result = await pool.query('SELECT id, name, status FROM tenants WHERE id = \', ['dev-tenant-1']);
console.log('Tenant found:', result.rows);
