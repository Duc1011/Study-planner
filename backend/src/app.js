'use strict';
require('./config/env');              // validate biến môi trường trước tiên
const express      = require('express');
const cors         = require('cors');
const { PORT, FRONTEND_ORIGIN, NODE_ENV } = require('./config/env');
const errorHandler = require('./middleware/errorHandler');
const notiSvc      = require('./services/notifications.service');

const app = express();

/* ─── CORS ─────────────────────────────────────────────── */
app.use(cors({
  // Cho phép tất cả nguồn gốc khi dev (Live Server dùng port ngẫu nhiên)
  origin: NODE_ENV === 'development'
    ? true
    : FRONTEND_ORIGIN,
  credentials: true,
}));

/* ─── Body parser ───────────────────────────────────────── */
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

/* ─── Static Files (Uploads) ────────────────────────────── */
const path = require('path');
app.use('/uploads', express.static(path.join(__dirname, '../public/uploads')));

/* ─── Health check ──────────────────────────────────────── */
app.get('/health', (_req, res) => {
  res.json({ ok: true, env: NODE_ENV, time: new Date().toISOString() });
});

/* ─── API Routes ────────────────────────────────────────── */
const BASE = '/api/v1';
app.use(`${BASE}/auth`,            require('./routes/auth.routes'));
app.use(`${BASE}/users`,           require('./routes/users.routes'));
app.use(`${BASE}/subjects`,        require('./routes/subjects.routes'));
app.use(`${BASE}/tasks`,           require('./routes/tasks.routes'));
app.use(`${BASE}/notifications`,   require('./routes/notifications.routes'));
app.use(`${BASE}/admin`,           require('./routes/admin.routes'));
app.use(`${BASE}/calendar-events`, require('./routes/calendarEvents.routes'));

/* ─── 404 ───────────────────────────────────────────────── */
app.use((_req, res) => {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Endpoint không tồn tại.' } });
});

/* ─── Global error handler ──────────────────────────────── */
app.use(errorHandler);

/* ─── Start server ──────────────────────────────────────── */
app.listen(PORT, () => {
  console.log(`\n🚀 Study Planner API đang chạy tại: http://localhost:${PORT}`);
  console.log(`   Môi trường : ${NODE_ENV}`);
  console.log(`   Health     : http://localhost:${PORT}/health\n`);
});

/* ─── Cron: tạo nhắc việc mỗi giờ ─────────────────────── */
notiSvc.generateReminders().catch(console.error);
setInterval(() => notiSvc.generateReminders().catch(console.error), 60 * 60 * 1000);

module.exports = app;
