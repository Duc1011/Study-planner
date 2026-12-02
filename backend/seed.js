/**
 * SEED SCRIPT — Study Planner
 * Tạo dữ liệu mẫu thực tế dựa trên lịch học HK2-2025-2026
 *
 * Môn học từ ảnh lịch học thật:
 * 1. Advanced Web Design         252DCSESEB44028001
 * 2. Ho Chi Minh Ideology        252DIBMBEB42152004
 * 3. Internet of Things          252DCSESEB44027001
 * 4. Physical Education 4        252NTGDTCNG_PE4007
 * 5. Personal Development Plan.  252DIBMBEB13004002
 * 6. Project 2                   252DCSESEB430025001
 * 7. Software Testing            252DCSESEB44023001
 * 8. System Eng. Project         252DCSESEB33019001
 *
 * Chạy: node seed.js
 */

'use strict';
require('dotenv').config();

const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');

const DATABASE_URL = process.env.DATABASE_URL || 'mongodb://localhost:27017/study_planner';
const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

// ─── HELPERS ─────────────────────────────────────────────────────────────────
function oid() { return new ObjectId(); }

function dateAt(daysFromNow, hour = 8, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d;
}

// UID unique cho mỗi calendar event thủ công
let _seq = 0;
function manualUid(prefix) { return `${prefix}-${Date.now()}-${++_seq}`; }

