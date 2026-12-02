if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('tasks');
  setPageTitle('Công việc');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let editingId = null;

/* ─────────────────────────────────────────
   Phát hiện task bị nhập nhầm từ Google Calendar
   (dấu hiệu: fromCalendar = true, hoặc tiêu đề chứa từ khóa lịch học)
   ───────────────────────────────────────── */
const SCHEDULE_TITLE_PATTERNS = [
  /học phần/i, /lớp học phần/i, /giảng viên/i, /^gv:/i,
  /introduction to/i, /toán cao cấp/i, /giải tích/i, /đại số/i,
  /lập trình/i, /cơ sở dữ liệu/i, /mạng máy tính/i, /hệ điều hành/i,
  /tiếng anh chuyên/i, /anh văn/i, /kỹ thuật phần mềm/i,
  /triết học/i, /kinh tế vĩ mô/i, /kinh tế vi mô/i,
  /programming/i, /hcmus/i, /vnua/i,
];

function looksLikeSchedule(task) {
  if (task.fromCalendar === true) return true;
  return SCHEDULE_TITLE_PATTERNS.some(re => re.test(task.title || ''));
}

let fetchedTasks = [];
let fetchedSubjects = [];
let activeTab = 'all'; // 'today' | 'week' | 'all'

async function fetchTasksData() {
  const main = document.getElementById('main-content');
  if (APP_CONFIG.USE_MOCK) {
    fetchedSubjects = Store.forUser('subjects');
    fetchedTasks = Store.forUser('tasks');
  } else {
    try {
      const [taskRes, subRes] = await Promise.all([
        Api.tasks.list(),
        Api.subjects.list()
      ]);
      fetchedTasks = Array.isArray(taskRes.data) ? taskRes.data : (taskRes.data?.tasks || []);
      fetchedSubjects = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || []);
    } catch (err) {
      console.error(err);
      main.innerHTML = `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl">Lỗi tải dữ liệu công việc.</div>`;
    }
  }
}

/* ─────────────────────────────────────────
   Xóa tất cả task bị nhập nhầm
   ───────────────────────────────────────── */
async function cleanupScheduleTasks() {
  const toClean = fetchedTasks.filter(looksLikeSchedule);
  if (!toClean.length) { showToast('Không có lịch học nào trong Công việc ✓'); return; }

  if (!confirm(`Xóa ${toClean.length} mục lịch học đã nhập nhầm vào Công việc?\n(Các mục này sẽ bị xóa và cần được nhập lại vào trang Lịch học nếu cần.)`)) return;

  try {
    if (APP_CONFIG.USE_MOCK) {
      toClean.forEach(t => Store.remove('tasks', t.id));
    } else {
      await Promise.all(toClean.map(t => Api.tasks.delete(t.id)));
    }
    showToast(`Đã dọn dẹp ${toClean.length} mục ✓`);
    await initTasksPage();
  } catch (e) {
    showToast('Lỗi khi xóa', 'error');
  }
}

/* ─────────────────────────────────────────
   RENDER
   ───────────────────────────────────────── */

function updateTabStyles() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    const isActive = btn.dataset.tab === activeTab;
    btn.className = `tab-btn px-4 py-2 text-sm font-semibold rounded-lg transition ${
      isActive
        ? 'bg-white text-blue-700 shadow-sm'
        : 'text-slate-500 hover:text-slate-700'
    }`;
  });
}

