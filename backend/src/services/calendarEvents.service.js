'use strict';
const { ObjectId } = require('mongodb');
const prisma = require('../config/prisma');
const { getNative } = require('../config/mongo');

const EVENT_TYPE_VALUES = ['CLASS', 'EXAM', 'DEADLINE', 'PERSONAL', 'OTHER'];
const EVENT_TYPES = new Set(EVENT_TYPE_VALUES);
const EVENT_TYPE_ALIASES = new Map(EVENT_TYPE_VALUES.map(value => [value.toLowerCase(), value]));
const EVENT_SOURCE_VALUES = ['GOOGLE_ICS', 'MANUAL'];
const EVENT_SOURCES = new Set(EVENT_SOURCE_VALUES);
const EVENT_SOURCE_ALIASES = new Map([
  ['google_ics', 'GOOGLE_ICS'],
  ['googleics', 'GOOGLE_ICS'],
  ['google', 'GOOGLE_ICS'],
  ['ics', 'GOOGLE_ICS'],
  ['manual', 'MANUAL'],
]);

function badRequest(msg) {
  const e = new Error(msg);
  e.status = 400;
  e.code = 'BAD_REQUEST';
  throw e;
}

function notFound(msg) {
  const e = new Error(msg);
  e.status = 404;
  e.code = 'NOT_FOUND';
  throw e;
}

function normalizeEventType(value, fallback = 'OTHER') {
  if (value === undefined || value === null || value === '') return fallback;
  const raw = String(value).trim();
  if (EVENT_TYPES.has(raw)) return raw;
  const normalized = EVENT_TYPE_ALIASES.get(raw.toLowerCase());
  if (!normalized) badRequest('Loại sự kiện không hợp lệ.');
  return normalized;
}

function coerceStoredEventType(value) {
  if (EVENT_TYPES.has(value)) return value;
  const raw = value === undefined || value === null ? '' : String(value).trim().toLowerCase();
  return EVENT_TYPE_ALIASES.get(raw) || 'OTHER';
}

function coerceStoredEventSource(value) {
  if (EVENT_SOURCES.has(value)) return value;
  const raw = value === undefined || value === null ? '' : String(value).trim().toLowerCase();
  return EVENT_SOURCE_ALIASES.get(raw) || 'MANUAL';
}

function buildFallbackIcsUid(doc, source) {
  const prefix = source === 'GOOGLE_ICS' ? 'imported' : 'manual';
  return `${prefix}-${doc._id.toString()}`;
}

function parseRequiredDate(value, field) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) badRequest(`${field} không hợp lệ.`);
  return date;
}

function parseOptionalRequiredDate(value, field) {
  if (value === undefined) return undefined;
  return parseRequiredDate(value, field);
}

function assertDateOrder(startAt, endAt) {
  if (startAt && endAt && endAt < startAt) {
    badRequest('Thời gian kết thúc phải sau thời gian bắt đầu.');
  }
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

/* ── Phân loại sự kiện dựa trên tiêu đề ── */
function guessEventType(title) {
  const t = (title || '').toLowerCase();

  // Ưu tiên kiểm tra LỊCH THI trước, vì đôi khi tiêu đề thi chứa cả tên lớp/môn học
  const examKW = ['lịch thi', 'thi cuối kỳ', 'thi giữa kỳ', 'thi:', ' thi ', 'exam', 'kiểm tra', 'midterm', 'final', 'thực hành - thi'];
  if (examKW.some(k => t.includes(k))) return 'EXAM';

  // LỚP HỌC: Các từ khóa phổ biến của các trường ĐH
  const classKW = ['học phần', 'lớp học phần', 'buổi học', 'tiết học', 'lớp:', 'class', 'lecture', 'lab', 'thực hành', 'giảng viên', 'gv:', 'cô ', 'thầy '];
  if (classKW.some(k => t.includes(k))) return 'CLASS';

  const deadlineKW = ['deadline', 'nộp', 'submit', 'due', 'hạn nộp', 'hạn:'];
  if (deadlineKW.some(k => t.includes(k))) return 'DEADLINE';

  const personalKW = ['sinh nhật', 'birthday', 'cuộc hẹn', 'appointment', 'họp', 'meeting'];
  if (personalKW.some(k => t.includes(k))) return 'PERSONAL';

  // Các trường hợp Tên môn - Mã lớp hoặc GV | Tên môn (VD: Ms. Nguyen Thi Dieu Hao | English 2-1)
  if (t.includes(' | ') || t.includes(' / ') || /[a-z0-9]+\s*-\s*[a-z0-9]+/i.test(t)) return 'CLASS';

  return 'OTHER';
}

/* ── ICS Parser (nhẹ, không cần lib ngoài) ── */
function parseICSText(text) {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines    = unfolded.split(/\r?\n/);
  const events   = [];
  let cur        = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (line === 'BEGIN:VEVENT')                { cur = {}; continue; }
    if (line === 'END:VEVENT' && cur)           { events.push(cur); cur = null; continue; }
    if (!cur) continue;
    const ci   = line.indexOf(':');
    if (ci < 0) continue;
    const prop = line.slice(0, ci).split(';')[0].toUpperCase();
    cur[prop]  = line.slice(ci + 1);
  }
  return events;
}