// ─── MAIN ─────────────────────────────────────────────────────────────────────
async function seed() {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  const db = client.db(DB_NAME);
  console.log(`\n🌱 Bắt đầu seed vào: ${DATABASE_URL}\n`);

  // Xóa dữ liệu cũ
  const cols = ['users','subjects','tasks','class_schedules','exams','notifications','calendar_events'];
  for (const c of cols) {
    const n = await db.collection(c).countDocuments();
    await db.collection(c).deleteMany({});
    console.log(`🗑  Cleared ${c} (${n} docs)`);
  }
  console.log('');

  const now = new Date();
  const SEM  = 'HK2-2025-2026';

  // ─── IDs ─────────────────────────────────────────────────────────────────────
  const UID_DUC  = oid();
  const UID_AN   = oid();
  const UID_ADM  = oid();

  const S_WEB  = oid();
  const S_HCM  = oid();
  const S_IOT  = oid();
  const S_PE   = oid();
  const S_PDP  = oid();
  const S_PRJ  = oid();
  const S_TEST = oid();
  const S_SEP  = oid();

  // ─── USERS ───────────────────────────────────────────────────────────────────
  const pw = await bcrypt.hash('123456', 10);
  const ap = await bcrypt.hash('admin123', 10);

  await db.collection('users').insertMany([
    { _id: UID_DUC, email: 'duc.ngo230908@vnuk.edu.vn', passwordHash: pw, fullName: 'Ngô Tấn Đức',    studentCode: 'SV2021001', role: 'STUDENT', isActive: true, createdAt: now, updatedAt: now },
    { _id: UID_AN,  email: 'an@student.vnuk.edu.vn',   passwordHash: pw, fullName: 'Trần Thị An',    studentCode: '23090015', role: 'STUDENT', isActive: true, createdAt: now, updatedAt: now },
    { _id: UID_ADM, email: 'admin@vnuk.edu.vn',        passwordHash: ap, fullName: 'Quản trị viên', studentCode: null,       role: 'ADMIN',   isActive: true, createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Users: 3');

  // ─── SUBJECTS ────────────────────────────────────────────────────────────────
  await db.collection('subjects').insertMany([
    { _id: S_WEB,  userId: UID_DUC, name: 'Advanced Web Design',                    code: '252DCSESEB44028001',  color: '#2563EB', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_HCM,  userId: UID_DUC, name: 'Ho Chi Minh Ideology',                  code: '252DIBMBEB42152004',  color: '#DC2626', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_IOT,  userId: UID_DUC, name: 'Internet of Things',                    code: '252DCSESEB44027001',  color: '#059669', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_PE,   userId: UID_DUC, name: 'Physical Education 4',                  code: '252NTGDTCNG_PE4007',  color: '#7C3AED', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_PDP,  userId: UID_DUC, name: 'Personal Development Planning',         code: '252DIBMBEB13004002',  color: '#D97706', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_PRJ,  userId: UID_DUC, name: 'Project 2',                             code: '252DCSESEB430025001', color: '#DB2777', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_TEST, userId: UID_DUC, name: 'Software Testing',                      code: '252DCSESEB44023001',  color: '#0891B2', semester: SEM, createdAt: now, updatedAt: now },
    { _id: S_SEP,  userId: UID_DUC, name: 'System Engineering Project - Practice', code: '252DCSESEB33019001',  color: '#65A30D', semester: SEM, createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Subjects: 8');

  // ─── CLASS SCHEDULES ─────────────────────────────────────────────────────────
  // dayOfWeek: 0=CN 1=T2 2=T3 3=T4 4=T5 5=T6 6=T7
  await db.collection('class_schedules').insertMany([
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  dayOfWeek: 1, startTime: '07:30', endTime: '09:30', room: 'H1.301',         note: 'Lab máy tính',              createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  dayOfWeek: 4, startTime: '13:30', endTime: '15:30', room: 'H1.301',         note: 'Lab máy tính',              createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  dayOfWeek: 2, startTime: '09:45', endTime: '11:45', room: 'IoT Lab B',      note: 'Board ESP32 + cảm biến',   createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  dayOfWeek: 5, startTime: '07:30', endTime: '09:30', room: 'IoT Lab B',      note: '',                          createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, dayOfWeek: 2, startTime: '13:30', endTime: '15:30', room: 'A201',           note: '',                          createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  dayOfWeek: 3, startTime: '07:30', endTime: '09:30', room: 'C301',           note: 'TS. Nguyễn Văn Bình',       createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PDP,  dayOfWeek: 3, startTime: '09:45', endTime: '11:45', room: 'A104',           note: '',                          createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  dayOfWeek: 1, startTime: '13:30', endTime: '15:30', room: 'Meeting Room 2', note: 'Sprint review / Demo',      createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  dayOfWeek: 5, startTime: '09:45', endTime: '11:45', room: 'A302',           note: 'Seminar tiến độ',           createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  dayOfWeek: 4, startTime: '09:45', endTime: '11:45', room: 'Lab SEP',        note: 'UML + Deployment diagram',  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PE,   dayOfWeek: 6, startTime: '07:00', endTime: '08:30', room: 'Sân vận động',   note: 'Bơi lội / Cầu lông',       createdAt: now, updatedAt: now },
  ]);
  console.log('✅ Class Schedules: 11');

  // ─── TASKS ───────────────────────────────────────────────────────────────────
  const tasks = [
    // == Advanced Web Design ==
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Project 2 – Hoàn thiện trang Lịch thi (exams.html)', description: 'CRUD lịch thi thủ công, bộ lọc môn/thời gian, badge đếm ngược.', type: 'PROJECT',    priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-3,23,59), completedAt: dateAt(-3,20,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Project 2 – Sửa lỗi connection leak MongoDB',        description: 'Bọc try/finally cho tất cả service files để gọi client.close().', type: 'PROJECT',    priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-2,23,59), completedAt: dateAt(-2,18,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Project 2 – Viết tài liệu kiểm thử (54 test cases)',description: 'Auth, Users, Subjects, Tasks, Notifications, CalendarEvents, Admin, UI.', type: 'PROJECT',    priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-1,23,59), completedAt: dateAt(-1,21,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Project 2 – Chuẩn bị slide thuyết trình bảo vệ',    description: '14 slides: Bìa, Lý do, Yêu cầu, Kiến trúc, ERD, Demo, Kết quả, Q&A.', type: 'PROJECT',    priority: 'URGENT', status: 'IN_PROGRESS', dueDate: dateAt(5,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Project 2 – Thêm Dockerfile + docker-compose.yml',  description: 'Backend Node Alpine + Nginx, có healthcheck và proxy /api/.', type: 'PROJECT',    priority: 'MEDIUM', status: 'DONE',        dueDate: dateAt(-1,23,59), completedAt: dateAt(-1,22,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Lab 11 – Responsive Design với Tailwind CSS Grid',  description: 'Xây dựng trang Dashboard responsive cho Study Planner.', type: 'ASSIGNMENT', priority: 'MEDIUM', status: 'TODO',        dueDate: dateAt(3,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  title: 'Bài tập CSS Animation – Hiệu ứng hover navbar',     description: 'Nộp file HTML demo animation cho lecture tuần 10.', type: 'ASSIGNMENT', priority: 'LOW',    status: 'DONE',        dueDate: dateAt(-7,23,59), completedAt: dateAt(-7,19,0),  createdAt: now, updatedAt: now },

    // == Internet of Things ==
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  title: 'Lab 8 – ESP32 đọc DHT11, gửi MQTT',               description: 'Kết nối ESP32 với broker MQTT, publish nhiệt độ + độ ẩm mỗi 5 giây.', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: dateAt(2,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  title: 'Báo cáo cuối kỳ IoT – Smart Home Monitoring',      description: 'Cảm biến nhiệt độ, độ ẩm, khí gas, motion. Dashboard Node-RED.', type: 'PROJECT',    priority: 'URGENT', status: 'IN_PROGRESS', dueDate: dateAt(14,23,59), completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  title: 'Quiz IoT – Giao thức không dây BLE/Zigbee/LoRa',   description: 'Ôn slides tuần 7-9 trước quiz online.', type: 'EXAM',       priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-5,10,0),  completedAt: dateAt(-5,10,45),createdAt: now, updatedAt: now },

    // == Software Testing ==
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, title: 'Lab 5 – White-box: Statement & Branch Coverage',   description: 'Phân tích code hàm validateTask(), vẽ control flow graph.', type: 'ASSIGNMENT', priority: 'MEDIUM', status: 'DONE',        dueDate: dateAt(-10,23,59),completedAt: dateAt(-10,16,0), createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, title: 'Lab 6 – BVA & EP cho hệ thống đăng nhập',         description: 'Viết test cases BVA và EP cho form login Study Planner.', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-4,23,59), completedAt: dateAt(-4,17,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, title: 'Lab 7 – Selenium WebDriver: kiểm thử trang Tasks', description: 'Script Python kiểm thử thêm/sửa/xóa task, filter theo trạng thái.', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: dateAt(4,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, title: 'Midterm – Test Plan cho Study Planner',            description: 'Scope, objectives, resources, schedule, risk management đầy đủ.', type: 'PROJECT',    priority: 'URGENT', status: 'TODO',        dueDate: dateAt(8,23,59),  completedAt: null,             createdAt: now, updatedAt: now },

    // == Ho Chi Minh Ideology ==
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  title: 'Tiểu luận – Tư tưởng HCM về giáo dục thế hệ trẻ', description: '2500 từ, liên hệ thực tiễn sinh viên hiện nay.', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: dateAt(6,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  title: 'Đọc Chương 5 – Tư tưởng đại đoàn kết dân tộc',   description: 'Giáo trình trang 120-145, ghi chép ý chính.', type: 'PERSONAL',   priority: 'LOW',    status: 'DONE',        dueDate: dateAt(-2,20,0),  completedAt: dateAt(-2,21,0),  createdAt: now, updatedAt: now },

    // == Personal Development Planning ==
    { _id: oid(), userId: UID_DUC, subjectId: S_PDP,  title: 'Bài tập PDP – Kế hoạch phát triển cá nhân 5 năm', description: 'SMART Goals: lập trình, ngoại ngữ, soft skills, sức khỏe.', type: 'ASSIGNMENT', priority: 'MEDIUM', status: 'DONE',        dueDate: dateAt(-6,23,59), completedAt: dateAt(-6,20,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PDP,  title: 'PDP – Thuyết trình: Career Roadmap 2024-2029',    description: '7 phút về lộ trình nghề nghiệp, mục tiêu ngắn/dài hạn.', type: 'ASSIGNMENT', priority: 'HIGH',   status: 'TODO',        dueDate: dateAt(10,9,45),  completedAt: null,             createdAt: now, updatedAt: now },

    // == Project 2 ==
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  title: 'Sprint 4 – Hoàn thiện Notifications (cron + UI)',  description: 'Cron job mỗi 1h, check trùng calendarEventId, đánh dấu đã đọc.', type: 'PROJECT',    priority: 'HIGH',   status: 'DONE',        dueDate: dateAt(-5,23,59), completedAt: dateAt(-5,22,0),  createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  title: 'Sprint 5 – Demo cho GVHD (7 tính năng chính)',    description: 'Dashboard, Tasks 3-tab, Exams CRUD, Lịch học, Admin, ICS import.', type: 'PROJECT',    priority: 'URGENT', status: 'IN_PROGRESS', dueDate: dateAt(3,13,30),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  title: 'Báo cáo đồ án – Chương 3: Phân tích & Thiết kế', description: 'Use case, sequence, ERD, kiến trúc 3-tier, API spec.', type: 'PROJECT',    priority: 'HIGH',   status: 'TODO',        dueDate: dateAt(7,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  title: 'Báo cáo đồ án – Chương 4: Cài đặt & Kiểm thử',  description: 'Implementation chi tiết, kết quả kiểm thử, screenshots.', type: 'PROJECT',    priority: 'HIGH',   status: 'TODO',        dueDate: dateAt(12,23,59), completedAt: null,             createdAt: now, updatedAt: now },

    // == System Engineering Project ==
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  title: 'SEP – Hoàn thiện tài liệu SRS (IEEE 830)',        description: 'Overview, Functional/Non-functional Requirements đầy đủ.', type: 'PROJECT',    priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: dateAt(9,23,59),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  title: 'SEP – Vẽ System Architecture Diagram',            description: 'Deployment diagram, Component diagram, phân tích công nghệ.', type: 'PROJECT',    priority: 'MEDIUM', status: 'TODO',        dueDate: dateAt(13,23,59), completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  title: 'SEP – Code Review Session theo checklist',        description: 'Đánh giá code nhóm bạn: naming, error handling, security.', type: 'ASSIGNMENT', priority: 'MEDIUM', status: 'TODO',        dueDate: dateAt(6,23,59),  completedAt: null,             createdAt: now, updatedAt: now },

    // == Cá nhân ==
    { _id: oid(), userId: UID_DUC, subjectId: null,   title: 'Đăng ký thực tập hè tại công ty',                 description: 'Gửi CV đến ít nhất 5 công ty. Deadline: cuối tháng.', type: 'PERSONAL',   priority: 'HIGH',   status: 'IN_PROGRESS', dueDate: dateAt(18,17,0),  completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: null,   title: 'Học TypeScript – Section 8-12 Udemy',             description: 'Generics, Decorators, Advanced Types. Mục tiêu 1 section/ngày.', type: 'PERSONAL',   priority: 'MEDIUM', status: 'IN_PROGRESS', dueDate: dateAt(20,23,59), completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: null,   title: 'Ôn IELTS – Luyện Writing Task 2 (3 bài/tuần)',    description: 'Chủ đề: Technology, Education, Environment.', type: 'PERSONAL',   priority: 'MEDIUM', status: 'TODO',        dueDate: dateAt(21,23,59), completedAt: null,             createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: null,   title: 'Kiểm tra điểm cổng thông tin sinh viên',          description: 'Xem kết quả học kỳ 1, xác nhận điểm các môn.', type: 'PERSONAL',   priority: 'LOW',    status: 'DONE',        dueDate: dateAt(-8,16,0),  completedAt: dateAt(-8,15,30), createdAt: now, updatedAt: now },
  ];

  await db.collection('tasks').insertMany(tasks);
  console.log(`✅ Tasks: ${tasks.length}`);

  // ─── CALENDAR EVENTS ─────────────────────────────────────────────────────────
  // Quan trọng: mỗi event phải có icsUid UNIQUE (hoặc null nhưng chỉ 1 null/user)
  // Vì unique index là (userId, icsUid), nên null bị coi là trùng → dùng chuỗi unique

  const calEvents = [
    // === Lịch thi cuối kỳ ===
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  icsUid: manualUid('exam-web'),  title: 'Thi cuối kỳ – Advanced Web Design',                    description: 'Thực hành máy tính 90 phút + Demo Project. Mang laptop, VS Code, Node.js.', location: 'H1.301',          startAt: dateAt(22,7,30),  endAt: dateAt(22,9,45),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  icsUid: manualUid('exam-iot'),  title: 'Thi cuối kỳ – Internet of Things',                      description: 'Trắc nghiệm 40 câu (60 phút) + Thực hành mạch điện. Mang board ESP32.', location: 'IoT Lab B',       startAt: dateAt(25,7,30),  endAt: dateAt(25,10,0),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_TEST, icsUid: manualUid('exam-test'), title: 'Thi cuối kỳ – Software Testing',                        description: 'Tự luận 90 phút. SDLC, Test types, Test design. Tài liệu đóng.', location: 'A201',            startAt: dateAt(27,13,30), endAt: dateAt(27,15,0),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  icsUid: manualUid('exam-hcm'),  title: 'Thi cuối kỳ – Ho Chi Minh Ideology',                   description: 'Trắc nghiệm 60 câu (60 phút). Không dùng tài liệu.', location: 'C301',            startAt: dateAt(30,7,30),  endAt: dateAt(30,8,30),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PDP,  icsUid: manualUid('exam-pdp'),  title: 'Thi cuối kỳ – Personal Development Planning',           description: 'Thuyết trình nhóm 15 phút + hỏi đáp 5 phút. Nộp PPT trước 8h.', location: 'A104',            startAt: dateAt(32,9,0),   endAt: dateAt(32,12,0),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  icsUid: manualUid('exam-sep'),  title: 'Thi cuối kỳ – System Engineering Project (vấn đáp)',   description: 'Vấn đáp 20 phút/nhóm. Chuẩn bị SRS, architecture, demo hệ thống.', location: 'Lab SEP',         startAt: dateAt(34,13,0),  endAt: dateAt(34,17,0),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },

    // === Bảo vệ đồ án ===
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  icsUid: manualUid('defense-prj'), title: 'Bảo vệ đồ án – Project 2 (Study Planner)',           description: 'Demo 10\' → Thuyết trình 15\' → Hỏi đáp 10\'. Mang laptop đã cài app.', location: 'H1.305 – Seminar', startAt: dateAt(35,9,0),   endAt: dateAt(35,12,0),  isAllDay: false, eventType: 'EXAM',     source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },

    // === Deadline quan trọng ===
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  icsUid: manualUid('dl-prj'),    title: 'Deadline – Nộp báo cáo đồ án Project 2 (PDF)',         description: 'Nộp PDF báo cáo (bìa, mục lục, TLTK) lên LMS trước 23:59.', location: 'Online – LMS',    startAt: dateAt(18,23,59), endAt: dateAt(18,23,59), isAllDay: false, eventType: 'DEADLINE', source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  icsUid: manualUid('dl-iot'),    title: 'Deadline – Báo cáo IoT Smart Home (Word + Video demo)',description: 'Nộp Word + video demo (≥3 phút) lên Google Classroom.', location: 'Online – Classroom', startAt: dateAt(15,23,59), endAt: dateAt(15,23,59), isAllDay: false, eventType: 'DEADLINE', source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_SEP,  icsUid: manualUid('dl-sep'),    title: 'Deadline – Nộp báo cáo SEP (hardcopy + PDF)',          description: 'Nộp 2 cuốn hardcopy + file PDF lên portal. Không nhận sau 17h.', location: 'VP khoa – Tầng 3A', startAt: dateAt(20,17,0),  endAt: dateAt(20,17,30), isAllDay: false, eventType: 'DEADLINE', source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  icsUid: manualUid('dl-hcm'),    title: 'Deadline – Nộp tiểu luận HCM Ideology',               description: 'Nộp file .docx qua email GV trước 23:59.', location: 'Online – Email GV',  startAt: dateAt(6,23,59),  endAt: dateAt(6,23,59),  isAllDay: false, eventType: 'DEADLINE', source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },

    // === Lớp học tuần này ===
    { _id: oid(), userId: UID_DUC, subjectId: S_WEB,  icsUid: manualUid('cls-web-1'), title: 'Advanced Web Design – Lab Tailwind Grid',              description: 'Responsive Dashboard layout. Mang laptop VS Code + Node.js.', location: 'H1.301',          startAt: dateAt(1,7,30),   endAt: dateAt(1,9,30),   isAllDay: false, eventType: 'CLASS',    source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_IOT,  icsUid: manualUid('cls-iot-1'), title: 'IoT – Thực hành ESP32 + MQTT Broker',                  description: 'Kết nối broker, đọc cảm biến, gửi data Node-RED.', location: 'IoT Lab B',       startAt: dateAt(2,9,45),   endAt: dateAt(2,11,45),  isAllDay: false, eventType: 'CLASS',    source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_PRJ,  icsUid: manualUid('cls-prj-1'), title: 'Project 2 – Sprint 5 Review & Demo cho GVHD',          description: 'Demo đủ 7 tính năng chính. Chuẩn bị slide tiến độ.', location: 'Meeting Room 2',  startAt: dateAt(3,13,30),  endAt: dateAt(3,15,30),  isAllDay: false, eventType: 'CLASS',    source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
    { _id: oid(), userId: UID_DUC, subjectId: S_HCM,  icsUid: manualUid('cls-hcm-1'), title: 'Ho Chi Minh Ideology – Thảo luận Chương 6',            description: 'Nội dung: Tư tưởng HCM về đạo đức cách mạng. Đọc sẵn tr.145-165.', location: 'C301',            startAt: dateAt(4,7,30),   endAt: dateAt(4,9,30),   isAllDay: false, eventType: 'CLASS',    source: 'MANUAL', recurrenceRule: null, createdAt: now, updatedAt: now },
  ];

  await db.collection('calendar_events').insertMany(calEvents);
  console.log(`✅ Calendar Events: ${calEvents.length}`);

  // ─── NOTIFICATIONS ───────────────────────────────────────────────────────────
  const notiNow   = now;
  const noti1dAgo = new Date(Date.now() - 86400000);
  const noti2dAgo = new Date(Date.now() - 86400000 * 2);
  const noti3dAgo = new Date(Date.now() - 86400000 * 3);

  const notifications = [
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '⚠️ Còn 5 ngày đến bảo vệ đồ án Project 2! Kiểm tra lại slide và chạy thử demo cuối.', type: 'REMINDER', remindBeforeMinutes: 7200,  isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '📚 Còn 22 ngày thi cuối kỳ Advanced Web Design. Bắt đầu ôn tập Tailwind, Express, MongoDB!', type: 'REMINDER', remindBeforeMinutes: 31680, isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '🔴 Deadline nộp báo cáo IoT Smart Home: còn 15 ngày. Hoàn thiện phần mạch điện và video demo!', type: 'REMINDER', remindBeforeMinutes: 21600, isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '📝 Hôm nay có lớp Advanced Web Design lúc 07:30 tại H1.301. Mang laptop đã cài Node.js!', type: 'REMINDER', remindBeforeMinutes: 30,    isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '⏰ Lab 7 Selenium WebDriver sắp đến hạn trong 4 ngày. Hãy hoàn thiện script Python!', type: 'REMINDER', remindBeforeMinutes: 5760,  isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '🎯 Tiểu luận HCM Ideology hạn còn 6 ngày. Hãy hoàn chỉnh phần kết luận và liên hệ thực tiễn.', type: 'REMINDER', remindBeforeMinutes: 8640,  isRead: false, scheduledAt: notiNow,   createdAt: notiNow },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '✅ Sprint 4 hoàn thành! Chuẩn bị Demo Sprint 5 cho GVHD vào ngày mai lúc 13:30.', type: 'SYSTEM',   remindBeforeMinutes: null,  isRead: true,  scheduledAt: noti1dAgo, createdAt: noti1dAgo },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '📖 Nhớ đọc Chương 5 giáo trình HCM trước buổi học thứ 4. Đặc biệt phần đại đoàn kết.', type: 'REMINDER', remindBeforeMinutes: 1440,  isRead: true,  scheduledAt: noti2dAgo, createdAt: noti2dAgo },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '🏊 Nhớ mang đồ bơi cho lớp Thể dục 4 sáng thứ 7 lúc 07:00 tại Sân vận động!', type: 'REMINDER', remindBeforeMinutes: 480,   isRead: true,  scheduledAt: noti3dAgo, createdAt: noti3dAgo },
    { _id: oid(), userId: UID_DUC, taskId: null, calendarEventId: null, message: '🎉 Hệ thống Study Planner đã khởi động! Bắt đầu thêm công việc và lịch học của bạn.', type: 'SYSTEM',   remindBeforeMinutes: null,  isRead: true,  scheduledAt: noti3dAgo, createdAt: noti3dAgo },
  ];

  await db.collection('notifications').insertMany(notifications);
  console.log(`✅ Notifications: ${notifications.length}`);

  // ─── TỔNG KẾT ────────────────────────────────────────────────────────────────
  const done       = tasks.filter(t => t.status === 'DONE').length;
  const inProgress = tasks.filter(t => t.status === 'IN_PROGRESS').length;
  const todo       = tasks.filter(t => t.status === 'TODO').length;

  console.log('\n' + '─'.repeat(60));
  console.log('📊 TỔNG KẾT DỮ LIỆU ĐÃ TẠO:');
  console.log('─'.repeat(60));
  console.log(`   👤 Users           : 3 (1 sinh viên, 1 sv phụ, 1 admin)`);
  console.log(`   📚 Môn học         : 8 môn (lịch học thật HK2-2025-2026)`);
  console.log(`   📅 Lịch học        : 11 buổi/tuần`);
  console.log(`   ✅ Công việc       : ${tasks.length} (Done:${done} / In Progress:${inProgress} / Todo:${todo})`);
  console.log(`   📆 Calendar Events : ${calEvents.length} (thi, deadline, lớp học)`);
  console.log(`   🔔 Thông báo       : ${notifications.length}`);
  console.log('─'.repeat(60));
  console.log('\n🔑 TÀI KHOẢN ĐĂNG NHẬP:');
  console.log('   👨‍🎓 Sinh viên  : duc.ngo230908@vnuk.edu.vn / 123456');
  console.log('   👩‍🎓 Sinh viên 2: an@student.vnuk.edu.vn    / 123456');
  console.log('   🔧 Admin      : admin@vnuk.edu.vn          / admin123');
  console.log('\n🌱 SEED HOÀN THÀNH!\n');

  await client.close();
}

seed().catch(err => {
  console.error('\n❌ LỖI:', err.message);
  process.exit(1);
});
