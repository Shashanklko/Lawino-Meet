/**
 * LawinoMeet Domain & Microservice Topology Configuration
 * Supports independent deployment of Client Portal vs Platform Admin Console across separate domains/subdomains.
 */

const defaultClientUrl =
  typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost'
    ? `${window.location.protocol}//${window.location.hostname}`
    : 'http://localhost:3000';

export const DOMAIN_CONFIG = {
  // Public client-facing website URL
  CLIENT_PORTAL_URL: import.meta.env.VITE_CLIENT_URL || defaultClientUrl,
  
  // Standalone Platform Admin Console URL
  ADMIN_PORTAL_URL: import.meta.env.VITE_ADMIN_URL || 'http://localhost:5174',

  // Microservices API Gateway or Direct Service Roots
  API_GATEWAY_URL: import.meta.env.VITE_API_GATEWAY_URL || '',
  
  // Environment identifier ('development' | 'production' | 'staging')
  ENVIRONMENT: import.meta.env.MODE || 'development',
};

export const getClientPortalUrl = (path = '') => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${DOMAIN_CONFIG.CLIENT_PORTAL_URL}${cleanPath}`;
};

export const getAdminPortalUrl = (path = '') => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${DOMAIN_CONFIG.ADMIN_PORTAL_URL}${cleanPath}`;
};
