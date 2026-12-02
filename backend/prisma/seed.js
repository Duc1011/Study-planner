'use strict';
require('dotenv').config();
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');

const DATABASE_URL = process.env.DATABASE_URL || 'mongodb://localhost:27017/study_planner';
// Tách tên DB từ URL
const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

async function main() {
  console.log('🌱 Bắt đầu seed dữ liệu mẫu (MongoDB driver)...\n');
  console.log(`📡 Kết nối: ${DATABASE_URL.replace(/:\/\/.*@/, '://***@')}\n`);

  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  const db = client.db(DB_NAME);

  // ── Collections ──
  const users     = db.collection('users');
  const subjects  = db.collection('subjects');
  const tasks     = db.collection('tasks');
  const schedules = db.collection('class_schedules');
  const exams     = db.collection('exams');
  const notifs    = db.collection('notifications');

  // ── Xóa dữ liệu cũ ──
  console.log('🧹 Xóa dữ liệu cũ...');
  await db.collection('calendar_events').deleteMany({});
  await notifs.deleteMany({});
  await exams.deleteMany({});
  await schedules.deleteMany({});
  await tasks.deleteMany({});
  await subjects.deleteMany({});
  await users.deleteMany({});

  // ── Tạo users ──
  const now       = new Date();
  const in2d      = new Date(now); in2d.setDate(now.getDate() + 2);
  const in5d      = new Date(now); in5d.setDate(now.getDate() + 5);
  const in12d     = new Date(now); in12d.setDate(now.getDate() + 12);
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);

  const adminId = new ObjectId();
  const sv1Id   = new ObjectId();
  const sv2Id   = new ObjectId();

  await users.insertMany([
    { _id: adminId,  email: 'admin@demo.edu.vn',      passwordHash: await bcrypt.hash('admin123', 10), fullName: 'Quản trị viên', studentCode: null,        role: 'ADMIN',   isActive: true, createdAt: now, updatedAt: now },
    { _id: sv1Id,    email: 'demo@student.edu.vn',    passwordHash: await bcrypt.hash('123456',   10), fullName: 'Nguyễn Văn A',  studentCode: 'SV2021001', role: 'STUDENT', isActive: true, createdAt: now, updatedAt: now },
    { _id: sv2Id,    email: 'sv2@demo.edu.vn',        passwordHash: await bcrypt.hash('123456',   10), fullName: 'Trần Thị B',    studentCode: 'SV2021002', role: 'STUDENT', isActive: true, createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Users: admin@demo.edu.vn, demo@student.edu.vn, sv2@demo.edu.vn');

  // ── Môn học ──
  const webId = new ObjectId();
  const dbId  = new ObjectId();
  const engId = new ObjectId();

  await subjects.insertMany([
    { _id: webId, userId: sv1Id, name: 'Lập trình Web',           code: 'WEB301', color: '#2563EB', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
    { _id: dbId,  userId: sv1Id, name: 'Cơ sở dữ liệu',           code: 'DB201',  color: '#059669', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
    { _id: engId, userId: sv1Id, name: 'Tiếng Anh chuyên ngành',  code: 'ENG102', color: '#D97706', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Môn học: Lập trình Web, Cơ sở dữ liệu, Tiếng Anh chuyên ngành');

  // ── Tasks ──
  const task1Id = new ObjectId();
  const task2Id = new ObjectId();

  await tasks.insertMany([
    { _id: task1Id, userId: sv1Id, subjectId: webId, title: 'Nộp bài tập React — Todo App',    description: 'Chương 3–4, có demo', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: in2d,      completedAt: null, createdAt: now, updatedAt: now },
    { _id: task2Id, userId: sv1Id, subjectId: dbId,  title: 'Thiết kế ERD hệ thống thư viện', description: '',                    type: 'ASSIGNMENT', priority: 'URGENT', status: 'TODO',        dueDate: in5d,      completedAt: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: null, title: 'Đăng ký thực tập',      description: 'Nộp form online', type: 'PERSONAL',   priority: 'MEDIUM', status: 'TODO', dueDate: in5d,      completedAt: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, title: 'Ôn tập giữa kỳ Web', description: '', type: 'EXAM', priority: 'HIGH', status: 'DONE', dueDate: yesterday, completedAt: yesterday, createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Tasks: 4 công việc');

  // ── Lịch học (Legacy - Chỉ dành cho giao diện Mock) ──
  await schedules.insertMany([
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, dayOfWeek: 2, startTime: '07:30', endTime: '09:30', room: 'A201',  note: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, dayOfWeek: 5, startTime: '13:30', endTime: '15:30', room: 'Lab 3', note: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: dbId,  dayOfWeek: 3, startTime: '09:45', endTime: '11:45', room: 'B105',  note: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: engId, dayOfWeek: 4, startTime: '15:00', endTime: '16:30', room: 'C302',  note: null, createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Lịch học: 4 buổi (Mock legacy)');

  // ── Lịch thi (Legacy - Chỉ dành cho giao diện Mock) ──
  await exams.insertMany([
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, examDate: in5d,  room: 'A101', note: 'Thi thực hành 60 phút', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: dbId,  examDate: in12d, room: 'B201', note: 'Trắc nghiệm + tự luận', createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Lịch thi: 2 kỳ thi');

  // ── Calendar Events (Hợp nhất lịch học và lịch thi cho Dashboard/UI) ──
  const calendarEvents = db.collection('calendar_events');
  // Lấy danh sách schedules vừa insert để tạo class events (giả lập 1 buổi học vào ngày mai)
  const tmr = new Date(now); tmr.setDate(now.getDate() + 1);
  tmr.setHours(7, 30, 0, 0);

  const tmr2 = new Date(now); tmr2.setDate(now.getDate() + 1);
  tmr2.setHours(13, 30, 0, 0);

  const day3 = new Date(now); day3.setDate(now.getDate() + 2);
  day3.setHours(9, 45, 0, 0);

  const day4 = new Date(now); day4.setDate(now.getDate() + 3);
  day4.setHours(15, 0, 0, 0);

  await calendarEvents.insertMany([
    // Class Events (Ánh xạ từ lịch học)
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, icsUid: 'seed-class-1', eventType: 'CLASS', title: 'Lập trình Web', startAt: tmr, endAt: new Date(tmr.getTime() + 2 * 3600000), location: 'A201', description: 'Buổi học định kỳ', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, icsUid: 'seed-class-2', eventType: 'CLASS', title: 'Lập trình Web (TH)', startAt: tmr2, endAt: new Date(tmr2.getTime() + 2 * 3600000), location: 'Lab 3', description: 'Thực hành', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: dbId, icsUid: 'seed-class-3', eventType: 'CLASS', title: 'Cơ sở dữ liệu', startAt: day3, endAt: new Date(day3.getTime() + 2 * 3600000), location: 'B105', description: 'Buổi học định kỳ', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: engId, icsUid: 'seed-class-4', eventType: 'CLASS', title: 'Tiếng Anh chuyên ngành', startAt: day4, endAt: new Date(day4.getTime() + 1.5 * 3600000), location: 'C302', description: 'Listening & Speaking', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
    // Exam Events (Ánh xạ từ lịch thi trên)
    { _id: new ObjectId(), userId: sv1Id, subjectId: webId, icsUid: 'seed-exam-1', eventType: 'EXAM', title: 'Thi: Lập trình Web', startAt: in5d, endAt: new Date(in5d.getTime() + 3600000), location: 'A101', description: 'Thi thực hành 60 phút', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId: sv1Id, subjectId: dbId, icsUid: 'seed-exam-2', eventType: 'EXAM', title: 'Thi: Cơ sở dữ liệu', startAt: in12d, endAt: new Date(in12d.getTime() + 3600000), location: 'B201', description: 'Trắc nghiệm + tự luận', isAllDay: false, source: 'MANUAL', createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Calendar Events: Đã đồng bộ Lịch học và Lịch thi vào hệ thống mới');

  // ── Thông báo ──
  await notifs.insertMany([
    { _id: new ObjectId(), userId: sv1Id, taskId: task2Id, message: 'Công việc "Thiết kế ERD..." sắp đến hạn (72 giờ)',         type: 'REMINDER', remindBeforeMinutes: 4320, isRead: false, scheduledAt: now, createdAt: now },
    { _id: new ObjectId(), userId: sv1Id, taskId: task1Id, message: 'Công việc "Nộp bài tập React..." sắp đến hạn (24 giờ)', type: 'REMINDER', remindBeforeMinutes: 1440, isRead: false, scheduledAt: now, createdAt: now },
  ]);
  console.log('✅ Thông báo: 2 nhắc việc\n');

  await client.close();

  console.log('═══════════════════════════════════════════');
  console.log('✅ Seed thành công! Tài khoản demo:');
  console.log('   📧 demo@student.edu.vn  🔑 123456   (Sinh viên)');
  console.log('   📧 admin@demo.edu.vn    🔑 admin123  (Admin)');
  console.log('═══════════════════════════════════════════\n');
}

main().catch((e) => { console.error('❌ Seed thất bại:', e.message || e); process.exit(1); });
