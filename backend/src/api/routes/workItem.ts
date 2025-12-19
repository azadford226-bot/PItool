import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List work items
router.get('/', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const pool = req.tenantPool;
    const { type, piId, iterationId, teamId, status } = req.query;

    let query = `
      SELECT w.*, u.email as assignee_email, t.name as team_name
      FROM work_items w
      LEFT JOIN users u ON w.assignee_id = u.id
      LEFT JOIN teams t ON w.team_id = t.id
      WHERE w.tenant_id = $1
    `;
    const params: any[] = [req.tenantId];
    let paramIndex = 2;

    if (type) {
      query += ` AND w.type = $${paramIndex++}`;
      params.push(type);
    }
    if (piId) {
      query += ` AND w.pi_id = $${paramIndex++}`;
      params.push(piId);
    }
    if (iterationId) {
      query += ` AND w.iteration_id = $${paramIndex++}`;
      params.push(iterationId);
    }
    if (teamId) {
      query += ` AND w.team_id = $${paramIndex++}`;
      params.push(teamId);
    }
    if (status) {
      query += ` AND w.status = $${paramIndex++}`;
      params.push(status);
    }

    query += ' ORDER BY w.created_at DESC LIMIT 100';

    const result = await pool.query(query, params);

    res.json({ workItems: result.rows });
  } catch (error) {
    next(error);
  }
});

// Get work item by ID
router.get('/:workItemId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT w.*, u.email as assignee_email, t.name as team_name
       FROM work_items w
       LEFT JOIN users u ON w.assignee_id = u.id
       LEFT JOIN teams t ON w.team_id = t.id
       WHERE w.id = $1 AND w.tenant_id = $2`,
      [req.params.workItemId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return next(createError('Work item not found', 404, 'WORK_ITEM_NOT_FOUND'));
    }

    // Get children
    const childrenResult = await pool.query(
      'SELECT * FROM work_items WHERE parent_id = $1 ORDER BY created_at',
      [req.params.workItemId]
    );

    res.json({
      ...result.rows[0],
      children: childrenResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

// Create work item
router.post(
  '/',
  authMiddleware,
  [
    body('type').isIn(['epic', 'feature', 'story', 'enabler', 'bug', 'task', 'spike']),
    body('title').trim().notEmpty(),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const {
        type,
        title,
        description,
        status,
        priority,
        storyPoints,
        effortHours,
        parentId,
        artId,
        piId,
        iterationId,
        teamId,
        assigneeId,
      } = req.body;

      const pool = req.tenantPool;

      const result = await pool.query(
        `INSERT INTO work_items (
          tenant_id, type, title, description, status, priority, story_points, effort_hours,
          parent_id, art_id, pi_id, iteration_id, team_id, assignee_id, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        RETURNING *`,
        [
          req.tenantId,
          type,
          title,
          description || null,
          status || 'backlog',
          priority || null,
          storyPoints || null,
          effortHours || null,
          parentId || null,
          artId || null,
          piId || null,
          iterationId || null,
          teamId || null,
          assigneeId || null,
          req.user!.id,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Update work item
router.patch('/:workItemId', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const { workItemId } = req.params;
    const pool = req.tenantPool;

    const allowedFields = [
      'title',
      'description',
      'status',
      'priority',
      'story_points',
      'effort_hours',
      'iteration_id',
      'team_id',
      'assignee_id',
    ];

    const updates: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(req.body)) {
      const dbKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      if (allowedFields.includes(dbKey) && value !== undefined) {
        updates.push(`${dbKey} = $${paramIndex++}`);
        params.push(value);
      }
    }

    if (updates.length === 0) {
      return next(createError('No valid fields to update', 400, 'NO_UPDATES'));
    }

    updates.push('updated_at = NOW()');
    params.push(workItemId, req.tenantId);

    const result = await pool.query(
      `UPDATE work_items SET ${updates.join(', ')} WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} RETURNING *`,
      params
    );

    if (result.rows.length === 0) {
      return next(createError('Work item not found', 404, 'WORK_ITEM_NOT_FOUND'));
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;

