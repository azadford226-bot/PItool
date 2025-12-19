import { Router } from 'express';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// Platform Super Admin routes - tenant provisioning
// These would typically be in a separate admin service, but included here for completeness

// List all tenants (Super Admin only)
router.get('/tenants', authMiddleware, requireRole('platform_super_admin'), async (req: AuthRequest, res, next) => {
  try {
    const { getMainPool } = await import('../../database/connection');
    const mainPool = getMainPool();

    const result = await mainPool.query(
      'SELECT id, name, domain, status, created_at, subscription_plan FROM tenants ORDER BY created_at DESC'
    );

    res.json({ tenants: result.rows });
  } catch (error) {
    next(error);
  }
});

// Provision new tenant (Super Admin only)
router.post(
  '/tenants/provision',
  authMiddleware,
  requireRole('platform_super_admin'),
  async (req: AuthRequest, res, next) => {
    try {
      // TODO: Implement tenant provisioning
      // This would:
      // 1. Create tenant record in main DB
      // 2. Create dedicated database
      // 3. Run tenant schema migrations
      // 4. Set up encryption keys
      // 5. Configure domain routing

      res.status(501).json({ message: 'Tenant provisioning not yet implemented' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

