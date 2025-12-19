import { Router } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';

const router = Router();

// Get subscription
router.get('/subscription', authMiddleware, requireRole('org_admin', 'billing_admin'), async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT * FROM subscriptions WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [req.tenantId]
    );

    if (result.rows.length === 0) {
      return res.json({ subscription: null });
    }

    res.json({ subscription: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// Get invoices
router.get('/invoices', authMiddleware, requireRole('org_admin', 'billing_admin'), async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT * FROM invoices WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.tenantId]
    );

    res.json({ invoices: result.rows });
  } catch (error) {
    next(error);
  }
});

export default router;

