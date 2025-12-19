import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// Get current user
router.get('/me', authMiddleware, async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT id, email, first_name, last_name, status, created_at, last_login_at
       FROM users WHERE id = $1`,
      [req.user!.id]
    );

    if (result.rows.length === 0) {
      return next(createError('User not found', 404, 'USER_NOT_FOUND'));
    }

    const user = result.rows[0];

    // Get roles
    const rolesResult = await pool.query(
      'SELECT role FROM user_roles WHERE user_id = $1',
      [user.id]
    );

    res.json({
      ...user,
      roles: rolesResult.rows.map((r: any) => r.role),
    });
  } catch (error) {
    next(error);
  }
});

// List users (Org Admin only)
router.get('/', authMiddleware, requireRole('org_admin'), async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const { page = 1, limit = 50, search } = req.query;
    const offset = (Number(page) - 1) * Number(limit);

    let query = `
      SELECT u.id, u.email, u.first_name, u.last_name, u.status, u.created_at, u.last_login_at,
             array_agg(ur.role) as roles
      FROM users u
      LEFT JOIN user_roles ur ON u.id = ur.user_id
      WHERE u.tenant_id = $1
    `;
    const params: any[] = [req.tenantId];
    let paramIndex = 2;

    if (search) {
      query += ` AND (u.email ILIKE $${paramIndex} OR u.first_name ILIKE $${paramIndex} OR u.last_name ILIKE $${paramIndex})`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` GROUP BY u.id ORDER BY u.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(Number(limit), offset);

    const result = await pool.query(query, params);

    res.json({
      users: result.rows,
      pagination: {
        page: Number(page),
        limit: Number(limit),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Invite user
router.post(
  '/invite',
  authMiddleware,
  requireRole('org_admin'),
  [
    body('email').isEmail().normalizeEmail(),
    body('role').isIn(['team_member', 'scrum_master', 'product_owner', 'rte', 'product_manager', 'stakeholder']),
  ],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const { email, role, teamId } = req.body;
      const pool = req.tenantPool;

      // Check if user exists
      const existingUser = await pool.query(
        'SELECT id FROM users WHERE email = $1 AND tenant_id = $2',
        [email, req.tenantId]
      );

      if (existingUser.rows.length > 0) {
        return next(createError('User already exists', 409, 'USER_EXISTS'));
      }

      // Create user with inactive status (will be activated when they accept invite)
      const userResult = await pool.query(
        `INSERT INTO users (email, tenant_id, first_name, last_name, status)
         VALUES ($1, $2, $3, $4, 'inactive')
         RETURNING id, email`,
        [email, req.tenantId, req.body.firstName || '', req.body.lastName || '']
      );

      const user = userResult.rows[0];

      // Assign role
      await pool.query(
        'INSERT INTO user_roles (user_id, role, tenant_id) VALUES ($1, $2, $3)',
        [user.id, role, req.tenantId]
      );

      // Assign to team if provided
      if (teamId) {
        await pool.query(
          'INSERT INTO team_members (team_id, user_id, role) VALUES ($1, $2, $3)',
          [teamId, user.id, role]
        );
      }

      // TODO: Send invitation email

      res.status(201).json({
        message: 'User invited',
        user: { id: user.id, email: user.email },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update user role
router.patch(
  '/:userId/role',
  authMiddleware,
  requireRole('org_admin'),
  [body('role').notEmpty()],
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const { userId } = req.params;
      const { role } = req.body;
      const pool = req.tenantPool;

      // Remove existing roles and add new one
      await pool.query(
        'DELETE FROM user_roles WHERE user_id = $1 AND tenant_id = $2',
        [userId, req.tenantId]
      );

      await pool.query(
        'INSERT INTO user_roles (user_id, role, tenant_id) VALUES ($1, $2, $3)',
        [userId, role, req.tenantId]
      );

      res.json({ message: 'Role updated' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

