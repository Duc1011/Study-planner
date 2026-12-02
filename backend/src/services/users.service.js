'use strict';
const { ObjectId } = require('mongodb');
const bcrypt  = require('bcryptjs');
const prisma  = require('../config/prisma');
const { getNative } = require('../config/mongo');
const { sanitizeUser } = require('./auth.service');

function badRequest(msg, code = 'BAD_REQUEST') {
  const e = new Error(msg);
  e.status = 400;
  e.code = code;
  throw e;
}

function normalizeRequiredText(value, field) {
  const text = (value || '').trim();
  if (!text) badRequest(`${field} không được để trống.`);
  return text;
}

async function getProfile(userId) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return sanitizeUser(user);
}

async function updateProfile(userId, { fullName, studentCode }) {
  const { col, client } = await getNative('users');
  try {
    const set = { updatedAt: new Date() };
    if (fullName    !== undefined) set.fullName    = normalizeRequiredText(fullName, 'Họ tên');
    if (studentCode !== undefined) set.studentCode = studentCode?.trim() || null;
    await col.updateOne({ _id: new ObjectId(userId) }, { $set: set });
  } finally {
    await client.close();
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return sanitizeUser(user);
}

async function changePassword(userId, { currentPassword, newPassword, confirmPassword }) {
  if (!currentPassword) badRequest('Vui lòng nhập mật khẩu hiện tại.', 'CURRENT_PASSWORD_REQUIRED');
  if (!newPassword || newPassword.length < 6) badRequest('Mật khẩu mới tối thiểu 6 ký tự.', 'NEW_PASSWORD_INVALID');
  if (confirmPassword === undefined) {
    badRequest('Vui lòng xác nhận mật khẩu mới.', 'CONFIRM_PASSWORD_REQUIRED');
  }
  if (newPassword !== confirmPassword) {
    badRequest('Mật khẩu mới và xác nhận mật khẩu không khớp.', 'PASSWORD_MISMATCH');
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const match = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!match) badRequest('Mật khẩu hiện tại không đúng.', 'WRONG_PASSWORD');
  const { col, client } = await getNative('users');
  try {
    await col.updateOne(
      { _id: new ObjectId(userId) },
      { $set: { passwordHash: await bcrypt.hash(newPassword, 10), updatedAt: new Date() } }
    );
  } finally {
    await client.close();
  }
  return { message: 'Đổi mật khẩu thành công.' };
}

async function uploadAvatar(userId, file) {
  if (!file) {
    const e = new Error('Vui lòng chọn ảnh để upload.');
    e.status = 400;
    throw e;
  }
  const avatarUrl = '/uploads/avatars/' + file.filename;
  const { col, client } = await getNative('users');
  try {
    await col.updateOne({ _id: new ObjectId(userId) }, { $set: { avatar: avatarUrl, updatedAt: new Date() } });
  } finally {
    await client.close();
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return sanitizeUser(user);
}

module.exports = { getProfile, updateProfile, changePassword, uploadAvatar };
