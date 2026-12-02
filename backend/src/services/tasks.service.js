'use strict';
const { ObjectId } = require('mongodb');
const prisma = require('../config/prisma');
const { getNative } = require('../config/mongo');

function notFound(msg) { const e = new Error(msg); e.status = 404; e.code = 'NOT_FOUND'; throw e; }
function badRequest(msg) { const e = new Error(msg); e.status = 400; e.code = 'BAD_REQUEST'; throw e; }

const TASK_TYPES = new Set(['ASSIGNMENT', 'EXAM', 'PROJECT', 'PERSONAL']);
const TASK_PRIORITIES = new Set(['LOW', 'MEDIUM', 'HIGH', 'URGENT']);
const TASK_STATUSES = new Set(['TODO', 'IN_PROGRESS', 'DONE', 'CANCELLED']);

function assertEnum(value, allowed, field) {
  if (value !== undefined && !allowed.has(value)) badRequest(`${field} không hợp lệ.`);
}

function parseOptionalDate(value, field) {
  if (value === undefined) return undefined;
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) badRequest(`${field} không hợp lệ.`);
  return date;
}

function normalizeRequiredText(value, field) {
  const text = (value || '').trim();
  if (!text) badRequest(`${field} không được để trống.`);
  return text;
}

function normalizeOptionalText(value) {
  if (value === undefined) return undefined;
  return value?.trim() || null;
}

function buildWhere(userId, query) {
  const where = { userId };
  if (query.status)    where.status    = query.status;
  if (query.priority)  where.priority  = query.priority;
  if (query.subjectId) where.subjectId = query.subjectId;
  if (query.q)         where.title     = { contains: query.q, mode: 'insensitive' };
  if (query.from || query.to) {
    where.dueDate = {};
    if (query.from) where.dueDate.gte = new Date(query.from);
    if (query.to)   where.dueDate.lte = new Date(query.to);
  }
  return where;
}

const INCLUDE_SUBJECT = { subject: { select: { id: true, name: true, color: true } } };

async function resolveOwnedSubjectId(userId, subjectId) {
  if (!subjectId) return null;
  if (!ObjectId.isValid(subjectId)) notFound('Không tìm thấy môn học.');
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, userId },
    select: { id: true },
  });
  if (!subject) notFound('Không tìm thấy môn học.');
  return new ObjectId(subjectId);
}

async function list(userId, query) {
  return prisma.task.findMany({
    where:   buildWhere(userId, query),
    include: INCLUDE_SUBJECT,
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
  });
}

async function create(userId, data) {
  assertEnum(data.type, TASK_TYPES, 'Loại công việc');
  assertEnum(data.priority, TASK_PRIORITIES, 'Độ ưu tiên');
  assertEnum(data.status, TASK_STATUSES, 'Trạng thái');
  const dueDate = parseOptionalDate(data.dueDate, 'Deadline');
  const subjectOid = await resolveOwnedSubjectId(userId, data.subjectId);
  const { col, client } = await getNative('tasks');
  try {
    const now = new Date();
    const _id = new ObjectId();
  const doc = {
      _id,
      userId:      new ObjectId(userId),
      title:       normalizeRequiredText(data.title, 'Tiêu đề công việc'),
      description: normalizeOptionalText(data.description) ?? null,
      subjectId:   subjectOid,
      type:        data.type     || 'ASSIGNMENT',
      priority:    data.priority || 'MEDIUM',
      status:      data.status   || 'TODO',
      dueDate:     dueDate ?? null,
      completedAt: null,
      createdAt:   now,
      updatedAt:   now,
    };
    await col.insertOne(doc);
    // Đọc lại qua Prisma để có include subject
    return prisma.task.findFirst({ where: { id: _id.toString(), userId }, include: INCLUDE_SUBJECT });
  } finally {
    await client.close();
  }
}

async function getOne(userId, id) {
  if (!ObjectId.isValid(id)) notFound('Không tìm thấy công việc.');
  const t = await prisma.task.findFirst({ where: { id, userId }, include: INCLUDE_SUBJECT });
  if (!t) notFound('Không tìm thấy công việc.');
  return t;
}

async function update(userId, id, data) {
  await getOne(userId, id);
  assertEnum(data.type, TASK_TYPES, 'Loại công việc');
  assertEnum(data.priority, TASK_PRIORITIES, 'Độ ưu tiên');
  assertEnum(data.status, TASK_STATUSES, 'Trạng thái');
  const dueDate = parseOptionalDate(data.dueDate, 'Deadline');
  const subjectOid = data.subjectId !== undefined
    ? await resolveOwnedSubjectId(userId, data.subjectId)
    : undefined;
  const { col, client } = await getNative('tasks');
  try {
    const userOid = new ObjectId(userId);
    const isDone = data.status === 'DONE';
    const set = { updatedAt: new Date() };
    if (data.title       !== undefined) set.title       = normalizeRequiredText(data.title, 'Tiêu đề công việc');
    if (data.description !== undefined) set.description = normalizeOptionalText(data.description);
    if (data.subjectId   !== undefined) set.subjectId   = subjectOid;
    if (data.type        !== undefined) set.type        = data.type;
    if (data.priority    !== undefined) set.priority    = data.priority;
    if (data.status      !== undefined) { set.status = data.status; set.completedAt = isDone ? new Date() : null; }
    if (data.dueDate     !== undefined) set.dueDate     = dueDate;
    await col.updateOne({ _id: new ObjectId(id), userId: userOid }, { $set: set });
  } finally {
    await client.close();
  }
  return prisma.task.findFirst({ where: { id, userId }, include: INCLUDE_SUBJECT });
}

async function remove(userId, id) {
  await getOne(userId, id);
  const { col, client } = await getNative('tasks');
  try {
    await col.deleteOne({ _id: new ObjectId(id), userId: new ObjectId(userId) });
  } finally {
    await client.close();
  }
  return { message: 'Đã xóa công việc.' };
}

async function upcoming(userId) {
  const now  = new Date();
  const week = new Date(now.getTime() + 7 * 86400000);
  return prisma.task.findMany({
    where: { userId, dueDate: { gte: now, lte: week }, status: { notIn: ['DONE', 'CANCELLED'] } },
    include: INCLUDE_SUBJECT,
    orderBy: { dueDate: 'asc' },
  });
}

async function stats(userId) {
  const tasks = await prisma.task.findMany({ where: { userId } });
  const now   = new Date();
  const total      = tasks.length;
  const done       = tasks.filter((t) => t.status === 'DONE').length;
  const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const overdue    = tasks.filter((t) => t.dueDate && new Date(t.dueDate) < now && !['DONE', 'CANCELLED'].includes(t.status)).length;
  const subjects   = await prisma.subject.findMany({ where: { userId } });
  const bySubject  = subjects.map((s) => {
    const st = tasks.filter((t) => t.subjectId === s.id);
    return { subjectId: s.id, name: s.name, color: s.color, total: st.length, done: st.filter((t) => t.status === 'DONE').length };
  });
  return { total, done, inProgress, overdue, completionRate: total ? Math.round((done / total) * 100) : 0, bySubject };
}

module.exports = { list, create, getOne, update, remove, upcoming, stats };
