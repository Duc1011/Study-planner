'use strict';
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const crypto  = require('crypto');
const { MongoClient, ObjectId } = require('mongodb');
const prisma  = require('../config/prisma');
const { JWT_SECRET, JWT_EXPIRES_IN, DATABASE_URL } = require('../config/env');
const { sendPasswordResetCodeEmail } = require('./mail.service');

const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

function badRequest(msg) { const e = new Error(msg); e.status = 400; e.code = 'BAD_REQUEST'; throw e; }

function normalizeEmail(email) {
  const clean = (email || '').toLowerCase().trim();
  if (!clean) badRequest('Email không được để trống.');
  return clean;
}

function normalizeRequiredText(value, field) {
  const text = (value || '').trim();
  if (!text) badRequest(`${field} không được để trống.`);
  return text;
}

async function getNativeUsers() {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  return { col: client.db(DB_NAME).collection('users'), client };
}

function signToken(user) {
  return jwt.sign(
    { userId: user._id?.toString() || user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, _id, ...rest } = user;
  return { id: (_id?.toString() || rest.id), ...rest };
}

async function getNativeCollection(name) {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  return { col: client.db(DB_NAME).collection(name), client };
}

function generateResetToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateResetCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function hashResetCode(email, code) {
  return crypto
    .createHash('sha256')
    .update(`${normalizeEmail(email)}:${String(code).trim()}`)
    .digest('hex');
}

/** Đăng ký tài khoản mới */
async function register({ email, password, fullName, studentCode }) {
  const cleanEmail = normalizeEmail(email);
  const cleanFullName = normalizeRequiredText(fullName, 'Họ tên');
  if (!password || password.length < 6) badRequest('Mật khẩu tối thiểu 6 ký tự.');
  // Kiểm tra email trùng (Prisma findUnique hoạt động với standalone)
  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    const err = new Error('Email đã được sử dụng.');
    err.status = 409; err.code = 'EMAIL_EXISTS'; throw err;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const now = new Date();

  // Dùng native driver để insert
  const { col, client } = await getNativeUsers();
  let _id;
  try {
    _id = new ObjectId();
    await col.insertOne({
      _id,
      email:       cleanEmail,
      passwordHash,
      fullName:    cleanFullName,
      studentCode: studentCode?.trim() || null,
      role:        'STUDENT',
      isActive:    true,
      createdAt:   now,
      updatedAt:   now,
    });
  } finally {
    await client.close();
  }

  const userObj = { _id, email: cleanEmail, fullName: cleanFullName, studentCode: studentCode?.trim() || null, role: 'STUDENT', isActive: true, createdAt: now };
  const accessToken = signToken(userObj);
  return { user: sanitizeUser(userObj), accessToken };
}

/** Đăng nhập */
async function login({ email, password }) {
  if (!password) badRequest('Mật khẩu không được để trống.');
  const user = await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });

  if (!user) {
    const err = new Error('Email hoặc mật khẩu không đúng.');
    err.status = 401; err.code = 'INVALID_CREDENTIALS'; throw err;
  }
  if (!user.isActive) {
    const err = new Error('Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.');
    err.status = 403; err.code = 'ACCOUNT_LOCKED'; throw err;
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    const err = new Error('Email hoặc mật khẩu không đúng.');
    err.status = 401; err.code = 'INVALID_CREDENTIALS'; throw err;
  }

  const accessToken = signToken(user);
  return { user: sanitizeUser(user), accessToken };
}

/** Lấy thông tin user hiện tại */
async function getMe(userId) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return sanitizeUser(user);
}

async function forgotPassword({ email }) {
  const cleanEmail = normalizeEmail(email);
  const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
  const genericMessage = 'Nếu email tồn tại và đang hoạt động, mã xác minh sẽ được gửi đến email của bạn.';

  if (!user || !user.isActive) {
    return {
      message: genericMessage,
    };
  }

  const code = generateResetCode();
  const codeHash = hashResetCode(cleanEmail, code);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 15 * 60 * 1000);
  const { col, client } = await getNativeCollection('password_reset_tokens');
  try {
    await col.updateMany(
      { userId: new ObjectId(user.id), usedAt: null },
      { $set: { usedAt: now, invalidatedAt: now } },
    );
    await col.insertOne({
      _id: new ObjectId(),
      userId: new ObjectId(user.id),
      email: cleanEmail,
      codeHash,
      usedAt: null,
      expiresAt,
      attempts: 0,
      type: 'password_reset_code',
      createdAt: now,
    });
  } finally {
    await client.close();
  }

  try {
    await sendPasswordResetCodeEmail({
      to: cleanEmail,
      fullName: user.fullName,
      code,
      expiresAt,
    });
  } catch (err) {
    const { col: cleanupCol, client: cleanupClient } = await getNativeCollection('password_reset_tokens');
    try {
      await cleanupCol.updateOne(
        { codeHash },
        { $set: { usedAt: new Date(), invalidatedAt: new Date(), mailError: err.message } },
      );
    } finally {
      await cleanupClient.close();
    }
    throw err;
  }

  return {
    message: genericMessage,
  };
}

async function resetPassword({ token, email, code, newPassword, confirmPassword }) {
  if (!newPassword || newPassword.length < 6) badRequest('Mật khẩu mới tối thiểu 6 ký tự.');
  if (newPassword !== confirmPassword) badRequest('Mật khẩu mới và xác nhận mật khẩu không khớp.');

  const now = new Date();
  const { col: tokenCol, client: tokenClient } = await getNativeCollection('password_reset_tokens');
  let resetDoc;
  try {
    if (token) {
      const tokenHash = hashResetToken(token);
      resetDoc = await tokenCol.findOne({ tokenHash, usedAt: null, expiresAt: { $gt: now } });
      if (!resetDoc) badRequest('Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.');
    } else {
      const cleanEmail = normalizeEmail(email);
      const cleanCode = String(code || '').trim();
      if (!/^\d{6}$/.test(cleanCode)) badRequest('Mã xác minh phải gồm 6 chữ số.');

      resetDoc = await tokenCol.findOne(
        { email: cleanEmail, type: 'password_reset_code', usedAt: null, expiresAt: { $gt: now } },
        { sort: { createdAt: -1 } },
      );
      if (!resetDoc) badRequest('Mã xác minh không hợp lệ hoặc đã hết hạn.');

      if ((resetDoc.attempts || 0) >= 5) {
        await tokenCol.updateOne({ _id: resetDoc._id }, { $set: { usedAt: now, invalidatedAt: now } });
        badRequest('Mã xác minh đã bị khóa do nhập sai quá nhiều lần. Vui lòng yêu cầu mã mới.');
      }

      if (resetDoc.codeHash !== hashResetCode(cleanEmail, cleanCode)) {
        await tokenCol.updateOne({ _id: resetDoc._id }, { $inc: { attempts: 1 }, $set: { lastAttemptAt: now } });
        badRequest('Mã xác minh không đúng.');
      }
    }

    const { col: userCol, client: userClient } = await getNativeUsers();
    try {
      await userCol.updateOne(
        { _id: resetDoc.userId },
        { $set: { passwordHash: await bcrypt.hash(newPassword, 10), updatedAt: now } },
      );
    } finally {
      await userClient.close();
    }

    await tokenCol.updateOne({ _id: resetDoc._id }, { $set: { usedAt: now } });
  } finally {
    await tokenClient.close();
  }

  return { message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.' };
}

module.exports = { register, login, getMe, forgotPassword, resetPassword, sanitizeUser };
