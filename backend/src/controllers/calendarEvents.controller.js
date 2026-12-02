'use strict';
const svc = require('../services/calendarEvents.service');

/* GET /api/v1/calendar-events */
async function listEvents(req, res, next) {
  try {
    const { from, to, eventType } = req.query;
    const data = await svc.list(req.user.id, { from, to, eventType });
    res.json({ success: true, data });
  } catch (e) { next(e); }
}

/* POST /api/v1/calendar-events */
async function createEvent(req, res, next) {
  try {
    const data = await svc.create(req.user.id, req.body);
    res.status(201).json({ success: true, data });
  } catch (e) { next(e); }
}

/* PATCH /api/v1/calendar-events/:id */
async function updateEvent(req, res, next) {
  try {
    const data = await svc.update(req.user.id, req.params.id, req.body);
    res.json({ success: true, data });
  } catch (e) { next(e); }
}

/* DELETE /api/v1/calendar-events/:id */
async function deleteEvent(req, res, next) {
  try {
    const data = await svc.remove(req.user.id, req.params.id);
    res.json({ success: true, data });
  } catch (e) { next(e); }
}

/* POST /api/v1/calendar-events/ics/preview
   Body: multipart/form-data { file: .ics }
   Trả về danh sách sự kiện ĐÃ PARSE + GỢI Ý LOẠI (chưa lưu)
*/
async function previewICS(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: { message: 'Cần upload file .ics' } });
    }
    const icsText = req.file.buffer.toString('utf8');
    const events  = svc.previewICS(icsText);
    res.json({ success: true, data: events, count: events.length });
  } catch (e) { next(e); }
}

/* POST /api/v1/calendar-events/ics/import
   Body: { events: [ { icsUid, title, ... , eventType (đã được user chỉnh) } ] }
   Lưu vào DB — chống trùng theo (userId + icsUid)
*/
async function importICS(req, res, next) {
  try {
    const { events } = req.body;
    if (!Array.isArray(events) || !events.length) {
      return res.status(400).json({ success: false, error: { message: 'Danh sách sự kiện trống.' } });
    }
    const result = await svc.importConfirmed(req.user.id, events);
    res.json({ success: true, data: result });
  } catch (e) { next(e); }
}

/* GET /api/v1/calendar-events/dashboard
   Trả về: nextClass, upcomingExams, upcomingDeadlines (7 ngày)
*/
async function getDashboardData(req, res, next) {
  try {
    const userId = req.user.id;
    const [nextClass, exams, deadlines] = await Promise.all([
      svc.getNextClass(userId),
      svc.getUpcoming(userId, 'EXAM', 14),
      svc.getUpcoming(userId, 'DEADLINE', 7),
    ]);
    res.json({ success: true, data: { nextClass, exams, deadlines } });
  } catch (e) { next(e); }
}

module.exports = { listEvents, createEvent, updateEvent, deleteEvent, previewICS, importICS, getDashboardData };
