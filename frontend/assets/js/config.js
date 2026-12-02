/**
 * Study Planner — App Configuration
 *
 * USE_MOCK: true  → dùng localStorage (demo offline, không cần backend)
 * USE_MOCK: false → kết nối Backend API tại API_BASE
 *
 * Để chạy với backend thật:
 *   1. Chạy: npm run dev (trong thư mục /backend)
 *   2. Đổi USE_MOCK thành false bên dưới
 *   3. Refresh trang
 */
const APP_CONFIG = {
  API_BASE:    'http://localhost:3000/api/v1',
  API_BASE_URL: 'http://localhost:3000/api/v1', // alias cũ
  API_ORIGIN:  'http://localhost:3000',
  USE_MOCK:    false,   // ← false = dùng Backend API thật
  STORAGE_KEY: 'svp_app_db',
  SESSION_KEY:  'svp_session',
};

window.APP_CONFIG = APP_CONFIG;
