const Store = {
  load() {
    const raw = localStorage.getItem(APP_CONFIG.STORAGE_KEY);
    if (raw) return JSON.parse(raw);
    const seed = this.seedDatabase();
    this.save(seed);
    return seed;
  },

  save(db) {
    localStorage.setItem(APP_CONFIG.STORAGE_KEY, JSON.stringify(db));
  },

  seedDatabase() {
    const userId = 'user_demo';
    const sub1 = 'sub_web';
    const sub2 = 'sub_db';
    const sub3 = 'sub_eng';
    const now = new Date();
    const in2d = new Date(now);
    in2d.setDate(in2d.getDate() + 2);
    const in5d = new Date(now);
    in5d.setDate(in5d.getDate() + 5);
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);

    return {
      users: [
        {
          id: userId,
          email: 'demo@student.edu.vn',
          password: '123456',
          fullName: 'Nguyễn Văn A',
          studentCode: 'SV2021001',
          role: 'STUDENT',
          isActive: true,
        },
      ],
      subjects: [
        { id: sub1, userId, name: 'Lập trình Web', code: 'WEB301', color: '#2563EB', semester: 'HK2-2025-2026' },
        { id: sub2, userId, name: 'Cơ sở dữ liệu', code: 'DB201', color: '#059669', semester: 'HK2-2025-2026' },
        { id: sub3, userId, name: 'Tiếng Anh chuyên ngành', code: 'ENG102', color: '#D97706', semester: 'HK2-2025-2026' },
      ],
      tasks: [
        {
          id: 'task_1',
          userId,
          subjectId: sub1,
          title: 'Nộp bài tập React — Todo App',
          description: 'Chương 3–4, có demo',
          type: 'ASSIGNMENT',
          priority: 'HIGH',
          status: 'IN_PROGRESS',
          dueDate: in2d.toISOString(),
          completedAt: null,
        },
        {
          id: 'task_2',
          userId,
          subjectId: sub2,
          title: 'Thiết kế ERD hệ thống thư viện',
          description: '',
          type: 'ASSIGNMENT',
          priority: 'URGENT',
          status: 'TODO',
          dueDate: in5d.toISOString(),
          completedAt: null,
        },
        {
          id: 'task_3',
          userId,
          subjectId: null,
          title: 'Đăng ký thực tập',
          description: 'Nộp form online',
          type: 'PERSONAL',
          priority: 'MEDIUM',
          status: 'TODO',
          dueDate: in5d.toISOString(),
          completedAt: null,
        },
        {
          id: 'task_4',
          userId,
          subjectId: sub1,
          title: 'Ôn tập giữa kỳ Web',
          type: 'EXAM',
          priority: 'HIGH',
          status: 'DONE',
          dueDate: yesterday.toISOString(),
          completedAt: yesterday.toISOString(),
        },
      ],
      classSchedules: [
        { id: 'sch_1', userId, subjectId: sub1, dayOfWeek: 2, startTime: '07:30', endTime: '09:30', room: 'A201', note: '' },
        { id: 'sch_2', userId, subjectId: sub1, dayOfWeek: 5, startTime: '13:30', endTime: '15:30', room: 'Lab 3', note: '' },
        { id: 'sch_3', userId, subjectId: sub2, dayOfWeek: 3, startTime: '09:45', endTime: '11:45', room: 'B105', note: '' },
        { id: 'sch_4', userId, subjectId: sub3, dayOfWeek: 4, startTime: '15:00', endTime: '16:30', room: 'C302', note: '' },
      ],
      exams: [
        {
          id: 'exam_1',
          userId,
          subjectId: sub1,
          examDate: in5d.toISOString(),
          room: 'A101',
          note: 'Thi thực hành 60 phút',
        },
        {
          id: 'exam_2',
          userId,
          subjectId: sub2,
          examDate: new Date(now.getFullYear(), now.getMonth(), now.getDate() + 12).toISOString(),
          room: 'B201',
          note: 'Trắc nghiệm + tự luận',
        },
      ],
      notifications: [
        {
          id: 'noti_1',
          userId,
          taskId: 'task_2',
          message: 'Công việc "Thiết kế ERD..." sắp đến hạn (72 giờ)',
          type: 'REMINDER',
          remindBeforeMinutes: 4320,
          isRead: false,
          scheduledAt: now.toISOString(),
        },
        {
          id: 'noti_2',
          userId,
          taskId: 'task_1',
          message: 'Công việc "Nộp bài tập React..." sắp đến hạn (24 giờ)',
          type: 'REMINDER',
          remindBeforeMinutes: 1440,
          isRead: false,
          scheduledAt: now.toISOString(),
        },
      ],
    };
  },

  db() {
    return this.load();
  },

  currentUserId() {
    // Ưu tiên key mới (API mode: sp_user)
    const apiUser = JSON.parse(localStorage.getItem('sp_user') || 'null');
    if (apiUser?.id) return apiUser.id;
    // Fallback: key cũ (mock mode: SESSION_KEY)
    const s = JSON.parse(localStorage.getItem(APP_CONFIG.SESSION_KEY) || 'null');
    return s?.userId || null;
  },

  forUser(collection) {
    const uid = this.currentUserId();
    if (!uid) return [];
    return this.db()[collection].filter((x) => x.userId === uid);
  },

  getSubject(id) {
    return this.forUser('subjects').find((s) => s.id === id);
  },

  upsert(collection, item) {
    const db = this.load();
    const idx = db[collection].findIndex((x) => x.id === item.id);
    if (idx >= 0) db[collection][idx] = item;
    else db[collection].push(item);
    this.save(db);
  },

  remove(collection, id) {
    const db = this.load();
    db[collection] = db[collection].filter((x) => x.id !== id);
    this.save(db);
  },

  taskStats() {
    const tasks = this.forUser('tasks');
    const now = new Date();
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'DONE').length;
    const inProgress = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
    const overdue = tasks.filter(
      (t) =>
        t.dueDate &&
        new Date(t.dueDate) < now &&
        t.status !== 'DONE' &&
        t.status !== 'CANCELLED'
    ).length;
    const bySubject = this.forUser('subjects').map((s) => {
      const st = tasks.filter((t) => t.subjectId === s.id);
      return {
        subjectId: s.id,
        name: s.name,
        color: s.color,
        total: st.length,
        done: st.filter((t) => t.status === 'DONE').length,
      };
    });
    return {
      total,
      done,
      inProgress,
      overdue,
      completionRate: total ? Math.round((done / total) * 100) : 0,
      bySubject,
    };
  },

  unreadNotifications() {
    return this.forUser('notifications').filter((n) => !n.isRead).length;
  },

  /** Công việc có deadline trong ngày hôm nay */
  tasksDueToday() {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59);
    return this.forUser('tasks')
      .filter((t) => {
        if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
        const d = new Date(t.dueDate);
        return d >= start && d <= end;
      })
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  },

  /** Deadline sắp tới (trong 7 ngày) */
  upcomingDeadlines(limit = 5) {
    const now = new Date();
    const week = new Date(now);
    week.setDate(week.getDate() + 7);
    return this.forUser('tasks')
      .filter((t) => {
        if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
        const d = new Date(t.dueDate);
        return d >= now && d <= week;
      })
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, limit);
  },

  /** Buổi học gần nhất (theo thứ trong tuần từ hôm nay) */
  nextClassSchedule() {
    const schedules = this.forUser('classSchedules');
    if (!schedules.length) return null;

    const todayDow = new Date().getDay();
    let best = null;
    let bestDelta = Infinity;

    schedules.forEach((s) => {
      let delta = s.dayOfWeek - todayDow;
      if (delta < 0) delta += 7;
      if (delta === 0) {
        const [h, m] = s.startTime.split(':').map(Number);
        const now = new Date();
        const startMin = h * 60 + m;
        const nowMin = now.getHours() * 60 + now.getMinutes();
        if (nowMin > startMin + 120) delta = 7;
      }
      if (delta < bestDelta) {
        bestDelta = delta;
        best = { ...s, daysUntil: delta };
      }
    });
    return best;
  },
};
