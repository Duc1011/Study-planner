'use strict';
const { ObjectId } = require('mongodb');
const prisma = require('../config/prisma');
const { getNative } = require('../config/mongo');

function notFound(msg) { const e = new Error(msg); e.status = 404; e.code = 'NOT_FOUND'; throw e; }
function badRequest(msg) { const e = new Error(msg); e.status = 400; e.code = 'BAD_REQUEST'; throw e; }

function normalizeColor(color) {
  if (!color) return '#3B82F6';
  if (!/^#[0-9a-f]{6}$/i.test(color)) badRequest('Màu môn học không hợp lệ.');
  return color;
}

function normalizeRequiredText(value, field) {
  const text = (value || '').trim();
  if (!text) badRequest(`${field} không được để trống.`);
  return text;
}

async function list(userId) {
  return prisma.subject.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } });
}

async function create(userId, { name, code, color, semester }) {
  const { col, client, ObjectId } = await getNative('subjects');
  try {
    const now = new Date();
    const _id = new ObjectId();
    const doc = { _id, userId: new ObjectId(userId), name: normalizeRequiredText(name, 'Tên môn học'), code: code?.trim() || null, color: normalizeColor(color), semester: semester?.trim() || null, createdAt: now, updatedAt: now };
    await col.insertOne(doc);
    return { id: _id.toString(), ...doc };
  } finally {
    await client.close();
  }
}

async function getOne(userId, id) {
  if (!ObjectId.isValid(id)) notFound('Không tìm thấy môn học.');
  const s = await prisma.subject.findFirst({ where: { id, userId } });
  if (!s) notFound('Không tìm thấy môn học.');
  return s;
}

async function update(userId, id, data) {
  await getOne(userId, id);
  const { col, client, ObjectId } = await getNative('subjects');
  try {
    const userOid = new ObjectId(userId);
    const set = {};
    if (data.name     !== undefined) set.name     = normalizeRequiredText(data.name, 'Tên môn học');
    if (data.code     !== undefined) set.code     = data.code?.trim() || null;
    if (data.color    !== undefined) set.color    = normalizeColor(data.color);
    if (data.semester !== undefined) set.semester = data.semester?.trim() || null;
    set.updatedAt = new Date();
    await col.updateOne({ _id: new ObjectId(id), userId: userOid }, { $set: set });
  } finally {
    await client.close();
  }
  return prisma.subject.findFirst({ where: { id, userId } });
}

async function remove(userId, id) {
  await getOne(userId, id);
  const { col, client, ObjectId } = await getNative('subjects');
  try {
    const userOid = new ObjectId(userId);
    const subjectOid = new ObjectId(id);
    // Xóa môn học
    await col.deleteOne({ _id: subjectOid, userId: userOid });
    // Update calendar_events mồ côi
    await client.db().collection('calendar_events').updateMany(
      { userId: userOid, subjectId: subjectOid },
      { $set: { subjectId: null } }
    );
    // Update tasks mồ côi
    await client.db().collection('tasks').updateMany(
      { userId: userOid, subjectId: subjectOid },
      { $set: { subjectId: null } }
    );
  } finally {
    await client.close();
  }
  return { message: 'Đã xóa môn học.' };
}

module.exports = { list, create, getOne, update, remove };
