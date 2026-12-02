function initAppLayout(activePage) {
  if (!Auth.requireAuth()) return;

  const user = Auth.user();
  const isInPages = window.location.pathname.includes('/pages/');
  const assetPrefix = isInPages ? '../' : '';
  const pagePrefix = isInPages ? '' : 'pages/';

  const items = user?.role === 'ADMIN'
    ? [
        { href: 'admin-dashboard.html', icon: '🛠️', label: 'Quản trị', id: 'admin-dashboard' },
        { href: 'profile.html', icon: '👤', label: 'Hồ sơ', id: 'profile' },
      ]
    : NAV_ITEMS;

  const navDesktop = items.map(
    (item) => `
    <a href="${pagePrefix}${item.href}"
       class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition
       ${activePage === item.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}">
      <span>${item.icon}</span>
      <span>${item.label}</span>
    </a>`
  ).join('');

  const navMobile = items
    .map(
      (item) => `
    <a href="${pagePrefix}${item.href}"
       class="flex flex-col items-center justify-center flex-1 py-2 text-xs
       ${activePage === item.id ? 'text-blue-600 font-semibold' : 'text-slate-500'}">
      <span class="text-lg">${item.icon}</span>
      <span>${item.label.split(' ')[0]}</span>
    </a>`
    )
    .join('');

  const homeHref = user?.role === 'ADMIN' ? `${pagePrefix}admin-dashboard.html` : `${pagePrefix}dashboard.html`;
  const showNoti = user?.role !== 'ADMIN';

  const shell = `
  <div class="min-h-screen bg-slate-50 flex">
    <aside class="hidden md:flex md:w-64 md:flex-col bg-white border-r border-slate-200 fixed inset-y-0 left-0 z-30">
      <div class="p-5 border-b border-slate-100">
        <a href="${homeHref}">${brandMark('md')}</a>
      </div>
      <nav class="flex-1 p-3 space-y-1 overflow-y-auto">${navDesktop}</nav>
      <div class="p-4 border-t border-slate-100">
        <p class="text-xs text-slate-500 truncate">${escapeHtml(user?.fullName || '')}</p>
        <button type="button" id="btn-logout" class="mt-2 text-sm text-red-600 hover:underline">Đăng xuất</button>
      </div>
    </aside>

    <div class="flex-1 md:ml-64 flex flex-col min-h-screen pb-16 md:pb-0">
      <header class="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200 px-4 md:px-6 py-3 flex items-center justify-between gap-4">
        <a href="${homeHref}" class="md:hidden">${brandMark('sm', false)}</a>
        <h1 id="page-title" class="text-lg font-semibold text-slate-800 hidden md:block"></h1>
        <div class="flex items-center gap-3 ml-auto">
          ${showNoti ? `
          <a href="${pagePrefix}notifications.html" class="relative p-2 rounded-lg hover:bg-slate-100" title="Thông báo">
            <span class="text-xl">🔔</span>
            <span id="nav-noti-badge" class="hidden absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center"></span>
          </a>
          ` : ''}
          <a href="${pagePrefix}profile.html" class="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-sm font-semibold overflow-hidden border border-blue-200">
            ${user?.avatar ? `<img src="${APP_CONFIG.API_ORIGIN || 'http://localhost:3000'}${user.avatar}" class="w-full h-full object-cover" />` : (user?.fullName || 'U').charAt(0).toUpperCase()}
          </a>
        </div>
      </header>

      <main class="flex-1 p-4 md:p-6 max-w-6xl w-full mx-auto" id="main-content"></main>
    </div>

    <nav class="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 flex z-30 safe-bottom">
      ${navMobile}
    </nav>
  </div>`;

  const pageContent = document.getElementById('page-root')?.innerHTML || '';
  document.body.innerHTML = shell;
  const main = document.getElementById('main-content');
  if (main) main.innerHTML = pageContent;

  document.getElementById('btn-logout')?.addEventListener('click', () => Auth.logout());

  // Load Notification Badge Count
  if (showNoti) {
    window.refreshBadge();
  }
}

window.refreshBadge = function() {
  let unreadCount = 0;
  if (window.APP_CONFIG?.USE_MOCK) {
    unreadCount = Store.unreadNotifications();
    window.updateBadge(unreadCount);
  } else {
    Api.notifications.list()
      .then(res => {
        const list = res.data?.notifications || res.data || [];
        unreadCount = list.filter(n => !n.isRead).length;
        window.updateBadge(unreadCount);
      })
      .catch(err => console.error('Failed to load notif count', err));
  }
};

window.updateBadge = function(count) {
  const badge = document.getElementById('nav-noti-badge');
  if (badge) {
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : count;
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
  }
};

function setPageTitle(title) {
  const el = document.getElementById('page-title');
  if (el) el.textContent = title;
  document.title = `${title} | Study Planner`;
}
