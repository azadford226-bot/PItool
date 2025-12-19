import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List risks
router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { piId, roamState, status } = req.query;

    let query = 'SELECT * FROM risks WHERE tenant_id = $1';
    const params: any[] = [req.tenantId];
    let paramIndex = 2;

    if (piId) {
      query += ` AND pi_id = $${paramIndex++}`;
      params.push(piId);
    }
    if (roamState) {
      query += ` AND roam_state = $${paramIndex++}`;
      params.push(roamState);
    }
    if (status) {
      query += ` AND status = $${paramIndex++}`;
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const result = await pool.query(query, params);
    res.json({ risks: result.rows });
  } catch (error) {
    next(error);
  }
});

// Create risk
router.post(
  '/',
  authMiddleware,
  [
    body('title').trim().notEmpty(),
    body('roamState').isIn(['resolve', 'own', 'accept', 'mitigate']),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const {
        title,
        description,
        roamState,
        piId,
        ownerId,
        dueDate,
        impact,
        probability,
      } = req.body;

      const pool = req.tenantPool;

      const result = await pool.query(
        `INSERT INTO risks (
          tenant_id, pi_id, title, description, roam_state, owner_id, due_date, impact, probability, created_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          req.tenantId,
          piId || null,
          title,
          description || null,
          roamState,
          ownerId || null,
          dueDate || null,
          impact || null,
          probability || null,
          req.user!.id,
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Update risk
router.patch('/:riskId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { riskId } = req.params;
    const pool = req.tenantPool;

    const allowedFields = [
      'title',
      'description',
      'roam_state',
      'owner_id',
      'due_date',
      'status',
      'impact',
      'probability',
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
    params.push(riskId, req.tenantId);

    const result = await pool.query(
      `UPDATE risks SET ${updates.join(', ')} WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} RETURNING *`,
      params
    );

    if (result.rows.length === 0) {
      return next(createError('Risk not found', 404, 'RISK_NOT_FOUND'));
    }

    res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
});

// Delete risk
router.delete('/:riskId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const { riskId } = req.params;
    const pool = req.tenantPool;

    const result = await pool.query(
      'DELETE FROM risks WHERE id = $1 AND tenant_id = $2 RETURNING id',
      [riskId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return next(createError('Risk not found', 404, 'RISK_NOT_FOUND'));
    }

    res.json({ message: 'Risk deleted' });
  } catch (error) {
    next(error);
  }
});

export default router;

