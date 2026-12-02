'use strict';

if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('dashboard');
  setPageTitle('Tổng quan');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let fetchedTasks = [];
let fetchedSubjects = [];
let nextClass = null;
let upcomingExams = [];
let upcomingDeadlines = [];

function miniListItem(title, meta, dotColor = 'bg-blue-500') {
  return `<li class="flex items-start gap-2 py-2 border-b border-slate-50 last:border-0">
    <span class="w-2 h-2 rounded-full ${dotColor} mt-1.5 shrink-0"></span>
    <div class="flex-1 min-w-0">
      <p class="text-sm font-medium text-slate-800 truncate">${escapeHtml(title)}</p>
      ${meta ? `<p class="text-xs text-slate-500 mt-0.5">${meta}</p>` : ''}
    </div>
  </li>`;
}

function panelBox(title, icon, body, linkHref, linkText) {
  return `<div class="bg-white rounded-xl border border-slate-200 p-4 h-full flex flex-col shadow-sm hover:shadow-md transition-shadow">
    <div class="flex items-center justify-between mb-2">
      <h3 class="text-xs font-semibold text-slate-500 uppercase tracking-wide flex items-center gap-1.5">
        <span>${icon}</span> ${title}
      </h3>
      ${linkHref ? `<a href="${linkHref}" class="text-xs text-blue-600 hover:underline">${linkText}</a>` : ''}
    </div>
    <ul class="flex-1">${body}</ul>
  </div>`;
}

function statCard(label, value, cls) {
  return `<div class="rounded-xl border p-4 ${cls}">
    <p class="text-xs font-medium opacity-80">${label}</p>
    <p class="text-2xl font-bold mt-1">${value}</p>
  </div>`;
}

function subjectProgress(s) {
  const pct = s.total ? Math.round((s.done / s.total) * 100) : 0;
  return `<div>
    <div class="flex justify-between text-sm mb-1">
      <span class="font-medium" style="color:${s.color}">${escapeHtml(s.name)}</span>
      <span class="text-slate-500">${s.done}/${s.total}</span>
    </div>
    <div class="h-2 bg-slate-100 rounded-full"><div class="h-full rounded-full" style="width:${pct}%;background:${s.color}"></div></div>
  </div>`;
}

