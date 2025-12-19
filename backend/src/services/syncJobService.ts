import Queue, { Job } from 'bull';
import { getRedisClient } from '../database/redis';
import { createLogger } from '../utils/logger';
import { JiraService } from './integrations/jiraService';
import { RTCService } from './integrations/rtcService';
import { Pool } from 'pg';

const logger = createLogger('SyncJobService');

export interface SyncJobData {
  tenantId: string;
  integrationId: string;
  jobType: 'full_sync' | 'incremental_sync' | 'webhook';
  tenantPool: any; // Pool instance
}

export class SyncJobService {
  private syncQueue: any;
  private workers: Map<string, any> = new Map();

  constructor() {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
    const url = new URL(redisUrl);
    
    this.syncQueue = new Queue('sync-jobs', {
      redis: {
        host: url.hostname,
        port: parseInt(url.port || '6379'),
        password: url.password || undefined,
      },
    });

    this.setupQueueHandlers();
    this.startWorker();
  }

  private setupQueueHandlers() {
    this.syncQueue.on('completed', (job: Job) => {
      logger.info(`Sync job ${job.id} completed`, { tenantId: job.data.tenantId });
    });

    this.syncQueue.on('failed', (job: Job, error: Error) => {
      logger.error(`Sync job ${job.id} failed`, { tenantId: job.data.tenantId, error });
    });

    this.syncQueue.on('stalled', (job: Job) => {
      logger.warn(`Sync job ${job.id} stalled`, { tenantId: job.data.tenantId });
    });
  }

  private startWorker() {
    // Process jobs from the queue
    this.syncQueue.process('sync', 5, async (job: Job<SyncJobData>) => {
      return await this.processSyncJob(job);
    });
  }

  async queueSyncJob(data: SyncJobData): Promise<Job> {
    const job = await this.syncQueue.add('sync', data, {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 5000,
      },
      removeOnComplete: {
        age: 3600, // Keep completed jobs for 1 hour
        count: 1000,
      },
      removeOnFail: {
        age: 86400, // Keep failed jobs for 24 hours
      },
    });

