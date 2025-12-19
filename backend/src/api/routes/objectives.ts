import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List objectives
router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { piId } = req.query;

    let query = 'SELECT * FROM pi_objectives WHERE tenant_id = $1';
    const params: any[] = [req.tenantId];
    let paramIndex = 2;

    if (piId) {
      query += ` AND pi_id = $${paramIndex++}`;
      params.push(piId);
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ objectives: result.rows });
  } catch (error) {
    next(error);
  }
});

// Create objective
router.post(
  '/',
  authMiddleware,
  [
    body('piId').isUUID(),
    body('title').trim().notEmpty(),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const {
        piId,
        title,
        description,
        businessValue,
        isStretch,
        confidencePercentage,
      } = req.body;

      const pool = req.tenantPool;

      const result = await pool.query(
        `INSERT INTO pi_objectives (
          tenant_id, pi_id, title, description, business_value, is_stretch, confidence_percentage
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
          req.tenantId,
          piId,
          title,
          description || null,
          businessValue || null,
          isStretch || false,
          confidencePercentage || null,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Update objective
router.patch('/:objectiveId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { objectiveId } = req.params;
    const pool = req.tenantPool;

    const allowedFields = [
      'title',
      'description',
      'business_value',
      'is_stretch',
      'confidence_percentage',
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
    params.push(objectiveId, req.tenantId);

    const result = await pool.query(
      `UPDATE pi_objectives SET ${updates.join(', ')} WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} RETURNING *`,
      params
    );

    if (result.rows.length === 0) {
      return next(createError('Objective not found', 404, 'OBJECTIVE_NOT_FOUND'));
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Delete objective
router.delete('/:objectiveId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { objectiveId } = req.params;
    const pool = req.tenantPool;

    const result = await pool.query(
      'DELETE FROM pi_objectives WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [objectiveId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return next(createError('Objective not found', 404, 'OBJECTIVE_NOT_FOUND'));
    }

    res.json({ message: 'Objective deleted' });
  } catch (error) {
    next(error);
  }
});

export default router;