async function initDashboard() {
  const main = document.getElementById('main-content');
  main.innerHTML = `
    <div class="flex items-center justify-center py-12">
      <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      <span class="ml-3 text-slate-500 font-medium">Đang chuẩn bị tổng quan...</span>
    </div>
  `;

  // Fetch all necessary data
  if (APP_CONFIG.USE_MOCK) {
    fetchedTasks = Store.forUser('tasks');
    fetchedSubjects = Store.forUser('subjects');
    
    // Fallback: convert mock schedules/exams to dynamic representations
    const mockNextClass = Store.nextClassSchedule();
    if (mockNextClass) {
      const sub = Store.getSubject(mockNextClass.subjectId);
      const today = new Date();
      const classDate = new Date(today.getTime() + mockNextClass.daysUntil * 86400000);
      const [h, m] = mockNextClass.startTime.split(':').map(Number);
      classDate.setHours(h, m, 0);
      nextClass = {
        title: sub ? sub.name : 'Môn học',
        startAt: classDate.toISOString(),
        location: mockNextClass.room || 'Phòng học'
      };
    }
    
    const mockExams = Store.forUser('exams');
    upcomingExams = mockExams.map(ex => {
      const sub = Store.getSubject(ex.subjectId);
      return {
        title: `Thi: ${sub ? sub.name : 'Môn học'}`,
        startAt: ex.examDate,
        location: ex.room || ''
      };
    });
    upcomingDeadlines = [];
  } else {
    try {
      const [taskRes, subRes, calRes] = await Promise.all([
        Api.tasks.list(),
        Api.subjects.list(),
        Api.calendarEvents.dashboard()
      ]);
      fetchedTasks = Array.isArray(taskRes.data) ? taskRes.data : (taskRes.data?.tasks || []);
      fetchedSubjects = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || []);
      
      const calData = calRes.data || {};
      nextClass = calData.nextClass || null;
      upcomingExams = calData.exams || [];
      upcomingDeadlines = calData.deadlines || [];
    } catch (err) {
      console.error(err);
      main.innerHTML = `
        <div class="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-800 max-w-md mx-auto mt-10">
          <span>⚠️</span> Lỗi đồng bộ dữ liệu. Vui lòng đăng nhập lại.
        </div>
      `;
      return;
    }
  }

  // Calculate task stats
  const now = new Date();
  const total = fetchedTasks.length;
  const done = fetchedTasks.filter(t => t.status === 'DONE').length;
  const inProgress = fetchedTasks.filter(t => t.status === 'IN_PROGRESS').length;
  const overdue = fetchedTasks.filter(t => 
    t.dueDate && new Date(t.dueDate) < now && t.status !== 'DONE' && t.status !== 'CANCELLED'
  ).length;

  const bySubject = fetchedSubjects.map(s => {
    const st = fetchedTasks.filter(t => t.subjectId === s.id);
    return {
      id: s.id,
      name: s.name,
      color: s.color,
      total: st.length,
      done: st.filter(t => t.status === 'DONE').length
    };
  });

  const completionRate = total ? Math.round((done / total) * 100) : 0;

  // Filter today tasks (due today)
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
  const todayTasks = fetchedTasks.filter(t => {
    if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return false;
    const d = new Date(t.dueDate);
    return d >= todayStart && d <= todayEnd;
  }).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  let todayHtml = todayTasks.length
    ? todayTasks.map(t => {
        const sub = t.subjectId ? fetchedSubjects.find(s => s.id === t.subjectId) : null;
        return miniListItem(
          t.title,
          `${new Date(t.dueDate).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}${sub ? ' · ' + sub.name : ''}`,
          t.priority === 'URGENT' ? 'bg-red-500' : 'bg-amber-500'
        );
      }).join('')
    : '<li class="text-sm text-slate-500 py-4 text-center">Không có việc deadline hôm nay.</li>';

  // Merge Deadlines (Tasks due in 7 days + CalendarEvents with type DEADLINE)
  const mergedDeadlines = [];
  const weekLimit = new Date(now.getTime() + 7 * 86400000);

  fetchedTasks.forEach(t => {
    if (!t.dueDate || t.status === 'DONE' || t.status === 'CANCELLED') return;
    const d = new Date(t.dueDate);
    if (d >= now && d <= weekLimit) {
      const sub = t.subjectId ? fetchedSubjects.find(s => s.id === t.subjectId) : null;
      mergedDeadlines.push({
        title: t.title,
        dueDate: t.dueDate,
        subtitle: sub ? sub.name : 'Công việc',
        isTask: true,
        priority: t.priority
      });
    }
  });

  upcomingDeadlines.forEach(d => {
    const start = new Date(d.startAt);
    if (start >= now && start <= weekLimit) {
      mergedDeadlines.push({
        title: d.title,
        dueDate: d.startAt,
        subtitle: d.location || 'Google Calendar',
        isTask: false,
        priority: 'MEDIUM'
      });
    }
  });

  mergedDeadlines.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
  const displayedDeadlines = mergedDeadlines.slice(0, 4);

  let deadlineHtml = displayedDeadlines.length
    ? displayedDeadlines.map(d => {
        const dateObj = new Date(d.dueDate);
        const days = Math.ceil((dateObj - now) / 86400000);
        return miniListItem(
          d.title,
          `${days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : days + ' ngày nữa'} · ${d.subtitle}`,
          d.priority === 'URGENT' ? 'bg-red-500' : 'bg-amber-500'
        );
      }).join('')
    : '<li class="text-sm text-slate-500 py-4 text-center">Không có deadline trong 7 ngày tới.</li>';

  // Buổi học gần nhất (lấy từ CalendarEvent CLASS)
  let classHtml = '';
  if (nextClass) {
    const start = new Date(nextClass.startAt);
    const dateStr = start.toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
    const timeStr = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    classHtml = `<li class="py-2">
      <div class="flex items-center gap-3 p-3 rounded-lg bg-blue-50 border border-blue-100">
        <span class="w-10 h-10 rounded-lg text-white flex items-center justify-center text-lg shrink-0 bg-blue-600">📘</span>
        <div class="min-w-0">
          <p class="font-medium text-sm text-slate-800 truncate">${escapeHtml(nextClass.title)}</p>
          <p class="text-xs text-slate-600 mt-0.5">${dateStr} · ${timeStr}</p>
          <p class="text-xs text-slate-500 truncate">${escapeHtml(nextClass.location || '—')}</p>
        </div>
      </div>
    </li>`;
  } else {
    classHtml = '<li class="text-sm text-slate-500 py-4 text-center">Chưa có lịch học sắp tới.</li>';
  }

  // Lịch thi sắp tới (lấy từ CalendarEvent EXAM)
  let examsHtml = '';
  const displayExams = upcomingExams.slice(0, 3);
  if (displayExams.length) {
    examsHtml = displayExams.map(ex => {
      const dateStr = new Date(ex.startAt).toLocaleDateString('vi-VN', { dateStyle: 'short' });
      return `<div class="flex items-center gap-3 p-2.5 rounded-lg border border-red-100 bg-red-50/50 text-xs">
        <span class="text-lg">📝</span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold text-slate-800 truncate">${escapeHtml(ex.title)}</p>
          <p class="text-slate-500 mt-0.5">${dateStr} ${ex.location ? '· 📍 ' + escapeHtml(ex.location) : ''}</p>
        </div>
      </div>`;
    }).join('');
  } else {
    examsHtml = '<p class="text-xs text-slate-400 py-2">Không có lịch thi nào sắp tới.</p>';
  }

  // Render main screen
  main.innerHTML = `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold text-slate-900 md:hidden">Tổng quan</h2>
          <p class="text-slate-500 text-sm mt-1">Xin chào, <strong class="text-slate-700">${escapeHtml(Auth.user()?.fullName || '')}</strong> 👋</p>
        </div>
        <button onclick="initDashboard()" class="p-2 border border-slate-200 bg-white hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-600 flex items-center gap-1 shadow-sm transition">
          🔄 Đồng bộ
        </button>
      </div>

      <!-- Live-status panels -->
      <div class="grid md:grid-cols-3 gap-4">
        ${panelBox('Việc hôm nay', '📌', todayHtml, 'tasks.html', 'Chi tiết')}
        ${panelBox('Deadline sắp tới', '⏰', deadlineHtml, 'tasks.html', 'Tất cả')}
        ${panelBox('Buổi học gần nhất', '📘', classHtml, 'schedule.html', 'Lịch biểu')}
      </div>

      <!-- Stats figures -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        ${statCard('Tổng việc', total, 'bg-slate-50 border-slate-200 hover-card')}
        ${statCard('Hoàn thành', done, 'bg-green-50 border-green-200 text-green-800 hover-card')}
        ${statCard('Đang làm', inProgress, 'bg-sky-50 border-sky-200 text-sky-800 hover-card')}
        ${statCard('Quá hạn', overdue, 'bg-red-50 border-red-200 text-red-800 hover-card')}
      </div>

      <!-- Semester completion bar -->
      <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div class="flex items-center justify-between mb-3">
          <h3 class="font-semibold text-slate-800">Tiến độ công việc học tập</h3>
          <span class="text-2xl font-bold text-blue-600">${completionRate}%</span>
        </div>
        <div class="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
          <div class="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full transition-all" style="width:${completionRate}%"></div>
        </div>
      </div>

      <!-- Subject progress & exams overview -->
      <div class="grid lg:grid-cols-2 gap-6">
        <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 class="font-semibold text-slate-800 mb-4 flex items-center gap-1.5">
            <span>📚</span> Tiến trình theo môn học
          </h3>
          <div class="space-y-3">
            ${bySubject.length ? bySubject.map(subjectProgress).join('') : '<p class="text-sm text-slate-500">Chưa có môn học.</p>'}
          </div>
        </div>
        
        <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 class="font-semibold text-slate-800 mb-4 flex items-center gap-1.5">
              <span>📅</span> Lịch thi sắp tới
            </h3>
            <div class="space-y-2">
              ${examsHtml}
            </div>
          </div>
          
          <div class="border-t border-slate-100 pt-4 mt-4">
            <h4 class="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Truy cập nhanh</h4>
            <div class="grid grid-cols-2 gap-2">
              <a href="tasks.html" class="hover-card p-3 rounded-lg border border-slate-200 text-xs font-semibold text-center text-slate-700 bg-slate-50">+ Thêm việc</a>
              <a href="subjects.html" class="hover-card p-3 rounded-lg border border-slate-200 text-xs font-semibold text-center text-slate-700 bg-slate-50">+ Thêm môn</a>
              <a href="schedule.html" class="hover-card p-3 rounded-lg border border-slate-200 text-xs font-semibold text-center text-slate-700 bg-slate-50">Lịch biểu</a>
              <a href="profile.html" class="hover-card p-3 rounded-lg border border-slate-200 text-xs font-semibold text-center text-slate-700 bg-slate-50">Hồ sơ cá nhân</a>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// Init dashboard on page load
if (Auth.getUser()?.role === 'STUDENT') {
  initDashboard();
}
