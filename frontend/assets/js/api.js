/**
 * Study Planner — Frontend API Client
 * Wrapper fetch gọi Backend Express API tại /api/v1
 *
 * Cách dùng:
 *   const { data } = await Api.auth.login({ email, password });
 *   const { data } = await Api.tasks.list({ status: 'TODO' });
 */

const API_BASE = (window.APP_CONFIG?.API_BASE) || 'http://localhost:3000/api/v1';

/* ─────────────────────────────────────────
   Core fetch wrapper
   ───────────────────────────────────────── */

async function request(method, path, { body, params } = {}) {
  const token = localStorage.getItem('sp_token');

  // Build URL với query params
  const url = new URL(`${API_BASE}${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const headers = {};
  if (!(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url.toString(), {
    method,
    headers,
    body: body instanceof FormData ? body : (body ? JSON.stringify(body) : undefined),
  });

  const json = await res.json().catch(() => ({ success: false, error: { message: 'Lỗi phân tích phản hồi' } }));

  if (!res.ok) {
    // Hết hạn token — tự đăng xuất (chỉ khi KHÔNG ở trang login/register)
    if (res.status === 401) {
      const onAuthPage = window.location.pathname.includes('login.html') ||
                         window.location.pathname.includes('register.html') ||
                         window.location.pathname.includes('forgot-password.html') ||
                         window.location.pathname.includes('reset-password.html');
      if (!onAuthPage) {
        localStorage.removeItem('sp_token');
        localStorage.removeItem('sp_user');
        const inPages = window.location.pathname.includes('/pages/');
        window.location.href = inPages ? 'login.html' : 'pages/login.html';
      }
    }
    const err = new Error(json.error?.message || `HTTP ${res.status}`);
    err.code   = json.error?.code;
    err.status = res.status;
    throw err;
  }

  return json;
}

const get    = (path, params)  => request('GET',    path, { params });
const post   = (path, body)    => request('POST',   path, { body });
const put    = (path, body)    => request('PUT',    path, { body });
const patch  = (path, body)    => request('PATCH',  path, { body });
const del    = (path)          => request('DELETE', path);

/* ─────────────────────────────────────────
   API Endpoints
   ───────────────────────────────────────── */

const Api = {

  /* Auth */
  auth: {
    register: (data)   => post('/auth/register', data),
    login:    (data)   => post('/auth/login',    data),
    forgotPassword: (data) => post('/auth/forgot-password', data),
    resetPassword:  (data) => post('/auth/reset-password', data),
    logout:   ()       => post('/auth/logout',   {}),
    me:       ()       => get('/auth/me'),
  },

  /* Users / Profile */
  users: {
    getProfile:     ()     => get('/users/profile'),
    updateProfile:  (data) => put('/users/profile',  data),
    changePassword: (data) => put('/users/password', data),
    uploadAvatar:   (data) => post('/users/me/avatar', data),
  },

  /* Subjects */
  subjects: {
    list:   ()        => get('/subjects'),
    create: (data)    => post('/subjects',      data),
    get:    (id)      => get(`/subjects/${id}`),
    update: (id, data)=> put(`/subjects/${id}`, data),
    delete: (id)      => del(`/subjects/${id}`),
  },

  /* Tasks */
  tasks: {
    list:     (params) => get('/tasks',          params),
    create:   (data)   => post('/tasks',         data),
    get:      (id)     => get(`/tasks/${id}`),
    update:   (id, data)=> put(`/tasks/${id}`,   data),
    delete:   (id)     => del(`/tasks/${id}`),
    upcoming: ()       => get('/tasks/upcoming'),
    stats:    ()       => get('/tasks/stats'),
  },



  /* Notifications */
  notifications: {
    list:       ()   => get('/notifications'),
    markRead:   (id) => patch(`/notifications/${id}/read`),
    markAllRead:()   => patch('/notifications/read-all'),
  },

  /* Calendar Events */
  calendarEvents: {
    list:       (params)  => get('/calendar-events', params),
    create:     (data)    => post('/calendar-events', data),
    update:     (id, data)=> patch(`/calendar-events/${id}`, data),
    delete:     (id)      => del(`/calendar-events/${id}`),
    previewICS: (formData)=> request('POST', '/calendar-events/ics/preview', { body: formData }),
    importICS:  (events)  => post('/calendar-events/ics/import', { events }),
    dashboard:  ()        => get('/calendar-events/dashboard'),
  },

  /* Admin */
  admin: {
    listUsers:  (params)         => get('/admin/users', params),
    setStatus:  (id, isActive)   => patch(`/admin/users/${id}/status`, { isActive }),
    auditLogs:  (params)         => get('/admin/audit-logs', params),
    stats:      ()               => get('/admin/stats'),
  },
};

/* Expose globally */
window.Api = Api;
