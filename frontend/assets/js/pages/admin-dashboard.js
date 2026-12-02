'use strict';

if (Auth.getUser()?.role === 'ADMIN') {
  initAppLayout('admin-dashboard');
  setPageTitle('Quản trị hệ thống');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let usersList = [];
let auditLogs = [];
let sysStats = { totalUsers: 0, activeStudents: 0, activeAdmins: 0, totalTasks: 0 };
let currentQuery = '';

// Load admin dashboard data
async function loadData() {
  const main = document.getElementById('main-content');
  main.innerHTML = `
    <div class="flex items-center justify-center py-12">
      <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      <span class="ml-3 text-slate-500 font-medium">Đang tải dữ liệu...</span>
    </div>
  `;

  try {
    if (APP_CONFIG.USE_MOCK) {
      // Mock data handling
      const db = Store.load();
      const mockUsers = db.users || [];
      usersList = mockUsers.map(u => ({ ...u, passwordHash: undefined }));
      auditLogs = db.adminAuditLogs || [];
      
      const students = usersList.filter(u => u.role === 'STUDENT');
      const admins = usersList.filter(u => u.role === 'ADMIN');
      sysStats = {
        totalUsers: usersList.length,
        activeStudents: students.filter(s => s.isActive).length,
        activeAdmins: admins.filter(a => a.isActive).length,
        totalTasks: db.tasks ? db.tasks.length : 0
      };
    } else {
      // Real API calls
      const [usersRes, statsRes, logsRes] = await Promise.all([
        Api.admin.listUsers(),
        Api.admin.stats(),
        Api.admin.auditLogs({ limit: 20 })
      ]);
      usersList = usersRes.data?.users || [];
      auditLogs = logsRes.data?.logs || [];
      const students = usersList.filter(u => u.role === 'STUDENT');
      const admins = usersList.filter(u => u.role === 'ADMIN');
      sysStats = {
        totalUsers: statsRes.data?.userCount || usersList.length,
        activeStudents: students.filter(s => s.isActive).length,
        activeAdmins: admins.filter(a => a.isActive).length,
        totalTasks: statsRes.data?.taskCount || 0
      };
    }

    renderDashboard();
  } catch (error) {
    console.error(error);
    main.innerHTML = `
      <div class="bg-red-50 border border-red-200 rounded-xl p-6 text-center text-red-800 max-w-lg mx-auto mt-8">
        <span class="text-3xl">⚠️</span>
        <h3 class="text-lg font-semibold mt-3">Lỗi tải dữ liệu</h3>
        <p class="text-sm text-red-600 mt-1">${escapeHtml(error.message || 'Không thể kết nối đến máy chủ.')}</p>
        <button onclick="loadData()" class="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition">Thử lại</button>
      </div>
    `;
  }
}

function renderDashboard() {
  const main = document.getElementById('main-content');
  
  // Dynamic harmonious colors for stat cards
  const statsHtml = `
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
        <div>
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tổng người dùng</p>
          <h4 class="text-3xl font-bold text-slate-800 mt-1">${sysStats.totalUsers}</h4>
        </div>
        <div class="w-12 h-12 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center text-2xl font-bold">👥</div>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
        <div>
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Sinh viên hoạt động</p>
          <h4 class="text-3xl font-bold text-green-600 mt-1">${sysStats.activeStudents}</h4>
        </div>
        <div class="w-12 h-12 rounded-lg bg-green-50 text-green-600 flex items-center justify-center text-2xl font-bold">🎓</div>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
        <div>
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Quản trị viên</p>
          <h4 class="text-3xl font-bold text-amber-600 mt-1">${sysStats.activeAdmins}</h4>
        </div>
        <div class="w-12 h-12 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center text-2xl font-bold">🛡️</div>
      </div>
      <div class="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
        <div>
          <p class="text-xs font-semibold text-slate-500 uppercase tracking-wide">Tổng công việc</p>
          <h4 class="text-3xl font-bold text-indigo-600 mt-1">${sysStats.totalTasks}</h4>
        </div>
        <div class="w-12 h-12 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center text-2xl font-bold">📝</div>
      </div>
    </div>
  `;

  // Search & Filter header
  const tableHeaderHtml = `
    <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 class="font-bold text-slate-800 text-lg">Danh sách người dùng</h3>
          <p class="text-slate-500 text-xs mt-0.5">Quản lý kích hoạt và phân quyền tài khoản</p>
        </div>
        <div class="relative w-full sm:w-64">
          <span class="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-400 pointer-events-none">🔍</span>
          <input type="text" id="user-search" oninput="handleSearch(this.value)" value="${escapeHtml(currentQuery)}"
            class="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" 
            placeholder="Tìm kiếm họ tên, email..." />
        </div>
      </div>
      
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <th class="py-3.5 px-6">Họ và tên</th>
              <th class="py-3.5 px-6">Mã sinh viên</th>
              <th class="py-3.5 px-6">Email</th>
              <th class="py-3.5 px-6">Vai trò</th>
              <th class="py-3.5 px-6">Trạng thái</th>
              <th class="py-3.5 px-6 text-center">Thao tác</th>
            </tr>
          </thead>
          <tbody id="users-tbody" class="divide-y divide-slate-100 text-sm text-slate-700">
            ${renderTableRows(usersList)}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const auditHtml = renderAuditLogs();

  main.innerHTML = `
    <div class="space-y-6">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold text-slate-900 md:hidden">Quản trị hệ thống</h2>
          <p class="text-slate-500 text-sm mt-1">Hệ thống quản lý tài khoản và thống kê tổng quan</p>
        </div>
        <button onclick="loadData()" class="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-sm font-medium text-slate-700 shadow-sm transition flex items-center gap-1.5">
          <span>🔄</span> Tải lại
        </button>
      </div>
      ${statsHtml}
      ${tableHeaderHtml}
      ${auditHtml}
    </div>
  `;
}

function renderAuditLogs() {
  const rows = auditLogs.slice(0, 20).map(log => {
    const isLock = log.action === 'LOCK_USER';
    const label = isLock ? 'Khóa tài khoản' : 'Mở khóa tài khoản';
    const badgeClass = isLock
      ? 'bg-red-50 text-red-700 border-red-100'
      : 'bg-green-50 text-green-700 border-green-100';
    const when = log.createdAt
      ? new Date(log.createdAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
      : '—';
    return `
      <li class="py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 border-b border-slate-100 last:border-0">
        <span class="px-2 py-1 rounded-lg border text-xs font-semibold w-fit ${badgeClass}">${label}</span>
        <div class="flex-1 min-w-0 text-sm text-slate-600">
          <span class="font-semibold text-slate-800">${escapeHtml(log.actorName || log.actorEmail || 'Admin')}</span>
          <span> → </span>
          <span class="font-semibold text-slate-800">${escapeHtml(log.targetName || log.targetEmail || 'Người dùng')}</span>
          <span class="text-xs text-slate-400">(${escapeHtml(log.targetRole || '')})</span>
        </div>
        <span class="text-xs text-slate-400 shrink-0">${when}</span>
      </li>
    `;
  }).join('');

  return `
    <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div class="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div>
          <h3 class="font-bold text-slate-800 text-lg">Nhật ký quản trị</h3>
          <p class="text-slate-500 text-xs mt-0.5">Theo dõi các thao tác khóa và mở khóa tài khoản</p>
        </div>
        <span class="text-xs font-semibold text-slate-400">${auditLogs.length} mục</span>
      </div>
      <ul class="px-5">
        ${rows || '<li class="py-8 text-center text-sm text-slate-400">Chưa có thao tác quản trị nào.</li>'}
      </ul>
    </div>
  `;
}

function renderTableRows(users) {
  const filtered = users.filter(u => {
    const q = currentQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.fullName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.studentCode || '').toLowerCase().includes(q)
    );
  });

  if (!filtered.length) {
    return `
      <tr>
        <td colspan="6" class="py-12 text-center text-slate-400">
          <span class="text-3xl block mb-2">📭</span>
          Không tìm thấy người dùng nào phù hợp.
        </td>
      </tr>
    `;
  }

  const currentUser = Auth.getUser();

  return filtered.map(u => {
    const isSelf = u.id === currentUser?.id;
    const roleBadge = u.role === 'ADMIN'
      ? '<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800 border border-amber-200">ADMIN</span>'
      : '<span class="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-100 text-blue-800 border border-blue-200">STUDENT</span>';

    const statusBadge = u.isActive
      ? '<span class="inline-flex items-center gap-1 text-green-700 font-medium text-xs"><span class="w-1.5 h-1.5 rounded-full bg-green-500"></span>Hoạt động</span>'
      : '<span class="inline-flex items-center gap-1 text-slate-400 font-medium text-xs"><span class="w-1.5 h-1.5 rounded-full bg-slate-400"></span>Bị khóa</span>';

    // Disable locking self
    const actionBtn = isSelf
      ? '<span class="text-xs text-slate-400 italic">Bản thân</span>'
      : u.isActive
        ? `<button onclick="toggleUserStatus('${u.id}', false)" 
             class="px-3 py-1 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg text-xs font-semibold transition border border-red-100">
             Khóa tài khoản
           </button>`
        : `<button onclick="toggleUserStatus('${u.id}', true)" 
             class="px-3 py-1 bg-green-50 text-green-600 hover:bg-green-100 rounded-lg text-xs font-semibold transition border border-green-100">
             Mở khóa
           </button>`;

    return `
      <tr class="hover:bg-slate-50/50 transition-colors">
        <td class="py-3.5 px-6 font-semibold text-slate-900">${escapeHtml(u.fullName)}</td>
        <td class="py-3.5 px-6 text-slate-500">${escapeHtml(u.studentCode || '—')}</td>
        <td class="py-3.5 px-6 text-slate-600">${escapeHtml(u.email)}</td>
        <td class="py-3.5 px-6">${roleBadge}</td>
        <td class="py-3.5 px-6">${statusBadge}</td>
        <td class="py-3.5 px-6 text-center">${actionBtn}</td>
      </tr>
    `;
  }).join('');
}

function handleSearch(val) {
  currentQuery = val;
  const tbody = document.getElementById('users-tbody');
  if (tbody) {
    tbody.innerHTML = renderTableRows(usersList);
  }
}

async function toggleUserStatus(id, newStatus) {
  const confirmMsg = newStatus 
    ? 'Bạn có chắc muốn mở khóa tài khoản này không?' 
    : 'Bạn có chắc chắn muốn khóa tài khoản này? Người dùng sẽ bị đăng xuất và chặn truy cập ngay lập tức.';
  
  if (!confirm(confirmMsg)) return;

  try {
    let auditLog = null;
    if (APP_CONFIG.USE_MOCK) {
      // Mock logic
      const db = Store.load();
      const idx = db.users.findIndex(u => u.id === id);
      if (idx >= 0) {
        const actor = Auth.getUser();
        const target = db.users[idx];
        db.users[idx].isActive = newStatus;
        auditLog = {
          id: uid(),
          actorId: actor?.id || '',
          actorEmail: actor?.email || '',
          actorName: actor?.fullName || actor?.email || 'Admin',
          targetUserId: target.id,
          targetEmail: target.email,
          targetName: target.fullName || target.email,
          targetRole: target.role,
          action: newStatus ? 'UNLOCK_USER' : 'LOCK_USER',
          createdAt: new Date().toISOString()
        };
        db.adminAuditLogs = [auditLog, ...(db.adminAuditLogs || [])].slice(0, 100);
        Store.save(db);
      }
    } else {
      // Real API call
      const res = await Api.admin.setStatus(id, newStatus);
      auditLog = res.data?.auditLog || null;
    }

    // Dynamic UI update without reloading whole page
    const user = usersList.find(u => u.id === id);
    if (user) {
      user.isActive = newStatus;
      if (newStatus) {
        sysStats.activeStudents = sysStats.activeStudents + (user.role === 'STUDENT' ? 1 : 0);
        sysStats.activeAdmins = sysStats.activeAdmins + (user.role === 'ADMIN' ? 1 : 0);
      } else {
        sysStats.activeStudents = sysStats.activeStudents - (user.role === 'STUDENT' ? 1 : 0);
        sysStats.activeAdmins = sysStats.activeAdmins - (user.role === 'ADMIN' ? 1 : 0);
      }
    }
    if (auditLog) {
      auditLogs = [auditLog, ...auditLogs].slice(0, 20);
    }

    renderDashboard();
    
    // Add micro-animation message box
    showNotification(`Đã ${newStatus ? 'mở khóa' : 'khóa'} tài khoản thành công!`, 'success');

  } catch (error) {
    console.error(error);
    alert(error.message || 'Không thể thay đổi trạng thái tài khoản.');
  }
}

// Simple toast notification helper
function showNotification(message, type = 'success') {
  const container = document.createElement('div');
  container.className = `fixed bottom-20 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-sm font-semibold transition-all duration-300 transform translate-y-4 opacity-0 flex items-center gap-2
    ${type === 'success' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'}`;
  
  container.innerHTML = `
    <span>${type === 'success' ? '✅' : '⚠️'}</span>
    <span>${escapeHtml(message)}</span>
  `;
  document.body.appendChild(container);
  
  // Trigger entry animation
  setTimeout(() => {
    container.classList.remove('translate-y-4', 'opacity-0');
  }, 10);
  
  // Remove after 3 seconds
  setTimeout(() => {
    container.classList.add('translate-y-4', 'opacity-0');
    setTimeout(() => container.remove(), 300);
  }, 3000);
}

// Initial load
if (Auth.getUser()?.role === 'ADMIN') {
  loadData();
}
