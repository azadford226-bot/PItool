import axios, { AxiosInstance } from 'axios';
import { createLogger } from '../../utils/logger';

const logger = createLogger('RTCService');

export interface RTCConfig {
  baseUrl: string;
  authType: 'basic' | 'oauth';
  credentials: {
    username?: string;
    password?: string;
    accessToken?: string;
  };
  projectArea?: string;
}

export interface RTCWorkItem {
  dcterms: {
    identifier: string;
    title: string;
    description?: string;
    type: string;
    state?: string;
    [key: string]: any;
  };
  oslc_cm: {
    status?: string;
    priority?: string;
    assignedTo?: string;
    [key: string]: any;
  };
  rtc_cm: {
    storyPoints?: number;
    iteration?: string;
    teamArea?: string;
    [key: string]: any;
  };
  rdf: {
    about: string;
  };
}

export class RTCService {
  private client: AxiosInstance;
  private config: RTCConfig;

  constructor(config: RTCConfig) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.baseUrl,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });

    // Set up authentication
    if (config.authType === 'basic') {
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
      // RTC/ELM typically uses OSLC endpoints
      const response = await this.client.get('/oslc/contexts');
      return response.status === 200;
    } catch (error) {
      logger.error('RTC connection test failed', error);
      return false;
    }
  }

  async getProjectAreas(): Promise<any[]> {
    try {
      const response = await this.client.get('/oslc/contexts');
      return response.data || [];
    } catch (error) {
      logger.error('Failed to fetch RTC project areas', error);
      throw error;
    }
  }

  async getWorkItems(
    projectArea: string,
    query?: string,
    pageSize: number = 50
  ): Promise<RTCWorkItem[]> {
    try {
      // RTC uses OSLC Query syntax
      const oslcQuery = query || 'oslc_cm:type="com.ibm.team.workitem.type.story"';
      const response = await this.client.get('/oslc/workitems', {
        params: {
          'oslc_cm': 'query',
          'oslc.where': oslcQuery,
          'oslc.pageSize': pageSize,
        },
      });

      return response.data || [];
    } catch (error) {
      logger.error('Failed to fetch RTC work items', error);
      throw error;
    }
  }

  async getWorkItem(workItemId: string): Promise<RTCWorkItem> {
    try {
      const response = await this.client.get(`/oslc/workitems/${workItemId}`);
      return response.data;
    } catch (error) {
      logger.error(`Failed to fetch RTC work item ${workItemId}`, error);
      throw error;
    }
  }

  async createWorkItem(workItem: any, projectArea: string): Promise<RTCWorkItem> {
    try {
      const response = await this.client.post('/oslc/workitems', workItem, {
        params: {
          projectArea,
        },
      });
      return response.data;
    } catch (error) {
      logger.error('Failed to create RTC work item', error);
      throw error;
    }
  }

  async updateWorkItem(workItemId: string, updates: any): Promise<void> {
    try {
      await this.client.put(`/oslc/workitems/${workItemId}`, updates);
    } catch (error) {
      logger.error(`Failed to update RTC work item ${workItemId}`, error);
      throw error;
    }
  }

  async getIterations(projectArea: string): Promise<any[]> {
    try {
      const response = await this.client.get('/oslc/iterations', {
        params: { projectArea },
      });
      return response.data || [];
    } catch (error) {
      logger.error('Failed to fetch RTC iterations', error);
      throw error;
    }
  }

  mapRTCWorkItemToWorkItem(rtcItem: RTCWorkItem, fieldMappings: any): any {
    return {
      externalId: rtcItem.dcterms.identifier,
      externalUrl: rtcItem.rdf.about,
      title: rtcItem.dcterms.title,
      description: rtcItem.dcterms.description,
      type: mapRTCTypeToWorkItemType(rtcItem.dcterms.type),
      status: rtcItem.oslc_cm.status || rtcItem.dcterms.state,
      storyPoints: rtcItem.rtc_cm.storyPoints,
      assigneeEmail: rtcItem.oslc_cm.assignedTo,
      metadata: {
        rtcId: rtcItem.dcterms.identifier,
        iteration: rtcItem.rtc_cm.iteration,
        teamArea: rtcItem.rtc_cm.teamArea,
      },
    };
  }
}

function mapRTCTypeToWorkItemType(rtcType: string): string {
  const typeMap: Record<string, string> = {
    'com.ibm.team.workitem.type.epic': 'epic',
    'com.ibm.team.workitem.type.feature': 'feature',
    'com.ibm.team.workitem.type.story': 'story',
    'com.ibm.team.workitem.type.task': 'task',
    'com.ibm.team.workitem.type.defect': 'bug',
  };

  return typeMap[rtcType] || 'task';
}

