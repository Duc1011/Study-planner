if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('notifications');
  setPageTitle('Thông báo');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let fetchedNotifications = [];

async function fetchNotifications() {
  const main = document.getElementById('main-content');
  if (APP_CONFIG.USE_MOCK) {
    fetchedNotifications = Store.forUser('notifications').sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt));
  } else {
    try {
      const res = await Api.notifications.list();
      fetchedNotifications = Array.isArray(res.data) ? res.data : (res.data?.notifications || []);
    } catch (err) {
      console.error(err);
      main.innerHTML = `<div class="p-6 text-center text-red-600 bg-red-50 rounded-xl">Lỗi tải dữ liệu thông báo.</div>`;
    }
  }
}

function render() {
  const list = fetchedNotifications;
  document.getElementById('noti-list').innerHTML = list.length
    ? list.map((n) => {
        let timeLabel = '';
        if (n.remindBeforeMinutes) {
          if (n.remindBeforeMinutes >= 1440) {
            const d = Math.floor(n.remindBeforeMinutes / 1440);
            const h = Math.floor((n.remindBeforeMinutes % 1440) / 60);
            timeLabel = `· trước ${d} ngày${h > 0 ? ` ${h} giờ` : ''}`;
          } else if (n.remindBeforeMinutes >= 60) {
            const h = Math.floor(n.remindBeforeMinutes / 60);
            const m = n.remindBeforeMinutes % 60;
            timeLabel = `· trước ${h} giờ${m > 0 ? ` ${m} phút` : ''}`;
          } else {
            timeLabel = `· trước ${n.remindBeforeMinutes} phút`;
          }
        }
        return `<div data-noti-id="${n.id}" class="p-4 rounded-xl border flex gap-3 cursor-pointer hover:bg-slate-50 transition ${n.isRead ? 'bg-white border-slate-200' : 'bg-blue-50 border-blue-200'}">
          <span class="text-xl shrink-0">${n.type === 'REMINDER' ? '⏰' : 'ℹ️'}</span>
          <div class="flex-1 min-w-0">
            <p class="text-sm text-slate-800 pointer-events-none">${escapeHtml(n.message)}</p>
            <p class="text-xs text-slate-500 mt-1 pointer-events-none">${formatDateTime(n.scheduledAt)} ${timeLabel}</p>
          </div>
          ${!n.isRead ? `<span class="text-xs text-blue-600 font-medium shrink-0 pointer-events-none">Chưa đọc</span>` : '<span class="text-xs text-slate-400 shrink-0 pointer-events-none">Đã đọc</span>'}
        </div>`;
      }).join('')
    : '<p class="text-center text-slate-500 py-12">Không có thông báo.</p>';
}

document.getElementById('main-content').innerHTML = `
  <div class="space-y-4">
    <div class="flex justify-between items-center">
      <h2 class="text-2xl font-bold md:hidden">Thông báo</h2>
      <button id="read-all" class="text-sm text-blue-600 hover:underline">Đánh dấu tất cả đã đọc</button>
    </div>
    <div id="noti-list" class="space-y-2"></div>
  </div>`;

document.getElementById('read-all').onclick = async () => {
  try {
    if (APP_CONFIG.USE_MOCK) {
      Store.forUser('notifications').forEach((n) => { n.isRead = true; Store.upsert('notifications', n); });
    } else {
      await Api.notifications.markAllRead();
    }
    await initNotificationsPage();
    if (window.refreshBadge) window.refreshBadge();
    showToast('Đã cập nhật');
  } catch (err) {
    showToast(err.message || 'Lỗi cập nhật', 'error');
  }
};

document.getElementById('noti-list').onclick = async (e) => {
  const card = e.target.closest('[data-noti-id]');
  if (!card) return;
  const id = card.getAttribute('data-noti-id');
  const n = fetchedNotifications.find((x) => x.id === id);
  if (n) { 
    // Mark as read if not already read
    if (!n.isRead) {
      try {
        if (APP_CONFIG.USE_MOCK) {
          n.isRead = true; 
          Store.upsert('notifications', n);
        } else {
          await Api.notifications.markRead(id);
        }
        if (window.refreshBadge) window.refreshBadge();
      } catch (err) {
        console.error('Lỗi markRead:', err);
      }
    }

    // Redirect (Deep Linking)
    if (n.taskId) {
      window.location.href = `tasks.html?focus=${n.taskId}`;
    } else if (n.calendarEventId) {
      const msg = (n.message || '').toLowerCase();
      if (msg.includes('thi')) {
        window.location.href = `exams.html?focus=${n.calendarEventId}`;
      } else {
        window.location.href = `schedule.html?focus=${n.calendarEventId}`;
      }
    } else {
      // Refresh to show as read if no redirect target
      await initNotificationsPage();
    }
  }
};

async function initNotificationsPage() {
  await fetchNotifications();
  render();
}

if (Auth.getUser()?.role === 'STUDENT') {
  initNotificationsPage();
}
