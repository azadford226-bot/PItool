import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { TenantRequest } from '../../middleware/tenantMiddleware';
import { createError } from '../../middleware/errorHandler';
import { createLogger } from '../../utils/logger';

const logger = createLogger('AuthRoutes');
const router = Router();

// Register new user
router.post(
  '/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }),
    body('firstName').trim().notEmpty(),
    body('lastName').trim().notEmpty(),
  ],
  async (req: TenantRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const { email, password, firstName, lastName } = req.body;
      const pool = req.tenantPool;

      // Check if user exists
      const existingUser = await pool.query(
        'SELECT id FROM users WHERE email = $1',
        [email]
      );

      if (existingUser.rows.length > 0) {
        return next(createError('User already exists', 409, 'USER_EXISTS'));
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const result = await pool.query(
        `INSERT INTO users (email, password_hash, first_name, last_name, tenant_id, status)
         VALUES ($1, $2, $3, $4, $5, 'active')
         RETURNING id, email, first_name, last_name, created_at`,
        [email, hashedPassword, firstName, lastName, req.tenantId]
      );

      const user = result.rows[0];

      // Assign default role (Team Member)
      await pool.query(
        'INSERT INTO user_roles (user_id, role, tenant_id) VALUES ($1, $2, $3)',
        [user.id, 'team_member', req.tenantId]
      );

      // Generate JWT
      const token = generateToken(user.id, email, req.tenantId!, ['team_member']);

      res.status(201).json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
        },
        token,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Login
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  async (req: TenantRequest, res: Response, next: NextFunction) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const { email, password } = req.body;
      const pool = req.tenantPool;

      // Find user
      const userResult = await pool.query(
        `SELECT id, email, password_hash, first_name, last_name, status
         FROM users WHERE email = $1 AND tenant_id = $2`,
        [email, req.tenantId]
      );

      if (userResult.rows.length === 0) {
        return next(createError('Invalid credentials', 401, 'INVALID_CREDENTIALS'));
      }

      const user = userResult.rows[0];

      if (user.status !== 'active') {
        return next(createError('Account is not active', 403, 'ACCOUNT_INACTIVE'));
      }

      // Verify password
      const isValid = await bcrypt.compare(password, user.password_hash);
      if (!isValid) {
        return next(createError('Invalid credentials', 401, 'INVALID_CREDENTIALS'));
      }

      // Get user roles
      const rolesResult = await pool.query(
        'SELECT role FROM user_roles WHERE user_id = $1 AND tenant_id = $2',
        [user.id, req.tenantId]
      );

      const roles = rolesResult.rows.map((r: any) => r.role);

      // Generate JWT
      const token = generateToken(user.id, user.email, req.tenantId!, roles);

      // Update last login
      await pool.query(
        'UPDATE users SET last_login_at = NOW() WHERE id = $1',
        [user.id]
      );

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          roles,
        },
        token,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Refresh token
router.post('/refresh', async (req: TenantRequest, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return next(createError('Refresh token required', 400, 'REFRESH_TOKEN_REQUIRED'));
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const decoded = jwt.verify(refreshToken, secret) as any;
    if (decoded.type !== 'refresh') {
      return next(createError('Invalid token type', 401, 'INVALID_TOKEN_TYPE'));
    }

    // Verify tenant matches
    if (decoded.tenantId !== req.tenantId) {
      return next(createError('Tenant mismatch', 403, 'TENANT_MISMATCH'));
    }

    // Get updated roles
    const pool = req.tenantPool;
    const rolesResult = await pool.query(
      'SELECT role FROM user_roles WHERE user_id = $1 AND tenant_id = $2',
      [decoded.userId, req.tenantId]
    );

    const roles = rolesResult.rows.map((r: any) => r.role);

    // Generate new token
    const token = generateToken(decoded.userId, decoded.email, req.tenantId!, roles);

    res.json({ token });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return next(createError('Invalid refresh token', 401, 'INVALID_TOKEN'));
    }
    next(error);
  }
});

  function generateToken(userId: string, email: string, tenantId: string, roles: string[]): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET not configured');
    }

    const expiresIn = process.env.JWT_EXPIRES_IN || '7d';

    return jwt.sign(
      {
        userId,
        email,
        tenantId,
        roles,
        type: 'access',
      },
      secret,
      { expiresIn }
    );
  }

export default router;

