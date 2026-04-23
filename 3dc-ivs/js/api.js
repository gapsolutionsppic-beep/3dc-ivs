// Lightweight API client + shared helpers
const API_BASE = 'api';

async function apiFetch(path, options = {}) {
  const res = await fetch(`${API_BASE}/${path}`, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 401 && !path.startsWith('auth.php')) {
    // Session expired or never signed in — bounce to login.
    // Return a promise that never resolves so callers' .catch handlers don't
    // flash an error message during the navigation.
    window.location.replace('login.html');
    return new Promise(() => {});
  }
  if (res.status === 204) return null;
  let data = null;
  try { data = await res.json(); } catch (_) {}
  if (!res.ok) {
    const msg = (data && data.error) ? data.error : `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

const API = {
  // Customer items
  listCustomerItems: (customerCode) =>
    apiFetch('customer-items.php' + (customerCode ? `?customerCode=${encodeURIComponent(customerCode)}` : '')),
  createCustomerItem: (body) =>
    apiFetch('customer-items.php', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomerItem: (id, body) =>
    apiFetch(`customer-items.php?id=${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteCustomerItem: (id) =>
    apiFetch(`customer-items.php?id=${id}`, { method: 'DELETE' }),
  listCustomerCodes: () => apiFetch('customer-codes.php'),

  // Orders
  listOrders: (status) =>
    apiFetch('orders.php' + (status ? `?status=${encodeURIComponent(status)}` : '')),
  createOrder: (body) =>
    apiFetch('orders.php', { method: 'POST', body: JSON.stringify(body) }),
  updateOrder: (id, body) =>
    apiFetch(`orders.php?id=${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteOrder: (id) =>
    apiFetch(`orders.php?id=${id}`, { method: 'DELETE' }),

  // Process status
  listProcessStatus: (department) =>
    apiFetch('process-status.php' + (department ? `?department=${encodeURIComponent(department)}` : '')),
  updateProcessStatus: (id, body) =>
    apiFetch(`process-status.php?id=${id}`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Delivery plan & dashboard
  listDeliveryPlan: () => apiFetch('delivery-plan.php'),
  dashboardSummary: () => apiFetch('dashboard-summary.php'),

  // Auth
  login: (username, password) => apiFetch('auth.php?action=login', {
    method: 'POST', body: JSON.stringify({ username, password }),
  }),
  logout: () => apiFetch('auth.php?action=logout', { method: 'POST' }),
  me: () => apiFetch('auth.php?action=me'),
  changePassword: (currentPassword, newPassword) => apiFetch('auth.php?action=change-password', {
    method: 'POST', body: JSON.stringify({ currentPassword, newPassword }),
  }),

  // Users (superadmin only)
  listUsers: () => apiFetch('users.php'),
  createUser: (body) => apiFetch('users.php', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) => apiFetch(`users.php?id=${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteUser: (id) => apiFetch(`users.php?id=${id}`, { method: 'DELETE' }),
};
