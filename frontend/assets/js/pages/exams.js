'use strict';

if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('exams');
  setPageTitle('Lịch thi');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let fetchedExams = [];      // CalendarEvents loại EXAM (xem + sửa/xóa)
let fetchedSubjects = [];   // Danh sách môn học (để gắn môn)
let editingExamId = null;

/* ══════════════════════════════════════════
   DATA FETCH
   ══════════════════════════════════════════ */

async function fetchExamsData() {
  if (APP_CONFIG.USE_MOCK) {
    fetchedSubjects = Store.forUser('subjects');
    fetchedExams = Store.forUser('exams').map(ex => {
      const sub = Store.getSubject(ex.subjectId);
      return {
        id: ex.id,
        title: sub ? sub.name : (ex.title || 'Lịch thi'),
        startAt: ex.examDate,
        endAt: ex.endAt || new Date(new Date(ex.examDate).getTime() + 5400000).toISOString(),
        location: ex.room || '',
        description: ex.note || '',
        eventType: 'EXAM',
        source: 'MANUAL',
        subjectId: ex.subjectId || null,
        _rawExam: ex,
      };
    });
  } else {
    try {
      const [examRes, subRes] = await Promise.all([
        Api.calendarEvents.list({ eventType: 'EXAM' }),
        Api.subjects.list(),
      ]);
      fetchedExams = Array.isArray(examRes.data) ? examRes.data : (examRes.data || []);
      fetchedSubjects = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || []);
    } catch (error) {
      console.error(error);
      document.getElementById('main-content').innerHTML =
        `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl">Lỗi tải dữ liệu lịch thi.</div>`;
    }
  }
}

/* ══════════════════════════════════════════
   RENDER
   ══════════════════════════════════════════ */

function examDateValue(ex) {
  const date = new Date(ex.startAt);
  return Number.isNaN(date.getTime()) ? null : date;
}

function compareExamDates(a, b, todayStart, filterTime) {
  const da = examDateValue(a);
  const db = examDateValue(b);
  if (!da && !db) return 0;
  if (!da) return 1;
  if (!db) return -1;

  const aPast = da < todayStart;
  const bPast = db < todayStart;

  if (filterTime === 'past') return db - da;
  if (filterTime === 'upcoming') return da - db;

  if (aPast !== bPast) return aPast ? 1 : -1;
  return aPast ? db - da : da - db;
}

