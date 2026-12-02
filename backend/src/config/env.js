'use strict';
require('dotenv').config();

const required = ['DATABASE_URL', 'JWT_SECRET'];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`[env] Thiếu biến môi trường: ${key}`);
    process.exit(1);
  }
}

module.exports = {
  DATABASE_URL:     process.env.DATABASE_URL,
  JWT_SECRET:       process.env.JWT_SECRET,
  JWT_EXPIRES_IN:   process.env.JWT_EXPIRES_IN   || '7d',
  PORT:             parseInt(process.env.PORT)    || 3000,
  NODE_ENV:         process.env.NODE_ENV          || 'development',
  FRONTEND_ORIGIN:  process.env.FRONTEND_ORIGIN   || 'http://127.0.0.1:5500',
  FRONTEND_PUBLIC_URL: process.env.FRONTEND_PUBLIC_URL || `${(process.env.FRONTEND_ORIGIN || 'http://127.0.0.1:5500').replace(/\/$/, '')}/frontend/pages`,
  MAIL_DELIVERY_MODE: process.env.MAIL_DELIVERY_MODE || 'smtp',
  SMTP_HOST:        process.env.SMTP_HOST          || '',
  SMTP_PORT:        parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE:      process.env.SMTP_SECURE === 'true',
  SMTP_USER:        process.env.SMTP_USER          || '',
  SMTP_PASS:        process.env.SMTP_PASS          || '',
  SMTP_FROM:        process.env.SMTP_FROM          || 'Study Planner <no-reply@studyplanner.local>',
};
