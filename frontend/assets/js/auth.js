/**
 * Study Planner — Auth Module
 *
 * Hỗ trợ 2 chế độ (kiểm soát bởi APP_CONFIG.USE_MOCK):
 *   true  → localStorage mock (offline demo)
 *   false → Backend API thật (http://localhost:3000)
 */
const Auth = {

  /* ── Helpers ── */
  getToken()  { return localStorage.getItem('sp_token'); },
  getUser()   {
    try {
      return JSON.parse(localStorage.getItem('sp_user') || 'null');
    } catch (_err) {
      localStorage.removeItem('sp_token');
      localStorage.removeItem('sp_user');
      return null;
    }
  },
  isLoggedIn(){ return !!this.getToken(); },

  // Compat alias cũ
  session() {
    const user = this.getUser();
    if (!user) return null;
    return { userId: user.id, email: user.email };
  },
  user() { return this.getUser(); },

  /* ── LOGIN ── */
  async login(email, password) {
    if (APP_CONFIG.USE_MOCK) {
      // Chế độ mock: tìm trong localStorage Store
      const db   = Store.load();
      const user = db.users.find(
        (u) => u.email.toLowerCase() === email.toLowerCase() && u.password === password && u.isActive !== false
      );
      if (!user) throw new Error('Email hoặc mật khẩu không đúng');
      localStorage.setItem('sp_token', 'mock-token-' + user.id);
      localStorage.setItem('sp_user',  JSON.stringify(user));
      return user;
    }

    // Chế độ API thật
    const res  = await Api.auth.login({ email, password });
    const { user, accessToken } = res.data;
    localStorage.setItem('sp_token', accessToken);
    localStorage.setItem('sp_user',  JSON.stringify(user));
    return user;
  },

  /* ── REGISTER ── */
  async register({ email, password, fullName, studentCode }) {
    if (APP_CONFIG.USE_MOCK) {
      const db = Store.load();
      if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
        throw new Error('Email đã được sử dụng');
      }
      const user = { id: uid(), email, password, fullName, studentCode: studentCode || '', role: 'STUDENT', isActive: true };
      db.users.push(user);
      Store.save(db);
      localStorage.setItem('sp_token', 'mock-token-' + user.id);
      localStorage.setItem('sp_user',  JSON.stringify(user));
      return user;
    }

    // Chế độ API thật
    const res = await Api.auth.register({ email, password, fullName, studentCode });
    const { user, accessToken } = res.data;
    localStorage.setItem('sp_token', accessToken);
    localStorage.setItem('sp_user',  JSON.stringify(user));
    return user;
  },

  async forgotPassword(email) {
    const cleanEmail = (email || '').trim();
    if (!cleanEmail) throw new Error('Vui lòng nhập email.');

    if (APP_CONFIG.USE_MOCK) {
      const db = Store.load();
      const user = db.users.find((u) => u.email.toLowerCase() === cleanEmail.toLowerCase() && u.isActive !== false);
      if (!user) {
        return {
          message: 'Nếu email tồn tại và đang hoạt động, liên kết lấy lại mật khẩu sẽ được gửi đến email của bạn.',
        };
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      db.passwordResetTokens = [
        {
          code,
          email: cleanEmail,
          usedAt: null,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          createdAt: new Date().toISOString(),
        },
        ...(db.passwordResetTokens || []),
      ].slice(0, 50);
      Store.save(db);
      return {
        message: 'Nếu email tồn tại và đang hoạt động, mã xác minh sẽ được gửi đến email của bạn.',
      };
    }

    const res = await Api.auth.forgotPassword({ email: cleanEmail });
    return res.data;
  },

  async resetPassword({ token, email, code, newPassword, confirmPassword }) {
    const cleanEmail = (email || '').trim();
    const cleanCode = (code || '').trim();
    if (!token && !cleanEmail) throw new Error('Vui lòng nhập email.');
    if (!token && !/^\d{6}$/.test(cleanCode)) throw new Error('Mã xác minh phải gồm 6 chữ số.');
    if (!newPassword || newPassword.length < 6) throw new Error('Mật khẩu mới tối thiểu 6 ký tự.');
    if (newPassword !== confirmPassword) throw new Error('Mật khẩu mới và xác nhận mật khẩu không khớp.');

    if (APP_CONFIG.USE_MOCK) {
      const db = Store.load();
      const reset = token
        ? (db.passwordResetTokens || []).find((item) => item.token === token && !item.usedAt)
        : (db.passwordResetTokens || []).find((item) => item.email.toLowerCase() === cleanEmail.toLowerCase() && item.code === cleanCode && !item.usedAt);
      if (!reset || new Date(reset.expiresAt) <= new Date()) {
        throw new Error('Mã xác minh không hợp lệ hoặc đã hết hạn.');
      }
      const user = db.users.find((u) => u.email.toLowerCase() === reset.email.toLowerCase());
      if (!user) throw new Error('Không tìm thấy tài khoản.');
      user.password = newPassword;
      reset.usedAt = new Date().toISOString();
      Store.save(db);
      return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' };
    }

    const res = await Api.auth.resetPassword({ token, email: cleanEmail, code: cleanCode, newPassword, confirmPassword });
    return res.data;
  },

  /* ── LOGOUT ── */
  logout() {
    localStorage.removeItem('sp_token');
    localStorage.removeItem('sp_user');
    // Compat: xóa key cũ
    localStorage.removeItem(APP_CONFIG.SESSION_KEY);
    const inPages = window.location.pathname.includes('/pages/');
    window.location.href = inPages ? 'login.html' : 'pages/login.html';
  },

  /* ── GUARD ── */
  redirectByRole(user) {
    const u = user || this.getUser();
    if (!u) return;
    const inPages = window.location.pathname.includes('/pages/');
    const prefix = inPages ? '' : 'pages/';
    if (u.role === 'ADMIN') {
      window.location.href = prefix + 'admin-dashboard.html';
    } else {
      window.location.href = prefix + 'dashboard.html';
    }
  },

  requireAuth() {
    if (!this.isLoggedIn()) {
      const inPages = window.location.pathname.includes('/pages/');
      window.location.href = inPages ? 'login.html' : 'pages/login.html';
      return false;
    }
    const user = this.getUser();
    if (!user) {
      const inPages = window.location.pathname.includes('/pages/');
      window.location.href = inPages ? 'login.html' : 'pages/login.html';
      return false;
    }
    const pathname = window.location.pathname;
    const inPages = pathname.includes('/pages/');
    const prefix = inPages ? '' : 'pages/';

    if (user.role === 'ADMIN') {
      // Admin cố vào các trang học tập sinh viên -> chuyển qua admin-dashboard.html
      if (!pathname.includes('admin-dashboard.html')) {
        const studentPages = ['dashboard.html', 'tasks.html', 'subjects.html', 'schedule.html', 'exams.html', 'notifications.html'];
        if (studentPages.some(page => pathname.includes(page))) {
          window.location.href = prefix + 'admin-dashboard.html';
          return false;
        }
      }
    } else if (user.role === 'STUDENT') {
      // Sinh viên cố vào trang admin -> chuyển qua dashboard.html
      if (pathname.includes('admin-dashboard.html')) {
        window.location.href = prefix + 'dashboard.html';
        return false;
      }
    }
    return true;
  },
};

window.addEventListener('error', (event) => {
  if (event.message === 'PAGE_ACCESS_BLOCKED' || event.message === 'AUTH_REQUIRED') {
    event.preventDefault();
  }
});