function unescape(str) {
  return (str || '').replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\').trim();
}

function parseDate(str) {
  if (!str) return null;
  const val   = str.includes(':') ? str.split(':').pop() : str;
  const isUTC = val.endsWith('Z');
  const clean = val.replace(/Z$/, '').replace(/[-:]/g, '');
  
  const y = parseInt(clean.slice(0,4), 10);
  const m = parseInt(clean.slice(4,6), 10) - 1;
  const d = parseInt(clean.slice(6,8), 10);
  
  if (clean.length <= 8) {
    return new Date(y, m, d);
  }
  
  const hr = parseInt(clean.slice(9,11)||0, 10);
  const min = parseInt(clean.slice(11,13)||0, 10);
  const sec = parseInt(clean.slice(13,15)||0, 10);
  
  if (isUTC) {
    return new Date(Date.UTC(y, m, d, hr, min, sec));
  } else {
    return new Date(y, m, d, hr, min, sec);
  }
}

function expandEventByRrule(ev) {
  if (!ev.recurrenceRule) return [ev];
  
  const rules = {};
  ev.recurrenceRule.split(';').forEach(part => {
    const [k, v] = part.split('=');
    if (k && v) rules[k] = v;
  });

  const freq = rules.FREQ;
  if (!freq || (freq !== 'WEEKLY' && freq !== 'DAILY')) return [ev];

  let until = rules.UNTIL ? parseDate(rules.UNTIL) : null;
  let count = rules.COUNT ? parseInt(rules.COUNT, 10) : null;
  const interval = rules.INTERVAL ? parseInt(rules.INTERVAL, 10) : 1;

  // An toàn: Giới hạn tối đa 52 tuần (1 năm)
  if (!until && !count) count = 52; 
  if (count > 104) count = 104;

  const expanded = [ev];
  
  let currentStart = new Date(ev.startAt);
  let currentEnd = new Date(ev.endAt);
  let iter = 1;

  while (true) {
    if (count && iter >= count) break;
    
    // Tăng ngày
    if (freq === 'WEEKLY') {
      currentStart.setDate(currentStart.getDate() + 7 * interval);
      currentEnd.setDate(currentEnd.getDate() + 7 * interval);
    } else if (freq === 'DAILY') {
      currentStart.setDate(currentStart.getDate() + 1 * interval);
      currentEnd.setDate(currentEnd.getDate() + 1 * interval);
    }
    
    if (until && currentStart > until) break;
    if (iter >= 104) break;

    expanded.push({
      ...ev,
      icsUid: ev.icsUid ? `${ev.icsUid}-R${iter}` : '', // UID rỗng sẽ được sinh khi import
      startAt: currentStart.toISOString(),
      endAt: currentEnd.toISOString()
    });
    
    iter++;
  }
  
  return expanded;
}

async function resolveOwnedSubjectId(userId, subjectId) {
  if (!subjectId) return null;
  if (!ObjectId.isValid(subjectId)) {
    const e = new Error('Không tìm thấy môn học.');
    e.status = 404;
    e.code = 'NOT_FOUND';
    throw e;
  }
  const subject = await prisma.subject.findFirst({
    where: { id: subjectId, userId },
    select: { id: true },
  });
  if (!subject) {
    const e = new Error('Không tìm thấy môn học.');
    e.status = 404;
    e.code = 'NOT_FOUND';
    throw e;
  }
  return new ObjectId(subjectId);
}

async function repairLegacyCalendarEvents(userId) {
  if (!ObjectId.isValid(userId)) return;
  const { col, client } = await getNative('calendar_events');
  try {
    const cursor = col.find(
      {
        userId: new ObjectId(userId),
        $or: [
          { eventType: { $nin: EVENT_TYPE_VALUES } },
          { source: { $nin: EVENT_SOURCE_VALUES } },
          { icsUid: null },
          { icsUid: '' },
        ],
      },
      { projection: { eventType: 1, source: 1, icsUid: 1 } },
    );
    const operations = [];
    for await (const doc of cursor) {
      const set = {};
      const eventType = coerceStoredEventType(doc.eventType);
      const source = coerceStoredEventSource(doc.source);
      if (doc.eventType !== eventType) set.eventType = eventType;
      if (doc.source !== source) set.source = source;
      if (!doc.icsUid) set.icsUid = buildFallbackIcsUid(doc, source);
      if (Object.keys(set).length) {
        operations.push({ updateOne: { filter: { _id: doc._id }, update: { $set: set } } });
      }
    }
    if (operations.length) await col.bulkWrite(operations, { ordered: false });
  } finally {
    await client.close();
  }
}

