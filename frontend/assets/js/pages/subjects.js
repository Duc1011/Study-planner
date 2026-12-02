if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('subjects');
  setPageTitle('Môn học');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let editingId = null;

let fetchedSubjects = [];
let fetchedTasks = [];

async function fetchSubjectsData() {
  const main = document.getElementById('main-content');
  if (APP_CONFIG.USE_MOCK) {
    fetchedSubjects = Store.forUser('subjects');
    fetchedTasks = Store.forUser('tasks');
  } else {
    try {
      const [subRes, taskRes] = await Promise.all([
        Api.subjects.list(),
        Api.tasks.list()
      ]);
      fetchedSubjects = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || []);
      fetchedTasks = Array.isArray(taskRes.data) ? taskRes.data : (taskRes.data?.tasks || []);
    } catch (err) {
      console.error(err);
      main.innerHTML = `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl">Lỗi tải dữ liệu môn học.</div>`;
    }
  }
}

function render() {
  const list = fetchedSubjects;
  document.getElementById('subject-grid').innerHTML = list.length
    ? list.map((s) => {
        const taskCount = fetchedTasks.filter((t) => t.subjectId === s.id).length;
        return `<div class="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div class="h-2" style="background:${s.color}"></div>
          <div class="p-4">
            <h3 class="font-semibold text-slate-800">${escapeHtml(s.name)}</h3>
            <p class="text-sm text-slate-500">${escapeHtml(s.code || '—')} · ${escapeHtml(s.semester || '')}</p>
            <p class="text-xs text-slate-400 mt-2">${taskCount} công việc</p>
            <div class="flex gap-2 mt-4">
              <button data-edit="${s.id}" class="text-sm text-blue-600 hover:underline">Sửa</button>
              <button data-del="${s.id}" class="text-sm text-red-600 hover:underline">Xóa</button>
            </div>
          </div>
        </div>`;
      }).join('')
    : '<p class="col-span-full text-center text-slate-500 py-12">Chưa có môn học.</p>';
}

document.getElementById('main-content').innerHTML = `
  <div class="space-y-4">
    <div class="flex justify-between items-center gap-3">
      <h2 class="text-2xl font-bold md:hidden">Môn học</h2>
      <button id="btn-add" class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg">+ Thêm môn</button>
    </div>
    <div id="subject-grid" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  </div>
  <div id="sub-modal" class="hidden fixed inset-0 z-50 modal-backdrop items-center justify-center p-4">
    <div class="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
      <h3 class="text-lg font-semibold" id="sub-modal-title">Thêm môn học</h3>
      <form id="sub-form" class="mt-4 space-y-3">
        <div><label class="text-sm font-medium">Tên môn *</label><input name="name" required class="w-full mt-1 px-3 py-2 border rounded-lg" /></div>
        <div><label class="text-sm font-medium">Mã môn</label><input name="code" class="w-full mt-1 px-3 py-2 border rounded-lg" /></div>
        <div><label class="text-sm font-medium">Học kỳ</label><input name="semester" placeholder="HK2-2025-2026" class="w-full mt-1 px-3 py-2 border rounded-lg" /></div>
        <div><label class="text-sm font-medium">Màu</label><input type="color" name="color" value="#3B82F6" class="w-full h-10 mt-1 rounded cursor-pointer" /></div>
        <div class="flex gap-2"><button type="submit" class="flex-1 py-2 bg-blue-600 text-white rounded-lg">Lưu</button>
        <button type="button" data-close-modal="sub-modal" class="px-4 border rounded-lg">Hủy</button></div>
      </form>
    </div>
  </div>`;

document.getElementById('btn-add').onclick = () => { editingId = null; document.getElementById('sub-form').reset(); document.getElementById('sub-modal-title').textContent = 'Thêm môn học'; openModal('sub-modal'); };

document.getElementById('sub-form').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  
  const payload = {
    name: fd.get('name'), 
    code: fd.get('code') || '', 
    semester: fd.get('semester') || '', 
    color: fd.get('color')
  };

  try {
    if (APP_CONFIG.USE_MOCK) {
      const id = editingId || uid();
      Store.upsert('subjects', { id, userId: Store.currentUserId(), ...payload });
    } else {
      if (editingId) {
        await Api.subjects.update(editingId, payload);
      } else {
        await Api.subjects.create(payload);
      }
    }
    closeModal('sub-modal'); 
    showToast('Đã lưu'); 
    await initSubjectsPage();
  } catch (err) {
    showToast(err.message || 'Lỗi khi lưu', 'error');
  }
};

document.getElementById('main-content').onclick = async (e) => {
  const ed = e.target.closest('[data-edit]'); 
  const del = e.target.closest('[data-del]');
  
  if (ed) {
    editingId = ed.getAttribute('data-edit');
    const s = fetchedSubjects.find((x) => x.id === editingId);
    if (!s) return;
    const f = document.getElementById('sub-form');
    f.name.value = s.name; f.code.value = s.code || ''; f.semester.value = s.semester || ''; f.color.value = s.color;
    document.getElementById('sub-modal-title').textContent = 'Sửa môn học';
    openModal('sub-modal');
  }
  
  if (del && confirm('Xóa môn học này? Các Task gắn với môn này sẽ bị bỏ liên kết môn.')) {
    const sid = del.getAttribute('data-del');
    try {
      if (APP_CONFIG.USE_MOCK) {
        Store.forUser('tasks').filter((t) => t.subjectId === sid).forEach((t) => { t.subjectId = null; Store.upsert('tasks', t); });
        Store.remove('subjects', sid);
        Store.forUser('classSchedules').filter((c) => c.subjectId === sid).forEach((c) => Store.remove('classSchedules', c.id));
        Store.forUser('exams').filter((ex) => ex.subjectId === sid).forEach((ex) => Store.remove('exams', ex.id));
      } else {
        await Api.subjects.delete(sid);
      }
      showToast('Đã xóa'); 
      await initSubjectsPage();
    } catch (err) {
      showToast(err.message || 'Lỗi khi xóa', 'error');
    }
  }
};

async function initSubjectsPage() {
  await fetchSubjectsData();
  render();
}

if (Auth.getUser()?.role === 'STUDENT') {
  initSubjectsPage();
}
