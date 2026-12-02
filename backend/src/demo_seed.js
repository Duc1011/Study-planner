const { MongoClient, ObjectId } = require('mongodb');
require('dotenv').config();

const DATABASE_URL = process.env.DATABASE_URL || 'mongodb://localhost:27017/study_planner';
const DB_NAME = DATABASE_URL.split('/').pop().split('?')[0] || 'study_planner';

async function run() {
  const client = new MongoClient(DATABASE_URL);
  await client.connect();
  const db = client.db(DB_NAME);

  const userId = new ObjectId('6a1b22a93940824f7c88f528');

  console.log('🧹 Xóa dữ liệu cũ của user (giữ lại calendar_events và users)...');
  await db.collection('notifications').deleteMany({ userId });
  await db.collection('exams').deleteMany({ userId });
  await db.collection('class_schedules').deleteMany({ userId });
  await db.collection('tasks').deleteMany({ userId });
  await db.collection('subjects').deleteMany({ userId });

  const now = new Date();
  const in2d = new Date(now); in2d.setDate(now.getDate() + 2);
  const in3d = new Date(now); in3d.setDate(now.getDate() + 3);
  const in5d = new Date(now); in5d.setDate(now.getDate() + 5);
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);

  // ── Môn học ──
  const webId = new ObjectId();
  const aiId  = new ObjectId();
  const softId = new ObjectId();

  await db.collection('subjects').insertMany([
    { _id: webId, userId, name: 'Lập trình Web Nâng cao', code: 'WEB401', color: '#2563EB', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
    { _id: aiId,  userId, name: 'Trí tuệ Nhân tạo',       code: 'AI302',  color: '#8B5CF6', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
    { _id: softId,userId, name: 'Công nghệ Phần mềm',     code: 'SE201',  color: '#10B981', semester: 'HK2-2025-2026', createdAt: now, updatedAt: now },
  ]);

  // ── Tasks ──
  const task1 = new ObjectId();
  const task2 = new ObjectId();
  const task3 = new ObjectId();

  await db.collection('tasks').insertMany([
    { _id: task1, userId, subjectId: webId, title: 'Hoàn thiện chức năng API Login', description: 'Gắn JWT, test với Postman, xử lý lỗi 401', type: 'ASSIGNMENT', priority: 'URGENT', status: 'IN_PROGRESS', dueDate: in2d, completedAt: null, createdAt: now, updatedAt: now },
    { _id: task2, userId, subjectId: aiId,  title: 'Huấn luyện mô hình KNN', description: 'Sử dụng tập dữ liệu Iris, tinh chỉnh tham số k=5', type: 'ASSIGNMENT', priority: 'HIGH', status: 'TODO', dueDate: in5d, completedAt: null, createdAt: now, updatedAt: now },
    { _id: task3, userId, subjectId: softId,title: 'Vẽ biểu đồ Use Case tổng thể', description: '', type: 'ASSIGNMENT', priority: 'MEDIUM', status: 'TODO', dueDate: in3d, completedAt: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId, subjectId: null, title: 'Chuẩn bị slide thuyết trình', description: 'Nộp cho thầy trước buổi demo', type: 'PERSONAL', priority: 'HIGH', status: 'TODO', dueDate: in2d, completedAt: null, createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId, subjectId: webId, title: 'Setup Database', description: 'Cài MongoDB, tạo bảng', type: 'ASSIGNMENT', priority: 'LOW', status: 'DONE', dueDate: yesterday, completedAt: yesterday, createdAt: now, updatedAt: now }
  ]);

  // ── Lịch học ──
  await db.collection('class_schedules').insertMany([
    { _id: new ObjectId(), userId, subjectId: webId, dayOfWeek: 2, startTime: '07:30', endTime: '09:30', room: 'Lab 402', note: 'Mang theo laptop', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId, subjectId: aiId,  dayOfWeek: 4, startTime: '13:30', endTime: '15:30', room: 'Phòng 505', note: 'Thực hành Python', createdAt: now, updatedAt: now },
    { _id: new ObjectId(), userId, subjectId: softId,dayOfWeek: 6, startTime: '09:45', endTime: '11:45', room: 'Phòng 301', note: 'Học lý thuyết', createdAt: now, updatedAt: now },
  ]);

  // ── Lịch thi (mô phỏng) ──
  await db.collection('exams').insertMany([
    { _id: new ObjectId(), userId, subjectId: webId, examDate: in5d, room: 'Lab 402', note: 'Thi thực hành vấn đáp (60p)', createdAt: now, updatedAt: now },
  ]);

  // ── Thông báo ──
  await db.collection('notifications').insertMany([
    { _id: new ObjectId(), userId, taskId: task1, message: 'Công việc "[Lập trình Web Nâng cao] Hoàn thiện chức năng API Login" sắp đến hạn (còn 2 ngày)', type: 'REMINDER', remindBeforeMinutes: 2880, isRead: false, scheduledAt: now, createdAt: now },
    { _id: new ObjectId(), userId, taskId: null,  message: 'Chào mừng bạn đến với Study Planner! Hệ thống đã sẵn sàng.', type: 'SYSTEM', remindBeforeMinutes: 0, isRead: true, scheduledAt: yesterday, createdAt: yesterday }
  ]);

  console.log('✅ Đã tạo thành công dữ liệu mẫu cực kỳ xịn xò để demo!');
  await client.close();
}

run().catch(console.error);