/* ══════════════════════════════════════
   SERVICE FUNCTIONS
   ══════════════════════════════════════ */

/** Lấy danh sách sự kiện của user */
async function list(userId, { from, to, eventType } = {}) {
  await repairLegacyCalendarEvents(userId);
  const where = { userId };
  if (eventType) where.eventType = normalizeEventType(eventType);
  if (from || to) {
    where.startAt = {};
    if (from) where.startAt.gte = new Date(from);
    if (to)   where.startAt.lte = new Date(to);
  }
  return prisma.calendarEvent.findMany({
    where, orderBy: { startAt: 'asc' },
  });
}

/** Tạo sự kiện thủ công */
async function create(userId, data) {
  const eventType = normalizeEventType(data.eventType);
  const subjectOid = await resolveOwnedSubjectId(userId, data.subjectId);
  const startAt = parseRequiredDate(data.startAt, 'Thời gian bắt đầu');
  const endAt = parseRequiredDate(data.endAt, 'Thời gian kết thúc');
  assertDateOrder(startAt, endAt);
  const { col, client } = await getNative('calendar_events');
  const now = new Date(); const _id = new ObjectId();
  const doc = {
    _id, 
    userId:         new ObjectId(userId),
    subjectId:      subjectOid,
    icsUid:         'manual-' + _id.toString(),
    title:          normalizeRequiredText(data.title, 'Tiêu đề sự kiện'),
    description:    normalizeOptionalText(data.description) ?? null,
    location:       normalizeOptionalText(data.location) ?? null,
    startAt,
    endAt,
    isAllDay:       Boolean(data.isAllDay),
    eventType,
    source:         'MANUAL',
    recurrenceRule: null,
    createdAt: now, updatedAt: now,
  };
  try {
    await col.insertOne(doc);
  } finally {
    await client.close();
  }
  return prisma.calendarEvent.findFirst({ where: { id: _id.toString(), userId } });
}

/** Cập nhật sự kiện */
async function update(userId, id, data) {
  if (!ObjectId.isValid(id)) notFound('Không tìm thấy sự kiện.');
  await repairLegacyCalendarEvents(userId);
  const ev = await prisma.calendarEvent.findFirst({ where: { id, userId } });
  if (!ev) notFound('Không tìm thấy sự kiện.');
  const eventType = data.eventType !== undefined ? normalizeEventType(data.eventType) : undefined;
  const startAt = parseOptionalRequiredDate(data.startAt, 'Thời gian bắt đầu');
  const endAt = parseOptionalRequiredDate(data.endAt, 'Thời gian kết thúc');
  assertDateOrder(startAt !== undefined ? startAt : ev.startAt, endAt !== undefined ? endAt : ev.endAt);
  const subjectOid = data.subjectId !== undefined
    ? await resolveOwnedSubjectId(userId, data.subjectId)
    : undefined;

  const { col, client } = await getNative('calendar_events');
  try {
    const userOid = new ObjectId(userId);
    const set = { updatedAt: new Date() };
    if (data.title       !== undefined) set.title       = normalizeRequiredText(data.title, 'Tiêu đề sự kiện');
    if (data.description !== undefined) set.description = normalizeOptionalText(data.description);
    if (data.location    !== undefined) set.location    = normalizeOptionalText(data.location);
    if (data.startAt     !== undefined) set.startAt     = startAt;
    if (data.endAt       !== undefined) set.endAt       = endAt;
    if (data.eventType   !== undefined) set.eventType   = eventType;
    if (data.isAllDay    !== undefined) set.isAllDay    = Boolean(data.isAllDay);
    if (data.subjectId   !== undefined) set.subjectId   = subjectOid;
    await col.updateOne({ _id: new ObjectId(id), userId: userOid }, { $set: set });
  } finally {
    await client.close();
  }
  return prisma.calendarEvent.findFirst({ where: { id, userId } });
}

/** Xóa sự kiện */
async function remove(userId, id) {
  if (!ObjectId.isValid(id)) notFound('Không tìm thấy sự kiện.');
  await repairLegacyCalendarEvents(userId);
  const ev = await prisma.calendarEvent.findFirst({ where: { id, userId } });
  if (!ev) notFound('Không tìm thấy sự kiện.');
  const { col, client } = await getNative('calendar_events');
  try {
    await col.deleteOne({ _id: new ObjectId(id), userId: new ObjectId(userId) });
  } finally {
    await client.close();
  }
  return { message: 'Đã xóa sự kiện.' };
}

