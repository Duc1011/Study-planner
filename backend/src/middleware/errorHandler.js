'use strict';
const { NODE_ENV } = require('../config/env');

function errorHandler(err, _req, res, _next) {
  if (NODE_ENV === 'development') {
    console.error('[ERROR]', err);
  } else {
    console.error('[ERROR]', err.message);
  }

  if (err.code === 'P2025') {
    return res.status(404).json({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Khong tim thay du lieu yeu cau.' },
    });
  }

  if (err.code === 'P2002') {
    return res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE', message: 'Du lieu da ton tai.' },
    });
  }

  if (err.name === 'MulterError') {
    const messages = {
      LIMIT_FILE_SIZE: 'File upload toi da 5MB.',
      LIMIT_FILE_COUNT: 'Chi duoc upload 1 file moi lan.',
      LIMIT_UNEXPECTED_FILE: 'Truong upload khong hop le. Vui long chon dung nut upload tren giao dien.',
      LIMIT_PART_COUNT: 'Du lieu upload khong hop le. Vui long chon lai file.',
    };
    return res.status(400).json({
      success: false,
      error: {
        code: err.code || 'UPLOAD_ERROR',
        message: messages[err.code] || 'File upload khong hop le.',
      },
    });
  }

  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Loi he thong. Vui long thu lai sau.';

  return res.status(status).json({ success: false, error: { code, message } });
}

module.exports = errorHandler;
