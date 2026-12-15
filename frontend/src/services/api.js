import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
});

// Attach JWT token
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401
api.interceptors.response.use(
  r => r,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

// Auth
export const login = (data) => api.post('/auth/login', data);
export const getMe = () => api.get('/auth/me');

// Products
export const getProducts = (params) => api.get('/products', { params });
export const getProduct = (id) => api.get(`/products/${id}`);
export const createProduct = (data) => api.post('/products', data);
export const updateProduct = (id, data) => api.put(`/products/${id}`, data);
export const deleteProduct = (id) => api.delete(`/products/${id}`);
export const getCategories = () => api.get('/products/categories/all');

// Inventory
export const getInventory = (params) => api.get('/inventory', { params });
export const getInventorySummary = () => api.get('/inventory/summary');
export const updateInventory = (id, data) => api.put(`/inventory/${id}`, data);
export const adjustInventory = (data) => api.post('/inventory/adjust', data);
export const getLowStock = () => api.get('/inventory/alerts/low-stock');

// Sales
export const getSales = (params) => api.get('/sales', { params });
export const getSalesSummary = (params) => api.get('/sales/summary', { params });

// Dashboard
export const getDashboardOverview = () => api.get('/dashboard/overview');
export const getInventoryHealth = () => api.get('/dashboard/inventory-health');
export const getSalesPerformance = (params) => api.get('/dashboard/sales-performance', { params });

// Excel
export const downloadInventoryExcel = () => api.get('/excel/download/inventory', { responseType: 'blob' });
export const downloadProductsExcel = () => api.get('/excel/download/products', { responseType: 'blob' });
export const downloadSalesExcel = () => api.get('/excel/download/sales', { responseType: 'blob' });
export const uploadInventoryExcel = (file) => {
  const fd = new FormData(); fd.append('file', file);
  return api.post('/excel/upload/inventory', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const uploadProductsExcel = (file) => {
  const fd = new FormData(); fd.append('file', file);
  return api.post('/excel/upload/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
};

// Prompt
export const executePrompt = (prompt) => api.post('/prompt/execute', { prompt });
export const getPromptDashboard = (period) => api.post('/prompt/dashboard', { period });

// Users
export const getUsers = () => api.get('/users');
export const createUser = (data) => api.post('/users', data);
export const updateUser = (id, data) => api.put(`/users/${id}`, data);
export const getAuditLogs = () => api.get('/users/audit-logs');

// Agent tokens
export const getAgentTokens = () => api.get('/auth/agent/tokens');
export const createAgentToken = (data) => api.post('/auth/agent/login', data);
export const revokeAgentToken = (id) => api.delete(`/auth/agent/tokens/${id}`);
