'use strict';

const fs = require('fs/promises');
const path = require('path');
const nodemailer = require('nodemailer');
const {
  FRONTEND_PUBLIC_URL,
  MAIL_DELIVERY_MODE,
  SMTP_FROM,
  SMTP_HOST,
  SMTP_PASS,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
} = require('../config/env');

const outboxDir = path.join(__dirname, '..', '..', 'dev-mail-outbox');
const SMTP_TIMEOUT_MS = 15000;

function serviceUnavailable(message, code = 'MAIL_SERVICE_UNAVAILABLE') {
  const err = new Error(message);
  err.status = 503;
  err.code = code;
  throw err;
}

function buildPublicUrl(relativePath) {
  if (/^https?:\/\//i.test(relativePath)) return relativePath;
  return `${FRONTEND_PUBLIC_URL.replace(/\/$/, '')}/${relativePath.replace(/^\//, '')}`;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPasswordResetCodeMail({ fullName, code, expiresAt }) {
  const safeName = escapeHtml(fullName || 'ban');
  const safeCode = escapeHtml(code);
  const expiryText = new Date(expiresAt).toLocaleString('vi-VN');
  const subject = 'Ma lay lai mat khau Study Planner';
  const text = [
    `Xin chao ${fullName || 'ban'},`,
    '',
    'Ban vua yeu cau lay lai mat khau Study Planner.',
    `Ma xac minh cua ban la: ${code}`,
    `Ma co hieu luc den: ${expiryText}.`,
    '',
    'Neu ban khong yeu cau thao tac nay, hay bo qua email nay.',
    'Study Planner',
  ].join('\n');
  const html = `<!doctype html>
<html lang="vi">
<body style="margin:0;background:#f1f5f9;font-family:Arial,sans-serif;color:#0f172a">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
          <tr>
            <td style="padding:28px 28px 10px">
              <div style="font-size:18px;font-weight:700;color:#2563eb">StudyPlanner</div>
              <h1 style="font-size:24px;line-height:1.25;margin:24px 0 8px;color:#0f172a">Ma lay lai mat khau</h1>
              <p style="font-size:15px;line-height:1.7;margin:0;color:#475569">Xin chao ${safeName}, chung toi da nhan yeu cau lay lai mat khau cho tai khoan cua ban.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px">
              <div style="display:inline-block;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;font-size:32px;letter-spacing:8px;font-weight:800;padding:16px 22px;border-radius:12px">${safeCode}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 28px">
              <p style="font-size:13px;line-height:1.7;color:#64748b;margin:0">Ma co hieu luc den ${escapeHtml(expiryText)}. Hay nhap ma nay tren trang lay lai mat khau de tao mat khau moi.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;background:#f8fafc;border-top:1px solid #e2e8f0">
              <p style="font-size:12px;line-height:1.6;color:#64748b;margin:0">Neu ban khong yeu cau dat lai mat khau, hay bo qua email nay.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return { subject, text, html };
}

async function writeDevMail({ to, subject, text, html, resetUrl }) {
  await fs.mkdir(outboxDir, { recursive: true });
  const safeTo = String(to || 'unknown').replace(/[^a-z0-9._-]/gi, '_');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const base = `${stamp}_${safeTo}_password-reset`;
  const htmlPath = path.join(outboxDir, `${base}.html`);
  const txtPath = path.join(outboxDir, `${base}.txt`);
  await fs.writeFile(htmlPath, html, 'utf8');
  await fs.writeFile(txtPath, text, 'utf8');
  return { delivery: 'dev-outbox', htmlPath, txtPath, resetUrl };
}

async function sendWithSmtp({ to, subject, text, html }) {
  if (!SMTP_HOST) {
    serviceUnavailable(
      'Máy chủ email chưa được cấu hình. Vui lòng cấu hình SMTP_HOST, SMTP_USER và SMTP_PASS trong backend/.env.',
      'MAIL_NOT_CONFIGURED',
    );
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_SECURE,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 15000,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('Kết nối SMTP quá thời gian chờ. Vui lòng kiểm tra mạng hoặc cấu hình Gmail SMTP.');
      err.code = 'SMTP_TIMEOUT';
      reject(err);
    }, SMTP_TIMEOUT_MS);
  });
  const info = await Promise.race([
    transporter.sendMail({ from: SMTP_FROM, to, subject, text, html }),
    timeout,
  ]).finally(() => clearTimeout(timer));
  return { delivery: 'smtp', messageId: info.messageId };
}

async function sendPasswordResetCodeEmail({ to, fullName, code, expiresAt }) {
  const mail = buildPasswordResetCodeMail({ fullName, code, expiresAt });

  if (MAIL_DELIVERY_MODE === 'outbox') {
    return writeDevMail({ to, ...mail });
  }

  try {
    return await sendWithSmtp({ to, ...mail });
  } catch (err) {
    if (err.status) throw err;
    serviceUnavailable(`Không thể gửi email đặt lại mật khẩu: ${err.message}`, 'MAIL_SEND_FAILED');
  }
}

module.exports = { sendPasswordResetCodeEmail };