    logger.info(`Queued sync job ${job.id}`, { tenantId: data.tenantId, integrationId: data.integrationId });
    return job;
  }

  private async processSyncJob(job: Job): Promise<any> {
    const { tenantId, integrationId, jobType, tenantPool } = job.data;
    const pool = tenantPool as Pool;

    try {
      // Update job status to running
      await pool.query(
        `UPDATE sync_jobs SET status = 'running', started_at = NOW() WHERE id = $1`,
        [job.id]
      );

      // Get integration config
      const configResult = await pool.query(
        `SELECT * FROM integration_configs WHERE id = $1 AND tenant_id = $2`,
        [integrationId, tenantId]
      );

      if (configResult.rows.length === 0) {
        throw new Error('Integration not found');
      }

      const config = configResult.rows[0];
      const credentials = JSON.parse(config.credentials);

      let itemsSynced = 0;
      let itemsFailed = 0;
      const errors: string[] = [];

      if (config.type === 'jira') {
        const result = await this.syncJira(pool, config, credentials, jobType, tenantId);
        itemsSynced = result.itemsSynced;
        itemsFailed = result.itemsFailed;
        errors.push(...result.errors);
      } else if (config.type === 'rtc') {
        const result = await this.syncRTC(pool, config, credentials, jobType, tenantId);
        itemsSynced = result.itemsSynced;
        itemsFailed = result.itemsFailed;
        errors.push(...result.errors);
      }

      // Update integration last sync
      await pool.query(
        `UPDATE integration_configs 
         SET last_sync_at = NOW(), last_sync_status = $1, last_sync_error = $2
         WHERE id = $3`,
        [
          itemsFailed === 0 ? 'success' : 'partial',
          errors.length > 0 ? errors.join('; ') : null,
          integrationId,
        ]
      );

      // Update sync job
      await pool.query(
        `UPDATE sync_jobs 
         SET status = 'completed', items_synced = $1, items_failed = $2, 
             error_message = $3, completed_at = NOW()
         WHERE id = $4`,
        [
          itemsSynced,
          itemsFailed,
          errors.length > 0 ? errors.join('; ') : null,
          job.id,
        ]
      );

      return { itemsSynced, itemsFailed, errors };
    } catch (error: any) {
      logger.error(`Sync job ${job.id} error`, error);

      // Update job status to failed
      await pool.query(
        `UPDATE sync_jobs 
         SET status = 'failed', error_message = $1, completed_at = NOW()
         WHERE id = $2`,
        [error.message, job.id]
      ).catch(() => {});

      // Update integration
      await pool.query(
        `UPDATE integration_configs 
         SET last_sync_status = 'error', last_sync_error = $1
         WHERE id = $2`,
        [error.message, integrationId]
      ).catch(() => {});

      throw error;
    }
  }

  private async syncJira(
    pool: Pool,
    config: any,
    credentials: any,
    jobType: string,
    tenantId: string
  ): Promise<{ itemsSynced: number; itemsFailed: number; errors: string[] }> {
    const jiraService = new JiraService({
      baseUrl: config.base_url,
      authType: config.auth_type,
      credentials,
    });

    const fieldMappings = config.field_mappings || {};
    const projectMappings = config.project_mappings || [];

    let itemsSynced = 0;
    let itemsFailed = 0;
    const errors: string[] = [];

    try {
      // Build JQL query based on project mappings
      const jql = projectMappings.length > 0
        ? `project IN (${projectMappings.map((p: any) => `"${p.key}"`).join(', ')})`
        : 'ORDER BY updated DESC';

      // Fetch issues from Jira
      const issues = await jiraService.getIssues(jql, 0, 1000);

      for (const issue of issues) {
        try {
          const workItemData = jiraService.mapJiraIssueToWorkItem(issue, fieldMappings);

          // Check if external link exists
          const existingLink = await pool.query(
            `SELECT work_item_id FROM external_links 
             WHERE integration_id = $1 AND external_id = $2`,
            [config.id, issue.key]
          );

          if (existingLink.rows.length > 0) {
            // Update existing work item
            const workItemId = existingLink.rows[0].work_item_id;
            await pool.query(
              `UPDATE work_items SET 
               title = $1, description = $2, status = $3, story_points = $4, updated_at = NOW()
               WHERE id = $5`,
              [
                workItemData.title,
                workItemData.description,
                workItemData.status,
                workItemData.storyPoints,
                workItemId,
              ]
            );

            // Update external link
            await pool.query(
              `UPDATE external_links SET last_synced_at = NOW(), sync_status = 'success'
               WHERE integration_id = $1 AND external_id = $2`,
              [config.id, issue.key]
            );
          } else {
            // Create new work item
            const workItemResult = await pool.query(
              `INSERT INTO work_items (
                tenant_id, type, title, description, status, story_points, external_id, external_url, metadata
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
              RETURNING id`,
              [
                tenantId,
                workItemData.type,
                workItemData.title,
                workItemData.description,
                workItemData.status || 'backlog',
                workItemData.storyPoints,
                workItemData.externalId,
                workItemData.externalUrl,
                JSON.stringify(workItemData.metadata),
              ]
            );

            const workItemId = workItemResult.rows[0].id;

            // Create external link
            await pool.query(
              `INSERT INTO external_links (
                tenant_id, integration_id, work_item_id, external_id, external_url, sync_direction
              ) VALUES ($1, $2, $3, $4, $5, $6)`,
              [
                tenantId,
                config.id,
                workItemId,
                workItemData.externalId,
                workItemData.externalUrl,
                config.sync_mode || 'bidirectional',
              ]
            );
          }

          itemsSynced++;
        } catch (error: any) {
          itemsFailed++;
          errors.push(`Failed to sync ${issue.key}: ${error.message}`);
          logger.error(`Failed to sync Jira issue ${issue.key}`, error);
        }
      }
    } catch (error: any) {
      errors.push(`Jira sync error: ${error.message}`);
      throw error;
    }

    return { itemsSynced, itemsFailed, errors };
  }

  private async syncRTC(
    pool: Pool,
    config: any,
    credentials: any,
    jobType: string,
    tenantId: string
  ): Promise<{ itemsSynced: number; itemsFailed: number; errors: string[] }> {
    const rtcService = new RTCService({
      baseUrl: config.base_url,
      authType: config.auth_type,
      credentials,
      projectArea: config.project_mappings?.[0]?.projectArea,
    });

    const fieldMappings = config.field_mappings || {};

    let itemsSynced = 0;
    let itemsFailed = 0;
    const errors: string[] = [];

    try {
      // Fetch work items from RTC
      const workItems = await rtcService.getWorkItems(
        config.project_mappings?.[0]?.projectArea || '',
        undefined,
        1000
      );

      for (const rtcItem of workItems) {
        try {
          const workItemData = rtcService.mapRTCWorkItemToWorkItem(rtcItem, fieldMappings);
          const externalId = rtcItem.dcterms.identifier;

          // Check if external link exists
          const existingLink = await pool.query(
            `SELECT work_item_id FROM external_links 
             WHERE integration_id = $1 AND external_id = $2`,
            [config.id, externalId]
          );

          if (existingLink.rows.length > 0) {
            // Update existing work item
            const workItemId = existingLink.rows[0].work_item_id;
            await pool.query(
              `UPDATE work_items SET 
               title = $1, description = $2, status = $3, story_points = $4, updated_at = NOW()
               WHERE id = $5`,
              [
                workItemData.title,
                workItemData.description,
                workItemData.status,
                workItemData.storyPoints,
                workItemId,
              ]
            );

            // Update external link
            await pool.query(
              `UPDATE external_links SET last_synced_at = NOW(), sync_status = 'success'
               WHERE integration_id = $1 AND external_id = $2`,
              [config.id, externalId]
            );
          } else {
            // Create new work item
            const workItemResult = await pool.query(
              `INSERT INTO work_items (
                tenant_id, type, title, description, status, story_points, external_id, external_url, metadata
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
              RETURNING id`,
              [
                tenantId,
                workItemData.type,
                workItemData.title,
                workItemData.description,
                workItemData.status || 'backlog',
                workItemData.storyPoints,
                workItemData.externalId,
                workItemData.externalUrl,
                JSON.stringify(workItemData.metadata),
              ]
            );

            const workItemId = workItemResult.rows[0].id;

            // Create external link
            await pool.query(
              `INSERT INTO external_links (
                tenant_id, integration_id, work_item_id, external_id, external_url, sync_direction
              ) VALUES ($1, $2, $3, $4, $5, $6)`,
              [
                tenantId,
                config.id,
                workItemId,
                workItemData.externalId,
                workItemData.externalUrl,
                config.sync_mode || 'bidirectional',
              ]
            );
          }

          itemsSynced++;
        } catch (error: any) {
          itemsFailed++;
          errors.push(`Failed to sync ${rtcItem.dcterms.identifier}: ${error.message}`);
          logger.error(`Failed to sync RTC work item ${rtcItem.dcterms.identifier}`, error);
        }
      }
    } catch (error: any) {
      errors.push(`RTC sync error: ${error.message}`);
      throw error;
    }

    return { itemsSynced, itemsFailed, errors };
  }

  async getJobStatus(jobId: string): Promise<any> {
    const job = await this.syncQueue.getJob(jobId);
    if (!job) {
      return null;
    }

    const state = await job.getState();
    const progress = job.progress();

    return {
      id: job.id,
      state,
      progress,
      data: job.data,
      result: job.returnvalue,
      failedReason: job.failedReason,
    };
  }

  async close() {
    await this.syncQueue.close();
    for (const worker of this.workers.values()) {
      await worker.close();
    }
  }
}

// Singleton instance
let syncJobServiceInstance: SyncJobService | null = null;

export function getSyncJobService(): SyncJobService {
  if (!syncJobServiceInstance) {
    syncJobServiceInstance = new SyncJobService();
  }
  return syncJobServiceInstance;
}

