'use strict';
const { ObjectId } = require('mongodb');
const prisma = require('../config/prisma');
const { getNative } = require('../config/mongo');
const { sanitizeUser } = require('./auth.service');

function badRequest(msg, code = 'BAD_REQUEST') {
  const e = new Error(msg);
  e.status = 400;
  e.code = code;
  throw e;
}

function notFound(msg) {
  const e = new Error(msg);
  e.status = 404;
  e.code = 'NOT_FOUND';
  throw e;
}

function sanitizeAuditLog(doc) {
  if (!doc) return null;
  const { _id, actorId, targetUserId, ...rest } = doc;
  return {
    id: _id?.toString() || rest.id,
    actorId: actorId?.toString?.() || actorId || null,
    targetUserId: targetUserId?.toString?.() || targetUserId || null,
    ...rest,
  };
}

async function listUsers({ page = 1, limit = 20 } = {}) {
  const safePage = Math.max(parseInt(page, 10) || 1, 1);
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;
  const [users, total] = await Promise.all([
    prisma.user.findMany({ skip, take: safeLimit, orderBy: { createdAt: 'desc' } }),
    prisma.user.count(),
  ]);
  return { users: users.map(sanitizeUser), total, page: safePage, limit: safeLimit };
}

async function writeAuditLog({ currentAdmin, targetUser, action }) {
  const { col, client } = await getNative('admin_audit_logs');
  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    actorId: new ObjectId(currentAdmin.id),
    actorEmail: currentAdmin.email,
    actorName: currentAdmin.fullName || currentAdmin.email,
    targetUserId: new ObjectId(targetUser.id),
    targetEmail: targetUser.email,
    targetName: targetUser.fullName || targetUser.email,
    targetRole: targetUser.role,
    action,
    createdAt: now,
  };
  try {
    await col.insertOne(doc);
  } finally {
    await client.close();
  }
  return sanitizeAuditLog(doc);
}

async function setUserStatus(id, isActive, currentAdminId) {
  if (typeof isActive !== 'boolean') {
    badRequest('Trang thai tai khoan khong hop le.');
  }
  if (!ObjectId.isValid(id)) {
    notFound('Khong tim thay nguoi dung.');
  }
  if (id === currentAdminId && isActive === false) {
    badRequest('Khong the tu khoa tai khoan quan tri dang dang nhap.', 'CANNOT_DISABLE_SELF');
  }

  const [targetUser, currentAdmin] = await Promise.all([
    prisma.user.findUnique({ where: { id } }),
    prisma.user.findUnique({ where: { id: currentAdminId } }),
  ]);
  if (!targetUser) notFound('Khong tim thay nguoi dung.');
  if (!currentAdmin) notFound('Khong tim thay quan tri vien.');

  if (targetUser.role === 'ADMIN' && isActive === false) {
    const activeAdmins = await prisma.user.count({
      where: { role: 'ADMIN', isActive: true },
    });
    if (activeAdmins <= 1) {
      badRequest('Khong the khoa admin cuoi cung dang hoat dong.', 'LAST_ADMIN_REQUIRED');
    }
  }

  const { col, client } = await getNative('users');
  try {
    await col.updateOne(
      { _id: new ObjectId(id) },
      { $set: { isActive: Boolean(isActive), updatedAt: new Date() } },
    );
  } finally {
    await client.close();
  }

  const user = await prisma.user.findUniqueOrThrow({ where: { id } });
  const action = isActive ? 'UNLOCK_USER' : 'LOCK_USER';
  const auditLog = targetUser.isActive === isActive
    ? null
    : await writeAuditLog({ currentAdmin, targetUser: user, action });

  return { user: sanitizeUser(user), auditLog };
}

async function listAuditLogs({ limit = 30 } = {}) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 30, 1), 100);
  const { col, client } = await getNative('admin_audit_logs');
  try {
    const logs = await col.find({})
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .toArray();
    return { logs: logs.map(sanitizeAuditLog) };
  } finally {
    await client.close();
  }
}

async function systemStats() {
  const [userCount, taskCount, subjectCount, doneTasks] = await Promise.all([
    prisma.user.count(),
    prisma.task.count(),
    prisma.subject.count(),
    prisma.task.count({ where: { status: 'DONE' } }),
  ]);
  return {
    userCount,
    taskCount,
    subjectCount,
    completionRate: taskCount ? Math.round((doneTasks / taskCount) * 100) : 0,
  };
}

module.exports = { listUsers, setUserStatus, listAuditLogs, systemStats };
