import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';

const router = Router();

// Get PI dashboard
router.get('/pi/:piId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { piId } = req.params;

    // Get PI progress
    const progressResult = await pool.query(
      `SELECT 
        COUNT(*) FILTER (WHERE status = 'done') as completed,
        COUNT(*) FILTER (WHERE status = 'in_progress') as in_progress,
        COUNT(*) FILTER (WHERE status = 'backlog') as backlog,
        COUNT(*) as total
       FROM work_items WHERE pi_id = $1 AND tenant_id = $2`,
      [piId, req.tenantId]
    );

    // Get objective completion
    const objectivesResult = await pool.query(
      `SELECT 
        COUNT(*) as total,
        AVG(confidence_percentage) as avg_confidence
       FROM pi_objectives WHERE pi_id = $1`,
      [piId]
    );

    // Get dependency status
    const depsResult = await pool.query(
      `SELECT status, COUNT(*) as count
       FROM dependencies WHERE tenant_id = $1
       AND (source_id::text LIKE $2 OR target_id::text LIKE $2)
       GROUP BY status`,
      [req.tenantId, `%${piId}%`]
    );

    res.json({
      progress: progressResult.rows[0],
      objectives: objectivesResult.rows[0],
      dependencies: depsResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

export default router;