function taskDueDateValue(task) {
  const date = task.dueDate ? new Date(task.dueDate) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function taskFallbackDateValue(task) {
  const value = task.completedAt || task.updatedAt || task.createdAt || task.dueDate;
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function taskSortGroup(task, now) {
  if (task.status === 'CANCELLED') return 4;
  if (task.status === 'DONE') return 3;

  const due = taskDueDateValue(task);
  if (!due) return 2;
  return due < now ? 0 : 1;
}

function compareDateAsc(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a - b;
}

function compareDateDesc(a, b) {
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return b - a;
}

function compareTasksForView(a, b, now) {
  const da = taskDueDateValue(a);
  const db = taskDueDateValue(b);
  const groupA = taskSortGroup(a, now);
  const groupB = taskSortGroup(b, now);

  if (groupA !== groupB) return groupA - groupB;

  if (groupA === 0) return compareDateDesc(da, db);
  if (groupA === 1) return compareDateAsc(da, db);
  if (groupA === 2) return compareDateDesc(taskFallbackDateValue(a), taskFallbackDateValue(b));
  return compareDateDesc(taskFallbackDateValue(a), taskFallbackDateValue(b)) || compareDateDesc(da, db);
}

function render() {
  const subjects    = fetchedSubjects;
  let   allTasks    = fetchedTasks;
  const dirtyCount  = allTasks.filter(looksLikeSchedule).length;

  // Bộ lọc hiện tại
  const q         = document.getElementById('filter-q')?.value?.toLowerCase() || '';
  const status    = document.getElementById('filter-status')?.value  || '';
  const priority  = document.getElementById('filter-priority')?.value || '';
  const subjectId = document.getElementById('filter-subject')?.value  || '';
  const showAll   = document.getElementById('filter-show-all')?.checked;

  // Mặc định: ẩn task có dấu hiệu lịch học — chỉ hiện task thật
  let tasks = showAll ? allTasks : allTasks.filter(t => !looksLikeSchedule(t));

  if (q)         tasks = tasks.filter(t => t.title.toLowerCase().includes(q));
  if (status)    tasks = tasks.filter(t => t.status    === status);
  if (priority)  tasks = tasks.filter(t => t.priority  === priority);
  if (subjectId) tasks = tasks.filter(t => t.subjectId === subjectId);

  // ── Lọc theo tab thời gian ──
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const weekEnd    = new Date(todayStart.getTime() + 7 * 86400000);

  if (activeTab === 'today') {
    tasks = tasks.filter(t => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      return d >= todayStart && d <= todayEnd;
    });
  } else if (activeTab === 'week') {
    tasks = tasks.filter(t => {
      if (!t.dueDate) return false;
      const d = new Date(t.dueDate);
      return d >= todayStart && d <= weekEnd;
    });
  }

  tasks.sort((a, b) => compareTasksForView(a, b, now));

  // Banner cảnh báo dọn dẹp
  const cleanBanner = document.getElementById('clean-banner');
  if (cleanBanner) {
    if (dirtyCount > 0) {
      cleanBanner.classList.remove('hidden');
      document.getElementById('dirty-count').textContent = dirtyCount;
    } else {
      cleanBanner.classList.add('hidden');
    }
  }

  // Hiển thị đếm kết quả
  const countLabel = document.getElementById('task-count-label');
  if (countLabel) {
    const tabNames = { today: 'hôm nay', week: 'tuần này', all: 'tổng cộng' };
    countLabel.textContent = `${tasks.length} công việc ${tabNames[activeTab] || ''}`;
  }

  // Cập nhật style tab
  updateTabStyles();

  document.getElementById('task-list').innerHTML = tasks.length
    ? tasks.map(renderTaskCard).join('')
    : `<p class="text-center text-slate-400 py-12">
        ${activeTab === 'today'
          ? '✅ Không có công việc nào deadline hôm nay.'
          : activeTab === 'week'
          ? '📅 Không có công việc nào trong tuần này.'
          : showAll ? 'Không có công việc nào.' : 'Chưa có công việc nào. Bấm <strong>+ Thêm công việc</strong> để bắt đầu.'}
       </p>`;

  // Dropdown môn học
  const sel      = document.getElementById('filter-subject');
  const modalSub = document.getElementById('task-subjectId');
  const opts     = '<option value="">— Không gắn môn —</option>' +
    subjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
  if (sel) {
    const currentSubject = sel.value;
    sel.innerHTML = '<option value="">Tất cả môn</option>' +
      subjects.map(s => `<option value="${s.id}" ${currentSubject === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');
  }
  if (modalSub) modalSub.innerHTML = opts;

  // Xử lý Deep Linking (Focus)
  const params = new URLSearchParams(window.location.search);
  const focusId = params.get('focus');
  if (focusId) {
    setTimeout(() => {
      const el = document.getElementById('task-' + focusId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-blue-500', 'bg-blue-50/50', 'transition-all', 'duration-500');
        setTimeout(() => el.classList.remove('ring-2', 'ring-blue-500', 'bg-blue-50/50'), 3000);
        
        // Xóa tham số khỏi URL để không lặp lại khi render sau
        window.history.replaceState({}, document.title, window.location.pathname);
      } else if (activeTab !== 'all') {
        // Nếu không tìm thấy ở tab hiện tại, chuyển sang tab tất cả và thử lại
        activeTab = 'all';
        render();
      }
    }, 100);
  }
}

function renderTaskCard(t) {
  const sub = t.subjectId ? fetchedSubjects.find(s => s.id === t.subjectId) : null;
  const isOverdue = t.dueDate && new Date(t.dueDate) < new Date() && t.status !== 'DONE' && t.status !== 'CANCELLED';

  return `<article id="task-${t.id}" class="bg-white rounded-xl border ${isOverdue ? 'border-red-200 bg-red-50/30' : 'border-slate-200'} p-4 flex flex-col sm:flex-row sm:items-center gap-3 hover:shadow-sm transition">
    <div class="flex-1 min-w-0">
      <div class="flex items-start gap-2">
        <h3 class="font-semibold text-slate-800 leading-snug">${escapeHtml(t.title)}</h3>
        ${isOverdue ? '<span class="shrink-0 text-xs bg-red-100 text-red-600 font-medium px-2 py-0.5 rounded-full">Quá hạn</span>' : ''}
      </div>
      ${t.description ? `<p class="text-sm text-slate-500 mt-1 line-clamp-2">${escapeHtml(t.description)}</p>` : ''}
      <div class="flex flex-wrap gap-2 mt-2 items-center">
        ${badgeStatus(t.status)} ${badgePriority(t.priority)}
        <span class="text-xs text-slate-400">${TASK_TYPE_LABELS[t.type] || t.type}</span>
        ${sub ? subjectTag(sub.name, sub.color) : ''}
        ${t.dueDate ? `<span class="text-xs ${isOverdue ? 'text-red-500 font-medium' : 'text-slate-400'}">📅 ${formatDateTime(t.dueDate)}</span>` : ''}
      </div>
    </div>
    <div class="flex gap-2 shrink-0 flex-wrap">
      <select data-status-id="${t.id}" class="text-sm border border-slate-300 rounded-lg px-2 py-1.5 bg-white">
        ${Object.keys(STATUS_LABELS).map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${STATUS_LABELS[s].label}</option>`).join('')}
      </select>
      <button type="button" data-edit="${t.id}" class="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-50">Sửa</button>
      <button type="button" data-del="${t.id}"  class="px-3 py-1.5 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50">Xóa</button>
    </div>
  </article>`;
}

/* ─────────────────────────────────────────
   HTML LAYOUT
   ───────────────────────────────────────── */

document.getElementById('main-content').innerHTML = `
<div class="space-y-4">

  <!-- Toolbar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <h2 class="text-2xl font-bold text-slate-900 md:hidden">Công việc</h2>
    <div class="flex items-center gap-2 ml-auto flex-wrap">
      <button id="btn-add-task"
        class="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition">
        + Thêm công việc
      </button>
    </div>
  </div>

  <!-- Banner cảnh báo lịch học nhập nhầm -->
  <div id="clean-banner" class="hidden bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3">
    <div class="flex-1">
      <p class="text-sm font-semibold text-amber-800">
        ⚠️ Phát hiện <span id="dirty-count">0</span> mục lịch học đang nằm trong Công việc
      </p>
      <p class="text-xs text-amber-600 mt-0.5">
        Những mục này có vẻ là lịch học từ Google Calendar, không phải công việc thật.
        Hãy vào <a href="schedule.html" class="underline font-semibold">Lịch học</a> để thêm lại đúng chỗ, rồi dọn dẹp ở đây.
      </p>
    </div>
    <button id="btn-cleanup" class="shrink-0 px-4 py-2 text-sm font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg transition whitespace-nowrap">
      🗑 Dọn dẹp ngay
    </button>
  </div>

  <!-- Tabs: Hôm nay / Tuần này / Tất cả -->
  <div class="flex gap-1 bg-slate-100 rounded-xl p-1 w-fit">
    <button data-tab="today"   class="tab-btn px-4 py-2 text-sm font-semibold rounded-lg transition">📌 Hôm nay</button>
    <button data-tab="week"    class="tab-btn px-4 py-2 text-sm font-semibold rounded-lg transition">📅 Tuần này</button>
    <button data-tab="all"     class="tab-btn px-4 py-2 text-sm font-semibold rounded-lg transition">🗂 Tất cả</button>
  </div>

  <!-- Bộ lọc -->
  <div class="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
    <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <input id="filter-q" type="search" placeholder="Tìm tiêu đề..."
        class="px-3 py-2 border border-slate-300 rounded-lg text-sm" />
      <select id="filter-status" class="px-3 py-2 border border-slate-300 rounded-lg text-sm">
        <option value="">Tất cả trạng thái</option>
        ${Object.entries(STATUS_LABELS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
      </select>
      <select id="filter-priority" class="px-3 py-2 border border-slate-300 rounded-lg text-sm">
        <option value="">Tất cả ưu tiên</option>
        ${Object.entries(PRIORITY_LABELS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
      </select>
      <select id="filter-subject" class="px-3 py-2 border border-slate-300 rounded-lg text-sm">
        <option value="">Tất cả môn</option>
      </select>
    </div>
    <label class="flex items-center gap-2 text-sm text-slate-500 cursor-pointer select-none">
      <input type="checkbox" id="filter-show-all" class="w-4 h-4 accent-blue-600" />
      Hiển thị cả lịch học đã nhập nhầm
    </label>
  </div>

  <!-- Đếm kết quả -->
  <p id="task-count-label" class="text-xs text-slate-400 font-medium"></p>

  <!-- Danh sách task -->
  <div id="task-list" class="space-y-3"></div>
</div>

<!-- ══ MODAL THÊM / SỬA CÔNG VIỆC ══ -->
<div id="task-modal" class="hidden fixed inset-0 z-50 modal-backdrop items-center justify-center p-4">
  <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
    <h3 id="modal-title" class="text-lg font-bold text-slate-800 mb-4">Thêm công việc</h3>
    <form id="task-form" class="space-y-3">
      <input type="hidden" name="id" />
      <div>
        <label class="text-sm font-medium text-slate-700">Tiêu đề *</label>
        <input name="title" required class="w-full mt-1 px-3 py-2.5 border rounded-lg" placeholder="VD: Nộp bài tập nhóm..." />
      </div>
      <div>
        <label class="text-sm font-medium text-slate-700">Mô tả</label>
        <textarea name="description" rows="2" class="w-full mt-1 px-3 py-2.5 border rounded-lg resize-none" placeholder="Ghi chú thêm..."></textarea>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-sm font-medium text-slate-700">Loại</label>
          <select name="type" class="w-full mt-1 px-3 py-2.5 border rounded-lg">
            ${Object.entries(TASK_TYPE_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium text-slate-700">Môn học</label>
          <select name="subjectId" id="task-subjectId" class="w-full mt-1 px-3 py-2.5 border rounded-lg"></select>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-sm font-medium text-slate-700">Ưu tiên</label>
          <select name="priority" class="w-full mt-1 px-3 py-2.5 border rounded-lg">
            ${Object.keys(PRIORITY_LABELS).map(k => `<option value="${k}">${PRIORITY_LABELS[k].label}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="text-sm font-medium text-slate-700">Trạng thái</label>
          <select name="status" class="w-full mt-1 px-3 py-2.5 border rounded-lg">
            ${Object.keys(STATUS_LABELS).map(k => `<option value="${k}">${STATUS_LABELS[k].label}</option>`).join('')}
          </select>
        </div>
      </div>
      <div>
        <label class="text-sm font-medium text-slate-700">Deadline</label>
        <input type="datetime-local" name="dueDate" class="w-full mt-1 px-3 py-2.5 border rounded-lg" />
      </div>
      <div class="flex gap-2 pt-2">
        <button type="submit" class="flex-1 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition">Lưu</button>
        <button type="button" data-close-modal="task-modal" class="px-5 border rounded-xl text-slate-600 hover:bg-slate-50">Hủy</button>
      </div>
    </form>
  </div>
</div>`;

/* ─────────────────────────────────────────
   EVENT LISTENERS
   ───────────────────────────────────────── */

// Bộ lọc
['filter-q', 'filter-status', 'filter-priority', 'filter-subject', 'filter-show-all'].forEach(id => {
  document.getElementById(id)?.addEventListener('input', render);
  document.getElementById(id)?.addEventListener('change', render);
});

// Tabs: Hôm nay / Tuần này / Tất cả
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    render();
  });
});

// Thêm mới
document.getElementById('btn-add-task').addEventListener('click', () => openTaskModal());

// Dọn dẹp
document.getElementById('btn-cleanup').addEventListener('click', cleanupScheduleTasks);

// Submit form
document.getElementById('task-form').addEventListener('submit', saveTask);

// Sửa / Xóa
document.getElementById('main-content').addEventListener('click', async (e) => {
  const edit = e.target.closest('[data-edit]');
  const del  = e.target.closest('[data-del]');
  if (edit) openTaskModal(edit.dataset.edit);
  if (del && confirm('Xóa công việc này?')) {
    try {
      if (APP_CONFIG.USE_MOCK) {
        Store.remove('tasks', del.dataset.del);
      } else {
        await Api.tasks.delete(del.dataset.del);
      }
      showToast('Đã xóa');
      await initTasksPage();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa', 'error');
    }
  }
});

// Đổi trạng thái nhanh
document.getElementById('main-content').addEventListener('change', async (e) => {
  const sel = e.target.closest('[data-status-id]');
  if (!sel) return;
  const t = fetchedTasks.find(x => x.id === sel.dataset.statusId);
  if (!t) return;
  
  try {
    const status = sel.value;
    if (APP_CONFIG.USE_MOCK) {
      t.status = status;
      t.completedAt = status === 'DONE' ? new Date().toISOString() : null;
      Store.upsert('tasks', t);
    } else {
      await Api.tasks.update(t.id, { status });
    }
    showToast('Đã cập nhật trạng thái');
    await initTasksPage();
  } catch (err) {
    showToast('Lỗi cập nhật', 'error');
    sel.value = t.status; // Revert
  }
});

function openTaskModal(id) {
  editingId = id;
  const form = document.getElementById('task-form');
  form.reset();
  document.getElementById('modal-title').textContent = id ? 'Sửa công việc' : 'Thêm công việc';
  if (id) {
    const t = fetchedTasks.find(x => x.id === id);
    if (t) {
      form.title.value       = t.title;
      form.description.value = t.description || '';
      form.type.value        = t.type;
      form.subjectId.value   = t.subjectId || '';
      form.priority.value    = t.priority;
      form.status.value      = t.status;
      if (t.dueDate) {
        const d = new Date(t.dueDate);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        form.dueDate.value = d.toISOString().slice(0, 16);
      }
    }
  }
  openModal('task-modal');
}

async function saveTask(e) {
  e.preventDefault();
  const fd       = new FormData(e.target);
  const userId   = Store.currentUserId();
  const due      = fd.get('dueDate');
  
  const payload = {
    subjectId:    fd.get('subjectId') || null,
    title:        fd.get('title'),
    description:  fd.get('description') || '',
    type:         fd.get('type'),
    priority:     fd.get('priority'),
    status:       fd.get('status'),
    dueDate:      due ? new Date(due).toISOString() : null
  };

  try {
    if (APP_CONFIG.USE_MOCK) {
      const id = editingId || uid();
      const existing = fetchedTasks.find(x => x.id === id);
      Store.upsert('tasks', {
        id, userId,
        ...payload,
        completedAt:  payload.status === 'DONE' ? new Date().toISOString() : (existing?.completedAt || null),
        fromCalendar: false,
      });
    } else {
      if (editingId) {
        await Api.tasks.update(editingId, payload);
      } else {
        await Api.tasks.create(payload);
      }
    }
    closeModal('task-modal');
    showToast('Đã lưu công việc ✓');
    editingId = null;
    await initTasksPage();
  } catch (err) {
    showToast(err.message || 'Lỗi khi lưu', 'error');
  }
}

async function initTasksPage() {
  await fetchTasksData();
  render();
}

if (Auth.getUser()?.role === 'STUDENT') {
  initTasksPage();
}