/**
 * Parse file .ics text → trả về mảng preview (chưa lưu vào DB)
 * Dùng cho bước preview ở frontend trước khi xác nhận import
 */
function previewICS(icsText) {
  const rawEvents = parseICSText(icsText);
  return rawEvents
    .filter(r => r.DTSTART)
    .map(r => {
      const title   = unescape(r.SUMMARY || '');
      const startAt = parseDate(r.DTSTART);
      const endAt   = r.DTEND ? parseDate(r.DTEND) : new Date(startAt.getTime() + 3600000);
      const isAllDay = !r.DTSTART.includes('T');
      return {
        icsUid:         unescape(r.UID || ''),
        title,
        description:    unescape(r.DESCRIPTION || ''),
        location:       unescape(r.LOCATION || ''),
        startAt:        startAt?.toISOString(),
        endAt:          endAt?.toISOString(),
        isAllDay,
        eventType:      guessEventType(title),   // gợi ý tự động
        recurrenceRule: r.RRULE || null,
        source:         'GOOGLE_ICS',
      };
    })
    .filter(ev => ev.startAt)
    .flatMap(ev => expandEventByRrule(ev));
}

/**
 * Lưu danh sách sự kiện đã được người dùng xác nhận từ preview
 * items: [{ icsUid, title, description, location, startAt, endAt, isAllDay, eventType, recurrenceRule, subjectId? }]
 * Chống trùng: nếu (userId + icsUid) đã tồn tại → UPDATE, chưa có → INSERT
 */
async function importConfirmed(userId, items) {
  const { col, client } = await getNative('calendar_events');
  const now = new Date();
  let created = 0; let updated = 0;
  const userOid = new ObjectId(userId);
  const subjectCache = new Map();

  async function resolveImportSubject(subjectId) {
    if (!subjectId) return null;
    if (subjectCache.has(subjectId)) return subjectCache.get(subjectId);
    const subjectOid = await resolveOwnedSubjectId(userId, subjectId);
    subjectCache.set(subjectId, subjectOid);
    return subjectOid;
  }

  try {
    for (const item of items) {
      const icsUid = (!item.icsUid || /^-R\d+$/.test(item.icsUid))
        ? 'imported-' + new ObjectId().toString()
        : item.icsUid;
      const eventType = normalizeEventType(item.eventType);
      const startAt = parseRequiredDate(item.startAt, 'Thời gian bắt đầu');
      const endAt = parseRequiredDate(item.endAt, 'Thời gian kết thúc');
      assertDateOrder(startAt, endAt);

      // Chống trùng bằng (userId, icsUid)
      const existing = icsUid
        ? await col.findOne({ userId: userOid, icsUid })
        : null;

      const subjectOid = await resolveImportSubject(item.subjectId);

      const doc = {
        userId:         userOid,
        subjectId:      subjectOid,
        icsUid,
        title:          normalizeRequiredText(item.title, 'Tiêu đề sự kiện'),
        description:    normalizeOptionalText(item.description) ?? null,
        location:       normalizeOptionalText(item.location) ?? null,
        startAt,
        endAt,
        isAllDay:       Boolean(item.isAllDay),
        eventType,
        source:         'GOOGLE_ICS',
        recurrenceRule: item.recurrenceRule || null,
        updatedAt:      now,
      };

      if (existing) {
        await col.updateOne({ _id: existing._id }, { $set: doc });
        updated++;
      } else {
        await col.insertOne({ _id: new ObjectId(), ...doc, createdAt: now });
        created++;
      }
    }
  } finally {
    await client.close();
  }
  return { created, updated, total: created + updated };
}

/** Sự kiện trong khoảng thời gian (cho dashboard) */
async function getUpcoming(userId, eventType, days = 7) {
  await repairLegacyCalendarEvents(userId);
  const now  = new Date();
  const end  = new Date(now.getTime() + days * 86400000);
  return prisma.calendarEvent.findMany({
    where: { userId, eventType: normalizeEventType(eventType), startAt: { gte: now, lte: end } },
    orderBy: { startAt: 'asc' },
    take: 10,
  });
}

/** Buổi học tiếp theo gần nhất */
async function getNextClass(userId) {
  await repairLegacyCalendarEvents(userId);
  const now = new Date();
  return prisma.calendarEvent.findFirst({
    where: { userId, eventType: 'CLASS', startAt: { gte: now } },
    orderBy: { startAt: 'asc' },
  });
}

module.exports = {
  list, create, update, remove,
  previewICS, importConfirmed,
  getUpcoming, getNextClass,
  guessEventType,
};
