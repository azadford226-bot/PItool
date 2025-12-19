import { Router } from 'express';
import { authMiddleware, requireRole } from '../../middleware/authMiddleware';
import { TenantRequest } from '../../middleware/tenantMiddleware';

const router = Router();

// Get current tenant info
router.get('/current', authMiddleware, async (req: TenantRequest, res, next) => {
  try {
    res.json({
      id: req.tenant!.id,
      name: req.tenant!.name,
      domain: req.tenant!.domain,
      status: req.tenant!.status,
    });
  } catch (error) {
    next(error);
  }
});

// Update tenant settings (Org Admin only)
router.patch('/settings', authMiddleware, requireRole('org_admin'), async (req: TenantRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { timezone, fiscalCalendar, piCadenceDefaults } = req.body;

    // Update tenant metadata
    const mainPool = (await import('../../database/connection')).getMainPool();
    await mainPool.query(
      `UPDATE tenants SET metadata = jsonb_set(
        COALESCE(metadata, '{}'::jsonb),
        '{settings}',
        $1::jsonb
      ), updated_at = NOW() WHERE id = $2`,
      [
        JSON.stringify({ timezone, fiscalCalendar, piCadenceDefaults }),
        req.tenantId,
      ]
    );

    res.json({ message: 'Settings updated' });
  } catch (error) {
    next(error);
  }
});

export default router;

