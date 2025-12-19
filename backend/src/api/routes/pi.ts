import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List PIs
router.get('/', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { artId, status } = req.query;

    let query = `
      SELECT p.id, p.name, p.start_date, p.end_date, p.status, p.confidence_vote_average,
             p.committed_at, a.name as art_name
      FROM pis p
      JOIN arts a ON p.art_id = a.id
      WHERE p.tenant_id = $1
    `;
    const params: any[] = [req.tenantId];
    let paramIndex = 2;

    if (artId) {
      query += ` AND p.art_id = $${paramIndex++}`;
      params.push(artId);
    }

    if (status) {
      query += ` AND p.status = $${paramIndex++}`;
      params.push(status);
    }

    query += ' ORDER BY p.start_date DESC';

    const result = await pool.query(query, params);

    res.json({ pis: result.rows });
  } catch (error) {
    next(error);
  }
});

// Get PI by ID with full details
router.get('/:piId', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { piId } = req.params;

    // Get PI
    const piResult = await pool.query(
      `SELECT p.*, a.name as art_name
       FROM pis p
       JOIN arts a ON p.art_id = a.id
       WHERE p.id = $1 AND p.tenant_id = $2`,
      [piId, req.tenantId]
    );

    if (piResult.rows.length === 0) {
      return next(createError('PI not found', 404, 'PI_NOT_FOUND'));
    }

    const pi = piResult.rows[0];

    // Get iterations
    const iterationsResult = await pool.query(
      'SELECT * FROM iterations WHERE pi_id = $1 ORDER BY iteration_number',
      [piId]
    );

    // Get objectives
    const objectivesResult = await pool.query(
      'SELECT * FROM pi_objectives WHERE pi_id = $1',
      [piId]
    );

    // Get risks
    const risksResult = await pool.query(
      'SELECT * FROM risks WHERE pi_id = $1 ORDER BY created_at DESC',
      [piId]
    );

    // Get milestones
    const milestonesResult = await pool.query(
      'SELECT * FROM milestones WHERE pi_id = $1 ORDER BY date',
      [piId]
    );

    res.json({
      ...pi,
      iterations: iterationsResult.rows,
      objectives: objectivesResult.rows,
      risks: risksResult.rows,
      milestones: milestonesResult.rows,
    });
  } catch (error) {
    next(error);
  }
});

// Create PI
router.post(
  '/',
  authMiddleware,
  requireRole('rte', 'org_admin'),
  [
    body('artId').isUUID(),
    body('name').trim().notEmpty(),
    body('startDate').isISO8601().toDate(),
    body('endDate').isISO8601().toDate(),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const { artId, name, startDate, endDate, iterations } = req.body;
      const pool = req.tenantPool;

      // Verify ART exists
      const artResult = await pool.query(
        'SELECT id FROM arts WHERE id = $1 AND tenant_id = $2',
        [artId, req.tenantId]
      );

      if (artResult.rows.length === 0) {
        return next(createError('ART not found', 404, 'ART_NOT_FOUND'));
      }

      // Create PI
      const piResult = await pool.query(
        `INSERT INTO pis (art_id, tenant_id, name, start_date, end_date, status)
         VALUES ($1, $2, $3, $4, $5, 'draft')
         RETURNING *`,
        [artId, req.tenantId, name, startDate, endDate]
      );

      const pi = piResult.rows[0];

      // Create iterations if provided
      if (iterations && Array.isArray(iterations)) {
        for (let i = 0; i < iterations.length; i++) {
          const iter = iterations[i];
          await pool.query(
            `INSERT INTO iterations (pi_id, tenant_id, name, start_date, end_date, iteration_number, is_ip_sprint)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              pi.id,
              req.tenantId,
              iter.name || `Iteration ${i + 1}`,
              iter.startDate,
              iter.endDate,
              i + 1,
              iter.isIpSprint || false,
            ]
          );
        }
      }

      res.status(201).json(pi);
    } catch (error) {
      next(error);
    }
  }
);

// Update PI status
router.patch(
  '/:piId/status',
  authMiddleware,
  requireRole('rte', 'org_admin'),
  [body('status').isIn(['draft', 'in_planning', 'committed', 'in_execution', 'completed', 'archived'])],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { piId } = req.params;
      const { status } = req.body;
      const pool = req.tenantPool;

      const updates: any = { status, updated_at: new Date() };

      if (status === 'committed') {
        updates.committed_at = new Date();
        updates.committed_by = req.user!.id;
      }

      const result = await pool.query(
        `UPDATE pis SET status = $1, committed_at = $2, committed_by = $3, updated_at = NOW()
         WHERE id = $4 AND tenant_id = $5 RETURNING *`,
        [status, updates.committed_at, updates.committed_by, piId, req.tenantId]
      );

      if (result.rows.length === 0) {
        return next(createError('PI not found', 404, 'PI_NOT_FOUND'));
      }

      res.json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Confidence vote
router.post(
  '/:piId/confidence-vote',
  authMiddleware,
  [body('vote').isInt({ min: 1, max: 5 }), body('teamId').optional().isUUID()],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { piId } = req.params;
      const { vote, teamId, comment, isAnonymous } = req.body;
      const pool = req.tenantPool;

      // Upsert vote
      await pool.query(
        `INSERT INTO confidence_votes (pi_id, team_id, user_id, tenant_id, vote, comment, is_anonymous)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (pi_id, team_id, user_id) DO UPDATE SET
           vote = EXCLUDED.vote,
           comment = EXCLUDED.comment,
           is_anonymous = EXCLUDED.is_anonymous`,
        [piId, teamId || null, req.user!.id, req.tenantId, vote, comment || null, isAnonymous || false]
      );

      // Recalculate average
      const avgResult = await pool.query(
        `SELECT AVG(vote) as avg, COUNT(*) as count
         FROM confidence_votes WHERE pi_id = $1`,
        [piId]
      );

      const { avg, count } = avgResult.rows[0];

      await pool.query(
        `UPDATE pis SET confidence_vote_average = $1, confidence_vote_count = $2 WHERE id = $3`,
        [avg, count, piId]
      );

      res.json({ message: 'Vote recorded', average: parseFloat(avg), count: parseInt(count) });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