function render() {
  const now = new Date();
  const filterSubject = document.getElementById('filter-exam-subject')?.value || '';
  const filterTime    = document.getElementById('filter-exam-time')?.value   || 'upcoming';

  let list = [...fetchedExams];

  // Lọc theo môn học
  if (filterSubject) list = list.filter(ex => ex.subjectId === filterSubject);

  // Lọc theo thời gian
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (filterTime === 'upcoming') {
    list = list.filter(ex => {
      const date = examDateValue(ex);
      return date && date >= todayStart;
    });
  } else if (filterTime === 'past') {
    list = list.filter(ex => {
      const date = examDateValue(ex);
      return date && date < todayStart;
    });
  }

  // Sắp xếp
  list.sort((a, b) => compareExamDates(a, b, todayStart, filterTime));

  // HTML
  const listHtml = list.length
    ? list.map(ex => renderExamCard(ex, now)).join('')
    : `<div class="text-center bg-slate-50 rounded-xl border border-slate-200 py-16">
        <p class="text-4xl mb-4">${filterTime === 'past' ? '📖' : '🎉'}</p>
        <p class="text-slate-500 font-medium">${filterTime === 'past' ? 'Chưa có lịch thi nào trong quá khứ.' : 'Không có lịch thi sắp tới.'}</p>
        <p class="text-xs text-slate-400 mt-1">Bấm <strong>+ Thêm lịch thi</strong> để thêm mới, hoặc đồng bộ từ Google Calendar.</p>
       </div>`;

  document.getElementById('exam-list').innerHTML = listHtml;

  // Cập nhật đếm badge
  const upcomingCount = fetchedExams.filter(ex => {
    const date = examDateValue(ex);
    return date && date >= todayStart;
  }).length;
  const badge = document.getElementById('exam-upcoming-badge');
  if (badge) badge.textContent = upcomingCount;

  // Cập nhật options môn học trong filter
  const subSel = document.getElementById('filter-exam-subject');
  if (subSel) {
    const current = subSel.value;
    subSel.innerHTML = `<option value="">Tất cả môn</option>` +
      fetchedSubjects.map(s => `<option value="${s.id}" ${current === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('');
  }

  // Xử lý Deep Linking (Focus)
  const params = new URLSearchParams(window.location.search);
  const focusId = params.get('focus');
  if (focusId) {
    setTimeout(() => {
      const el = document.getElementById('exam-' + focusId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('ring-2', 'ring-blue-500', 'bg-blue-50/50', 'transition-all', 'duration-500');
        setTimeout(() => el.classList.remove('ring-2', 'ring-blue-500', 'bg-blue-50/50'), 3000);
        
        window.history.replaceState({}, document.title, window.location.pathname);
      } else {
        // Có thể sự kiện nằm ở tab quá khứ, thử chuyển tab nếu đang ở upcoming
        const filterEl = document.getElementById('filter-exam-time');
        if (filterEl && filterEl.value === 'upcoming') {
          filterEl.value = 'past';
          filterEl.dispatchEvent(new Event('change'));
        }
      }
    }, 100);
  }
}

function renderExamCard(ex, now) {
  const start = new Date(ex.startAt);
  const days  = Math.ceil((start - now) / 86400000);
  const isPast = start < new Date(now.getFullYear(), now.getMonth(), now.getDate());

  let badge = '';
  if (isPast) {
    badge = `<span class="px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-bold uppercase tracking-wider">Đã qua</span>`;
  } else if (days === 0) {
    badge = `<span class="px-2 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold uppercase tracking-wider animate-pulse">Hôm nay</span>`;
  } else if (days === 1) {
    badge = `<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-700 text-[10px] font-bold uppercase tracking-wider">Ngày mai</span>`;
  } else if (days <= 7) {
    badge = `<span class="px-2 py-0.5 rounded bg-orange-100 text-orange-700 text-[10px] font-bold uppercase tracking-wider">${days} ngày nữa</span>`;
  } else {
    badge = `<span class="px-2 py-0.5 rounded bg-blue-100 text-blue-700 text-[10px] font-bold uppercase tracking-wider">${days} ngày nữa</span>`;
  }

  // Gắn tên môn học nếu có
  const sub = ex.subjectId ? fetchedSubjects.find(s => s.id === ex.subjectId) : null;
  const subTag = sub
    ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold" style="background:${sub.color}22;color:${sub.color}">${escapeHtml(sub.name)}</span>`
    : '';

  const isManual = ex.source === 'MANUAL' || APP_CONFIG.USE_MOCK;
  const dateText = start.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const timeText = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

  return `<article id="exam-${ex.id}" class="bg-white rounded-xl border ${isPast ? 'border-slate-200 opacity-60' : 'border-red-100'} p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:shadow-md transition-shadow group">
    <div class="w-20 h-20 rounded-2xl ${isPast ? 'bg-slate-50 border-slate-200 text-slate-400' : 'bg-red-50 border-red-100 text-red-600'} border flex flex-col items-center justify-center shrink-0">
      <span class="text-[11px] font-bold uppercase tracking-wider opacity-80">${start.toLocaleString('vi-VN', { month: 'short' })}</span>
      <span class="text-2xl font-black leading-none mt-1">${start.getDate()}</span>
      <span class="text-[11px] font-bold leading-none mt-1 opacity-75">${start.getFullYear()}</span>
    </div>
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-2 mb-1 flex-wrap">
        <h3 class="font-bold text-slate-800 text-base truncate" title="${escapeHtml(ex.title)}">${escapeHtml(ex.title)}</h3>
        ${badge}
        ${subTag}
        ${ex.source === 'GOOGLE_ICS' ? '<span class="text-[10px] text-slate-400 italic">Google Cal</span>' : ''}
      </div>
      <p class="text-sm font-semibold ${isPast ? 'text-slate-400' : 'text-red-600'}">🕒 ${dateText} - ${timeText}</p>
      <div class="text-sm text-slate-500 mt-1.5 space-y-0.5">
        ${ex.location ? `<p class="flex items-center gap-1.5">📍 <span>Phòng: <strong class="text-slate-700">${escapeHtml(ex.location)}</strong></span></p>` : ''}
        ${ex.description ? `<p class="text-xs text-slate-400 line-clamp-1">📋 ${escapeHtml(ex.description)}</p>` : ''}
      </div>
    </div>
    <div class="flex items-center gap-2 shrink-0 flex-wrap sm:flex-col sm:items-end">
      ${isManual ? `
        <button data-edit-exam="${ex.id}"
          class="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 transition">
          ✏️ Sửa
        </button>
        <button data-del-exam="${ex.id}"
          class="px-3 py-1.5 text-xs font-semibold text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition">
          🗑 Xóa
        </button>
      ` : `
        <span class="text-xs text-slate-400 italic">Từ lịch</span>
      `}
    </div>
  </article>`;
}

/* ══════════════════════════════════════════
   MODAL THÊM / SỬA LỊCH THI
   ══════════════════════════════════════════ */

function openExamModal(id) {
  editingExamId = id || null;
  const form = document.getElementById('exam-form');
  form.reset();

  // Cập nhật options môn học trong modal
  const subSel = document.getElementById('exam-subjectId');
  subSel.innerHTML = `<option value="">— Không gắn môn —</option>` +
    fetchedSubjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

  document.getElementById('exam-modal-title').textContent = id ? 'Sửa lịch thi' : 'Thêm lịch thi';

  if (id) {
    const ex = fetchedExams.find(x => x.id === id);
    if (ex) {
      form.title.value = ex.title;
      form.location.value = ex.location || '';
      form.description.value = ex.description || '';
      if (ex.subjectId) form.subjectId.value = ex.subjectId;
      if (ex.startAt) {
        // Chuyển ISO sang datetime-local
        const d = new Date(ex.startAt);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        form.startAt.value = d.toISOString().slice(0, 16);
      }
      if (ex.endAt) {
        const d = new Date(ex.endAt);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        form.endAt.value = d.toISOString().slice(0, 16);
      }
    }
  }
  openModal('exam-modal');
}

async function saveExam(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const startAt = fd.get('startAt') || '';
  const endAtRaw = fd.get('endAt') || '';
  const endAt = endAtRaw
    ? new Date(endAtRaw).toISOString()
    : startAt
    ? new Date(new Date(startAt).getTime() + 5400000).toISOString()
    : null;

  const payload = {
    title:       fd.get('title').trim(),
    location:    fd.get('location').trim() || null,
    description: fd.get('description').trim() || null,
    subjectId:   fd.get('subjectId') || null,
    startAt:     startAt ? new Date(startAt).toISOString() : null,
    endAt,
    eventType:   'EXAM',
    isAllDay:    false,
  };

  if (!payload.startAt) { showToast('Vui lòng chọn ngày thi', 'error'); return; }

  const btn = e.target.querySelector('button[type="submit"]');
  btn.disabled = true;
  btn.textContent = 'Đang lưu...';

  try {
    if (APP_CONFIG.USE_MOCK) {
      const id = editingExamId || uid();
      Store.upsert('exams', {
        id,
        userId: Store.currentUserId(),
        subjectId: payload.subjectId,
        title: payload.title,
        examDate: payload.startAt,
        endAt: payload.endAt,
        room: payload.location || '',
        note: payload.description || '',
      });
    } else {
      if (editingExamId) {
        await Api.calendarEvents.update(editingExamId, payload);
      } else {
        await Api.calendarEvents.create(payload);
      }
    }
    closeModal('exam-modal');
    showToast(editingExamId ? 'Đã cập nhật lịch thi ✓' : 'Đã thêm lịch thi ✓');
    editingExamId = null;
    await initExamsPage();
  } catch (err) {
    showToast(err.message || 'Lỗi khi lưu', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Lưu';
  }
}

/* ══════════════════════════════════════════
   MOUNT HTML
   ══════════════════════════════════════════ */

document.getElementById('main-content').innerHTML = `
<div class="space-y-4">

  <!-- Toolbar -->
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div>
      <h2 class="text-2xl font-bold text-slate-900 md:hidden">Lịch thi</h2>
      <p class="text-slate-500 text-sm mt-0.5">Quản lý toàn bộ lịch thi theo môn học</p>
    </div>
    <button id="btn-add-exam"
      class="flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-sm font-semibold rounded-lg hover:bg-red-700 transition shadow-sm shadow-red-600/10 ml-auto">
      + Thêm lịch thi
    </button>
  </div>

  <!-- Bộ lọc -->
  <div class="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row gap-3">
    <select id="filter-exam-time" class="px-3 py-2 border border-slate-300 rounded-lg text-sm flex-1">
      <option value="upcoming">📅 Sắp tới</option>
      <option value="past">📖 Đã qua</option>
      <option value="all">🗂 Tất cả</option>
    </select>
    <select id="filter-exam-subject" class="px-3 py-2 border border-slate-300 rounded-lg text-sm flex-1">
      <option value="">Tất cả môn</option>
    </select>
    <span class="flex items-center gap-1.5 text-sm font-medium text-slate-600 whitespace-nowrap">
      📝 Sắp tới: <strong id="exam-upcoming-badge" class="text-red-600">0</strong>
    </span>
  </div>

  <!-- Danh sách lịch thi -->
  <div id="exam-list" class="space-y-3"></div>

</div>

<!-- ══ MODAL THÊM / SỬA LỊCH THI ══ -->
<div id="exam-modal" class="hidden fixed inset-0 z-50 modal-backdrop items-center justify-center p-4">
  <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
    <div class="flex items-center justify-between mb-4">
      <h3 id="exam-modal-title" class="text-lg font-bold text-slate-800">Thêm lịch thi</h3>
      <button data-close-modal="exam-modal" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    </div>
    <form id="exam-form" class="space-y-4">
      <div>
        <label class="text-sm font-medium text-slate-700">Tên môn thi *</label>
        <input name="title" required placeholder="VD: Toán cao cấp 1, Cơ sở dữ liệu..."
          class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-100 focus:border-red-500 transition" />
      </div>
      <div>
        <label class="text-sm font-medium text-slate-700">Gắn môn học</label>
        <select name="subjectId" id="exam-subjectId"
          class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-100 focus:border-red-500 transition">
          <option value="">— Không gắn môn —</option>
        </select>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="text-sm font-medium text-slate-700">Ngày & giờ thi *</label>
          <input type="datetime-local" name="startAt" required
            class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-100 focus:border-red-500 transition" />
        </div>
        <div>
          <label class="text-sm font-medium text-slate-700">Giờ kết thúc</label>
          <input type="datetime-local" name="endAt"
            class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-100 focus:border-red-500 transition" />
        </div>
      </div>
      <div>
        <label class="text-sm font-medium text-slate-700">Phòng thi / Địa điểm</label>
        <input name="location" placeholder="VD: H1.301, Hội trường A..."
          class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-red-100 focus:border-red-500 transition" />
      </div>
      <div>
        <label class="text-sm font-medium text-slate-700">Ghi chú</label>
        <textarea name="description" rows="2" placeholder="Tài liệu được mang, hình thức thi..."
          class="w-full mt-1.5 px-3 py-2.5 border border-slate-300 rounded-lg resize-none focus:ring-2 focus:ring-red-100 focus:border-red-500 transition"></textarea>
      </div>
      <div class="flex gap-2 pt-1">
        <button type="submit"
          class="flex-1 py-2.5 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition shadow-sm">
          Lưu
        </button>
        <button type="button" data-close-modal="exam-modal"
          class="px-5 border border-slate-300 rounded-xl text-slate-600 hover:bg-slate-50 transition">
          Hủy
        </button>
      </div>
    </form>
  </div>
</div>`;

/* ══════════════════════════════════════════
   EVENT LISTENERS
   ══════════════════════════════════════════ */

// Thêm mới
document.getElementById('btn-add-exam').addEventListener('click', () => openExamModal());

// Submit form
document.getElementById('exam-form').addEventListener('submit', saveExam);

// Bộ lọc
['filter-exam-time', 'filter-exam-subject'].forEach(id => {
  document.getElementById(id)?.addEventListener('change', render);
});

// Sửa / Xóa (event delegation)
document.getElementById('exam-list').addEventListener('click', async (e) => {
  const editBtn = e.target.closest('[data-edit-exam]');
  const delBtn  = e.target.closest('[data-del-exam]');

  if (editBtn) {
    openExamModal(editBtn.dataset.editExam);
    return;
  }

  if (delBtn && confirm('Bạn có chắc muốn xóa lịch thi này không?')) {
    const id = delBtn.dataset.delExam;
    try {
      if (APP_CONFIG.USE_MOCK) {
        Store.remove('exams', id);
      } else {
        await Api.calendarEvents.delete(id);
      }
      showToast('Đã xóa lịch thi ✓');
      await initExamsPage();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa', 'error');
    }
  }
});

// Nút Xem chi tiết (ghi chú) — render lại sau mỗi lần render
document.getElementById('exam-list').addEventListener('click', (e) => {
  const noteBtn = e.target.closest('[data-note-exam]');
  if (noteBtn) {
    const ex = fetchedExams.find(x => x.id === noteBtn.dataset.noteExam);
    if (!ex || !ex.description) return;
    // Hiển thị dùng toast hoặc alert đơn giản (không cần modal thêm)
    alert(`📋 Ghi chú — ${ex.title}\n\n${ex.description}`);
  }
});

/* ══════════════════════════════════════════
   INIT
   ══════════════════════════════════════════ */

async function initExamsPage() {
  document.getElementById('exam-list').innerHTML = `
    <div class="flex items-center justify-center py-12">
      <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-red-600"></div>
      <span class="ml-3 text-slate-500 font-medium">Đang tải lịch thi...</span>
    </div>`;
  await fetchExamsData();
  render();
}

if (Auth.getUser()?.role === 'STUDENT') {
  initExamsPage();
}
