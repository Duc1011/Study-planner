'use strict';
const { MongoClient, ObjectId } = require('mongodb');
const prisma = require('../config/prisma');
const { DATABASE_URL } = require('../config/env');

const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

/** Lấy native MongoDB collection (bypass Prisma transaction requirement) */
async function getNativeCollection(name) {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  return { col: client.db(DB_NAME).collection(name), client };
}

/* ─── READ ops (dùng Prisma — hoạt động bình thường với find) ─── */

async function list(userId) {
  return prisma.notification.findMany({
    where:   { userId },
    orderBy: { scheduledAt: 'desc' },
    include: { task: { select: { id: true, title: true } } },
  });
}

/* ─── WRITE ops (dùng native driver — không cần replica set) ─── */

async function markRead(userId, id) {
  if (!ObjectId.isValid(id)) {
    const e = new Error('Không tìm thấy thông báo.');
    e.status = 404;
    e.code = 'NOT_FOUND';
    throw e;
  }
  const n = await prisma.notification.findFirst({ where: { id, userId } });
  if (!n) { const e = new Error('Không tìm thấy thông báo.'); e.status = 404; throw e; }

  const { col, client } = await getNativeCollection('notifications');
  try {
    await col.updateOne({ _id: new ObjectId(id), userId: new ObjectId(userId) }, { $set: { isRead: true } });
  } finally {
    await client.close();
  }
  return { ...n, isRead: true };
}

async function markAllRead(userId) {
  const { col, client } = await getNativeCollection('notifications');
  try {
    await col.updateMany({ userId: new ObjectId(userId) }, { $set: { isRead: true } });
  } finally {
    await client.close();
  }
  return { message: 'Đã đánh dấu tất cả là đã đọc.' };
}

/**
 * Cron: tạo thông báo nhắc việc cho task sắp đến hạn (24h và 72h).
 * Dùng native MongoDB driver để tránh yêu cầu replica set.
 */
async function generateReminders() {
  const now   = new Date();
  const in72h = new Date(now.getTime() + 72 * 3600000);

  // 1. Đọc tasks sắp đến hạn bằng Prisma
  const tasks = await prisma.task.findMany({
    where: {
      dueDate: { gte: now, lte: in72h },
      status:  { notIn: ['DONE', 'CANCELLED'] },
    },
  });

  const { col, client } = await getNativeCollection('notifications');
  try {
    // Nhắc việc cho Tasks
    if (tasks.length) {
      for (const task of tasks) {
        const due     = new Date(task.dueDate);
        const diffMs  = due - now;
        const minutes = diffMs < 24 * 3600000 ? 1440 : 4320;
        const label   = minutes === 1440 ? '24' : '72';
        const msg     = `Công việc "${task.title}" sắp đến hạn (${label} giờ nữa).`;

        const userOid = new ObjectId(task.userId);
        const taskOid = new ObjectId(task.id);

        // Check trùng theo taskId + remindBeforeMinutes (chính xác hơn message)
        const exists = await col.findOne({ taskId: taskOid, userId: userOid, remindBeforeMinutes: minutes });
        if (!exists) {
          await col.insertOne({
            _id:                new ObjectId(),
            userId:             userOid,
            taskId:             taskOid,
            message:            msg,
            type:               'REMINDER',
            remindBeforeMinutes: minutes,
            isRead:             false,
            scheduledAt:        now,
            createdAt:          now,
          });
        }
      }
    }

    // 2. Đọc calendar events trong vòng 3.5 ngày nữa
    const eventsLimit = new Date(now.getTime() + 3.5 * 24 * 3600000);
    const calendarEvents = await prisma.calendarEvent.findMany({
      where: {
        startAt: { gte: now, lte: eventsLimit }
      }
    });

    for (const ev of calendarEvents) {
      const start = new Date(ev.startAt);
      const diffMs = start - now;
      const diffMin = Math.round(diffMs / 60000);

      let minutes = null;
      let msg = '';

      if (ev.eventType === 'CLASS') {
        // Cửa sổ 15-60 phút để không nhắc quá sớm
        if (diffMin <= 60 && diffMin >= 15) {
          minutes = 30;
          const timeStr = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
          msg = `Lớp học "${ev.title}" sắp bắt đầu (lúc ${timeStr}${ev.location ? ' tại ' + ev.location : ''}).`;
        }
      } else if (ev.eventType === 'EXAM') {
        if (diffMin <= 7 * 24 * 60 && diffMin > 24 * 60) {
          minutes = 10080; // 7 days
          const dateStr = start.toLocaleDateString('vi-VN', { dateStyle: 'short' });
          msg = `Lịch thi "${ev.title}" sẽ diễn ra sau vài ngày nữa (${dateStr}${ev.location ? ' tại ' + ev.location : ''}).`;
        } else if (diffMin <= 24 * 60) {
          minutes = 1440; // 1 day
          const timeStr = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
          msg = `Lịch thi "${ev.title}" sẽ diễn ra vào ngày mai (lúc ${timeStr}${ev.location ? ' tại ' + ev.location : ''}).`;
        }
      } else if (ev.eventType === 'DEADLINE') {
        if (diffMin <= 24 * 60) {
          minutes = 1440;
          msg = `Hạn nộp "${ev.title}" sắp đến hạn (24 giờ nữa).`;
        }
      }

      if (minutes && msg) {
        const userOid = new ObjectId(ev.userId);
        const calEventOid = new ObjectId(ev.id);

        // FIX: Check trùng theo calendarEventId + remindBeforeMinutes thay vì message (ổn định hơn)
        const exists = await col.findOne({
          userId: userOid,
          calendarEventId: calEventOid,
          remindBeforeMinutes: minutes,
        });

        if (!exists) {
          await col.insertOne({
            _id: new ObjectId(),
            userId: userOid,
            taskId: null,
            calendarEventId: calEventOid,   // lưu để check trùng chính xác
            message: msg,
            type: 'REMINDER',
            remindBeforeMinutes: minutes,
            isRead: false,
            scheduledAt: now,
            createdAt: now
          });
        }
      }
    }
  } finally {
    await client.close();
  }
}

module.exports = { list, markRead, markAllRead, generateReminders };
