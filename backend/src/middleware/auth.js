'use strict';
const jwt    = require('jsonwebtoken');
const prisma = require('../config/prisma');
const { JWT_SECRET } = require('../config/env');

/**
 * requireAuth — Xác thực JWT + kiểm tra user trong DB
 * - Giải mã JWT
 * - Tra DB: user phải tồn tại và isActive = true
 * - Gán req.user = { id, email, role, fullName }
 */
async function requireAuth(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      error: { code: 'NO_TOKEN', message: 'Yêu cầu xác thực. Vui lòng đăng nhập.' },
    });
  }

  const token = authHeader.slice(7);
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    const isExpired = err.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      error: {
        code:    isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
        message: isExpired
          ? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'
          : 'Token không hợp lệ.',
      },
    });
  }

  // Tra DB để đảm bảo user vẫn tồn tại và không bị khóa
  try {
    const user = await prisma.user.findUnique({ where: { id: payload.userId } });
    if (!user) {
      return res.status(401).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'Tài khoản không tồn tại.' },
      });
    }
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        error: { code: 'ACCOUNT_LOCKED', message: 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.' },
      });
    }
    // Gán toàn bộ thông tin user vào req.user
    req.user     = { id: user.id, email: user.email, role: user.role, fullName: user.fullName };
    req.userId   = user.id;    // backward compat với các service cũ
    req.userRole = user.role;  // backward compat
    next();
  } catch (dbErr) {
    next(dbErr);
  }
}

/**
 * requireRole(...roles) — Kiểm tra role
 * Phải dùng SAU requireAuth
 * VD: requireRole('ADMIN') hoặc requireRole('ADMIN', 'STUDENT')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này.' },
      });
    }
    next();
  };
}

// Giữ tên cũ để không break các file khác
const authMiddleware  = requireAuth;
const adminMiddleware = requireRole('ADMIN');

module.exports = { requireAuth, requireRole, authMiddleware, adminMiddleware };
