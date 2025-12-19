import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List ARTs
router.get('/', authMiddleware, async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT id, name, description, pi_cadence_days, created_at, updated_at
       FROM arts WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [req.tenantId]
    );

    res.json({ arts: result.rows });
  } catch (error) {
    next(error);
  }
});

// Get ART by ID
router.get('/:artId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT id, name, description, pi_cadence_days, created_at, updated_at
       FROM arts WHERE id = $1 AND tenant_id = $2`,
      [req.params.artId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return next(createError('ART not found', 404, 'ART_NOT_FOUND'));
    }

    // Get teams
    const teamsResult = await pool.query(
      'SELECT id, name FROM teams WHERE art_id = $1',
      [req.params.artId]
    );

    res.json({
      ...result.rows[0],
      teams: teamsResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

// Create ART
router.post(
  '/',
  authMiddleware,
  requireRole('org_admin', 'rte'),
  [
    body('name').trim().notEmpty(),
    body('piCadenceDays').optional().isInt({ min: 1 }),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const { name, description, piCadenceDays } = req.body;
      const pool = req.tenantPool;

      const result = await pool.query(
        `INSERT INTO arts (name, description, pi_cadence_days, tenant_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, description, pi_cadence_days, created_at`,
        [name, description || null, piCadenceDays || 91, req.tenantId]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Update ART
router.patch(
  '/:artId',
  authMiddleware,
  requireRole('org_admin', 'rte'),
  async (req: AuthRequest, res, next) => {
    try {
      const { artId } = req.params;
      const { name, description, piCadenceDays } = req.body;
      const pool = req.tenantPool;

      const updates: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (name !== undefined) {
        updates.push(`name = $${paramIndex++}`);
        params.push(name);
      }
      if (description !== undefined) {
        updates.push(`description = $${paramIndex++}`);
        params.push(description);
      }
      if (piCadenceDays !== undefined) {
        updates.push(`pi_cadence_days = $${paramIndex++}`);
        params.push(piCadenceDays);
      }

      if (updates.length === 0) {
        return next(createError('No fields to update', 400, 'NO_UPDATES'));
      }

      updates.push(`updated_at = NOW()`);
      params.push(artId, req.tenantId);

      const result = await pool.query(
        `UPDATE arts SET ${updates.join(', ')} WHERE id = $${paramIndex} AND tenant_id = $${paramIndex + 1} RETURNING *`,
        params
      );

      if (result.rows.length === 0) {
        return next(createError('ART not found', 404, 'ART_NOT_FOUND'));
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

export default router;

