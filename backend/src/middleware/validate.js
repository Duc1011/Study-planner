'use strict';
const { validationResult } = require('express-validator');

/**
 * Middleware kiểm tra kết quả validation từ express-validator.
 * Dùng sau các mảng rule validator trong route.
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        code:    'VALIDATION_ERROR',
        message: 'Dữ liệu không hợp lệ.',
        details: errors.array().map((e) => ({ field: e.path, message: e.msg })),
      },
    });
  }
  next();
}

module.exports = validate;
