import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('safetext_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData) {
    if (typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else {
      delete config.headers['Content-Type'];
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('safetext_token');
      localStorage.removeItem('safetext_user');
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  updateProfile: (data) => api.patch('/auth/me', data),
  changePassword: (data) => api.post('/auth/change-password', data),
};

export const moderationApi = {
  analyze: (data) => api.post('/moderation/analyze', data),
  analyzeImage: (formData) => api.post('/moderation/analyze-image', formData),
  predict: (data) => api.post('/moderation/predict', data),
  explain: (data) => api.post('/moderation/explain', data),
  regenerateExplanation: (id) => api.post(`/moderation/records/${id}/explain`),
  aiCoach: (id) => api.post(`/moderation/records/${id}/ai-coach`),
  rewrite: (data) => api.post('/moderation/rewrite', data),
  history: (params) => api.get('/moderation/history', { params }),
  dashboardSummary: () => api.get('/moderation/dashboard-summary'),
  getRecord: (id) => api.get(`/moderation/records/${id}`),
};

export const reviewsApi = {
  queue: (params) => api.get('/reviews/queue', { params }),
  history: (recordId) => api.get(`/reviews/${recordId}/history`),
  submit: (recordId, data) => api.post(`/reviews/${recordId}`, data),
};

export const policiesApi = {
  getActive: () => api.get('/policies/active'),
  listVersions: () => api.get('/policies'),
  updateActive: (data) => api.put('/policies/active', data),
};

export const adminApi = {
  users: (params) => api.get('/admin/users', { params }),
  updateUser: (userId, data) => api.patch(`/admin/users/${userId}`, data),
  auditLogs: (params) => api.get('/admin/audit-logs', { params }),
  analytics: () => api.get('/admin/analytics'),
  getAiSettings: () => api.get('/admin/ai-settings'),
  updateAiSettings: (data) => api.put('/admin/ai-settings', data),
  testAiConnections: () => api.post('/admin/ai-settings/test'),
  seedDemo: () => api.post('/admin/seed-demo'),
};

export const systemApi = {
  health: () => axios.get('/health').catch(() => axios.get('http://127.0.0.1:8000/health')),
};

export function extractErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  const detail = err?.response?.data?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail.map((d) => d.msg || JSON.stringify(d)).join('; ');
  }
  return err?.message || fallback;
}

export default api;
