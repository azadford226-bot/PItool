import { Router } from 'express';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// Get sprint/iteration details
router.get('/:iterationId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { iterationId } = req.params;

    // Get iteration
    const iterResult = await pool.query(
      'SELECT * FROM iterations WHERE id = $1 AND tenant_id = $2',
      [iterationId, req.tenantId]
    );

    if (iterResult.rows.length === 0) {
      return next(createError('Iteration not found', 404, 'ITERATION_NOT_FOUND'));
    }

    const iteration = iterResult.rows[0];

    // Get work items
    const workItemsResult = await pool.query(
      `SELECT w.*, u.email as assignee_email
       FROM work_items w
       LEFT JOIN users u ON w.assignee_id = u.id
       WHERE w.iteration_id = $1 ORDER BY w.created_at`,
      [iterationId]
    );

    // Calculate capacity
    const capacityResult = await pool.query(
      `SELECT SUM(capacity_hours_per_sprint) as total_capacity
       FROM team_members tm
       JOIN work_items w ON w.team_id = tm.team_id
       WHERE w.iteration_id = $1`,
      [iterationId]
    );

    res.json({
      ...iteration,
      workItems: workItemsResult.rows,
      capacity: {
        total: parseFloat(capacityResult.rows[0]?.total_capacity || '0'),
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;

