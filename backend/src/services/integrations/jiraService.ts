import axios, { AxiosInstance } from 'axios';
import { createLogger } from '../../utils/logger';

const logger = createLogger('JiraService');

export interface JiraConfig {
  baseUrl: string;
  authType: 'oauth' | 'token' | 'basic';
  credentials: {
    token?: string;
    username?: string;
    password?: string;
    accessToken?: string;
    refreshToken?: string;
  };
}

export interface JiraIssue {
  id: string;
  key: string;
  fields: {
    summary: string;
    description?: string;
    issuetype: { name: string; id: string };
    status: { name: string; id: string };
    assignee?: { emailAddress: string; displayName: string };
    storyPoints?: number;
    customfield_10016?: number; // Story points field (varies by Jira instance)
    sprint?: { id: number; name: string };
    parent?: { key: string; fields: { summary: string } };
    labels: string[];
    [key: string]: any;
  };
  self: string;
}

export class JiraService {
  private client: AxiosInstance;
  private config: JiraConfig;

  constructor(config: JiraConfig) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.baseUrl,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Set up authentication
    if (config.authType === 'token') {
      this.client.defaults.headers.common['Authorization'] = `Bearer ${config.credentials.token}`;
    } else if (config.authType === 'basic') {
      const auth = Buffer.from(
        `${config.credentials.username}:${config.credentials.password}`
      ).toString('base64');
      this.client.defaults.headers.common['Authorization'] = `Basic ${auth}`;
    } else if (config.authType === 'oauth' && config.credentials.accessToken) {
      this.client.defaults.headers.common['Authorization'] = `Bearer ${config.credentials.accessToken}`;
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.client.get('/rest/api/3/myself');
      return response.status === 200;
    } catch (error) {
      logger.error('Jira connection test failed', error);
      return false;
    }
  }

  async getProjects(): Promise<any[]> {
    try {
      const response = await this.client.get('/rest/api/3/project');
      return response.data;
    } catch (error) {
      logger.error('Failed to fetch Jira projects', error);
      throw error;
    }
  }

  async getIssues(jql: string, startAt: number = 0, maxResults: number = 50): Promise<JiraIssue[]> {
    try {
      const response = await this.client.get('/rest/api/3/search', {
        params: {
          jql,
          startAt,
          maxResults,
          fields: [
            'summary',
            'description',
            'issuetype',
            'status',
            'assignee',
            'customfield_10016', // Story points
            'sprint',
            'parent',
            'labels',
          ].join(','),
        },
      });

      return response.data.issues || [];
    } catch (error) {
      logger.error('Failed to fetch Jira issues', error);
      throw error;
    }
  }

  async getIssue(issueKey: string): Promise<JiraIssue> {
    try {
      const response = await this.client.get(`/rest/api/3/issue/${issueKey}`);
      return response.data;
    } catch (error) {
      logger.error(`Failed to fetch Jira issue ${issueKey}`, error);
      throw error;
    }
  }

  async createIssue(issue: {
    project: { key: string };
    summary: string;
    description?: string;
    issuetype: { name: string };
    [key: string]: any;
  }): Promise<JiraIssue> {
    try {
      const response = await this.client.post('/rest/api/3/issue', {
        fields: issue,
      });
      return response.data;
    } catch (error) {
      logger.error('Failed to create Jira issue', error);
      throw error;
    }
  }

  async updateIssue(issueKey: string, fields: any): Promise<void> {
    try {
      await this.client.put(`/rest/api/3/issue/${issueKey}`, {
        fields,
      });
    } catch (error) {
      logger.error(`Failed to update Jira issue ${issueKey}`, error);
      throw error;
    }
  }

  async getSprints(boardId: number): Promise<any[]> {
    try {
      const response = await this.client.get(`/rest/agile/1.0/board/${boardId}/sprint`, {
        params: { state: 'active,future' },
      });
      return response.data.values || [];
    } catch (error) {
      logger.error('Failed to fetch Jira sprints', error);
      throw error;
    }
  }

  async addIssueToSprint(issueKey: string, sprintId: number): Promise<void> {
    try {
      await this.client.post(`/rest/agile/1.0/sprint/${sprintId}/issue`, {
        issues: [issueKey],
      });
    } catch (error) {
      logger.error(`Failed to add issue ${issueKey} to sprint ${sprintId}`, error);
      throw error;
    }
  }

  mapJiraIssueToWorkItem(issue: JiraIssue, fieldMappings: any): any {
    const mappings = {
      title: 'fields.summary',
      description: 'fields.description',
      type: 'fields.issuetype.name',
      status: 'fields.status.name',
      storyPoints: 'fields.customfield_10016',
      assignee: 'fields.assignee.emailAddress',
      ...fieldMappings,
    };

    const getNestedValue = (obj: any, path: string) => {
      return path.split('.').reduce((o, p) => o?.[p], obj);
    };

    return {
      externalId: issue.key,
      externalUrl: `${this.config.baseUrl}/browse/${issue.key}`,
      title: getNestedValue(issue, mappings.title) || issue.fields.summary,
      description: getNestedValue(issue, mappings.description) || issue.fields.description,
      type: mapJiraTypeToWorkItemType(getNestedValue(issue, mappings.type) || issue.fields.issuetype.name),
      status: getNestedValue(issue, mappings.status) || issue.fields.status.name,
      storyPoints: getNestedValue(issue, mappings.storyPoints) || issue.fields.customfield_10016,
      assigneeEmail: getNestedValue(issue, mappings.assignee) || issue.fields.assignee?.emailAddress,
      metadata: {
        jiraKey: issue.key,
        jiraId: issue.id,
        labels: issue.fields.labels || [],
      },
    };
  }
}

function mapJiraTypeToWorkItemType(jiraType: string): string {
  const typeMap: Record<string, string> = {
    Epic: 'epic',
    Story: 'story',
    Task: 'task',
    Bug: 'bug',
    'Technical Task': 'enabler',
    Spike: 'spike',
  };

  return typeMap[jiraType.toLowerCase()] || 'task';
}

