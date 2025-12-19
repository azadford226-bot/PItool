import { Router, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { authMiddleware, requireRole, AuthRequest } from '../../middleware/authMiddleware';
import { createError } from '../../middleware/errorHandler';

const router = Router();

// List integrations
router.get('/', authMiddleware, requireRole('org_admin', 'integration_admin'), async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT id, type, name, status, last_sync_at, last_sync_status, created_at
       FROM integration_configs WHERE tenant_id = $1 ORDER BY created_at DESC`,
      [req.tenantId]
    );

    res.json({ integrations: result.rows });
  } catch (error) {
    next(error);
  }
});

// Get integration by ID
router.get('/:integrationId', authMiddleware, requireRole('org_admin', 'integration_admin'), async (req: AuthRequest, res, next) => {
  try {
    const pool = req.tenantPool;
    const result = await pool.query(
      `SELECT id, type, name, base_url, sync_mode, sync_schedule, field_mappings, project_mappings,
              status, last_sync_at, last_sync_status, last_sync_error, created_at
       FROM integration_configs WHERE id = $1 AND tenant_id = $2`,
      [req.params.integrationId, req.tenantId]
    );

    if (result.rows.length === 0) {
      return next(createError('Integration not found', 404, 'INTEGRATION_NOT_FOUND'));
    }

    const integration = result.rows[0];
    // Don't expose credentials
    delete (integration as any).credentials;

    res.json(integration);
  } catch (error) {
    next(error);
  }
});

// Create integration
router.post(
  '/',
  authMiddleware,
  requireRole('org_admin', 'integration_admin'),
  [
    body('type').isIn(['jira', 'rtc']),
    body('name').trim().notEmpty(),
    body('baseUrl').isURL(),
    body('authType').isIn(['oauth', 'token', 'basic']),
  ],
  async (req: AuthRequest, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return next(createError('Validation failed', 400, 'VALIDATION_ERROR'));
      }

      const {
        type,
        name,
        baseUrl,
        authType,
        credentials,
        syncMode,
        fieldMappings,
        projectMappings,
      } = req.body;

      const pool = req.tenantPool;

      // TODO: Encrypt credentials before storing
      const result = await pool.query(
        `INSERT INTO integration_configs (
          tenant_id, type, name, base_url, auth_type, credentials, sync_mode, field_mappings, project_mappings
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id, type, name, status, created_at`,
        [
          req.tenantId,
          type,
          name,
          baseUrl,
          authType,
          JSON.stringify(credentials),
          syncMode || 'bidirectional',
          JSON.stringify(fieldMappings || {}),
          JSON.stringify(projectMappings || []),
        ]
      );

      res.status(201).json(result.rows[0]);
    } catch (error) {
      next(error);
    }
  }
);

// Trigger sync
router.post(
  '/:integrationId/sync',
  authMiddleware,
  requireRole('org_admin', 'integration_admin'),
  async (req: AuthRequest, res, next) => {
    try {
      const { integrationId } = req.params;
      const pool = req.tenantPool;

      // Get integration config
      const configResult = await pool.query(
        'SELECT * FROM integration_configs WHERE id = $1 AND tenant_id = $2',
        [integrationId, req.tenantId]
      );

      if (configResult.rows.length === 0) {
        return next(createError('Integration not found', 404, 'INTEGRATION_NOT_FOUND'));
      }

      // Create sync job
      const jobResult = await pool.query(
        `INSERT INTO sync_jobs (tenant_id, integration_id, job_type, status)
         VALUES ($1, $2, $3, 'pending')
         RETURNING id`,
        [req.tenantId, integrationId, req.body.jobType || 'incremental_sync']
      );

      // Queue sync job in Bull
      const { getSyncJobService } = await import('../../services/syncJobService');
      const syncService = getSyncJobService();
      const job = await syncService.queueSyncJob({
        tenantId: req.tenantId!,
        integrationId,
        jobType: req.body.jobType || 'incremental_sync',
        tenantPool: pool,
      });

      // Update sync job with Bull job ID
      await pool.query(
        `UPDATE sync_jobs SET metadata = jsonb_set(
          COALESCE(metadata, '{}'::jsonb),
          '{bullJobId}',
          $1::jsonb
        ) WHERE id = $2`,
        [JSON.stringify(job.id), jobResult.rows[0].id]
      );

      res.json({ message: 'Sync job queued', jobId: jobResult.rows[0].id, bullJobId: job.id });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

