import axios from 'axios';
import Constants from 'expo-constants';
import { storage } from '../utils/storage';

// Get backend URL - detect local development vs production
const getBaseUrl = () => {
  // For web, check if we're on localhost (development)
  if (typeof window !== 'undefined' && window.location) {
    const { hostname, protocol, origin } = window.location;
    
    // If running on localhost, connect directly to backend on port 8001
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8001';
    }
    
    // If on preview/production domain, use the same origin (backend is proxied)
    if (hostname.includes('preview.emergentagent.com') || hostname.includes('emergent')) {
      return origin; // Use same domain, backend is at /api
    }
  }
  
  // For production or native, use environment variable
  const envUrl = Constants.expoConfig?.extra?.EXPO_PUBLIC_BACKEND_URL || 
                 process.env.EXPO_PUBLIC_BACKEND_URL;
  
  if (envUrl) {
    return envUrl;
  }
  
  // Last fallback
  return 'http://localhost:8001';
};

const BASE_URL = getBaseUrl();
console.log('API Base URL:', BASE_URL);

export const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await storage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        console.log('Request with auth token:', config.url);
      } else {
        console.log('No auth token found for request:', config.url);
      }
    } catch (error) {
      console.error('Error getting token from storage:', error);
    }
    return config;
  },
  (error) => {
    console.error('Request interceptor error:', error);
    return Promise.reject(error);
  }
);

// Handle auth errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      await storage.removeItem('token');
      await storage.removeItem('user');
    }
    return Promise.reject(error);
  }
);
