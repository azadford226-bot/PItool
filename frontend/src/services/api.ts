import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3001/api/v1',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add tenant ID from subdomain or localStorage
api.interceptors.request.use((config) => {
  const hostname = window.location.hostname;
  const subdomain = hostname.split('.')[0];
  
  // For development, use default tenant if no subdomain
  let tenantId = subdomain;
  if (!tenantId || tenantId === 'localhost' || tenantId === '127.0.0.1' || tenantId === 'www') {
    tenantId = localStorage.getItem('tenantId') || 'dev-tenant-1'; // Default tenant for development
  }
  
  config.headers['X-Tenant-ID'] = tenantId;

  const token = localStorage.getItem('token');
  if (token) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

