function showToast(message, type = 'success') {
  const colors = {
    success: 'bg-green-600',
    error: 'bg-red-600',
    info: 'bg-blue-600',
  };
  const el = document.createElement('div');
  el.className = `fixed bottom-20 md:bottom-6 right-4 z-[100] px-4 py-3 rounded-lg text-white text-sm shadow-lg ${colors[type] || colors.info}`;
  el.textContent = message;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function openModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.remove('hidden');
    m.classList.add('flex');
  }
}

function closeModal(id) {
  const m = document.getElementById(id);
  if (m) {
    m.classList.add('hidden');
    m.classList.remove('flex');
  }
}

function badgePriority(p) {
  const x = PRIORITY_LABELS[p] || PRIORITY_LABELS.MEDIUM;
  return `<span class="px-2 py-0.5 rounded-full text-xs font-medium ${x.class}">${x.label}</span>`;
}

function badgeStatus(s) {
  const x = STATUS_LABELS[s] || STATUS_LABELS.TODO;
  return `<span class="px-2 py-0.5 rounded-full text-xs font-medium ${x.class}">${x.label}</span>`;
}

function subjectTag(name, color) {
  return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-white" style="background:${color || '#3B82F6'}">${escapeHtml(name)}</span>`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
}

function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('vi-VN');
}

function uid() {
  return 'id_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

document.addEventListener('click', (e) => {
  const close = e.target.closest('[data-close-modal]');
  if (close) closeModal(close.getAttribute('data-close-modal'));
});

function brandIcon(size = 'md') {
  const box = { sm: 'w-8 h-8 rounded-lg', md: 'w-10 h-10 rounded-xl', lg: 'w-12 h-12 rounded-xl' };
  const icon = { sm: 'w-4 h-4', md: 'w-5 h-5', lg: 'w-6 h-6' };
  return `<span class="${box[size]} bg-gradient-to-br from-blue-600 to-indigo-600 text-white inline-flex items-center justify-center shadow-md shadow-blue-600/20 shrink-0">
    <svg class="${icon[size]}" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
    </svg>
  </span>`;
}

function brandMark(size = 'md', showSubtitle = true) {
  const titleClass = size === 'lg' ? 'text-xl' : 'text-sm';
  const sub = showSubtitle ? '<p class="text-xs text-slate-500 leading-tight">Quản lý học tập</p>' : '';
  return `<div class="flex items-center gap-2.5">
    ${brandIcon(size)}
    <div>
      <p class="font-bold text-slate-800 ${titleClass} leading-tight tracking-tight">Study<span class="text-blue-600">Planner</span></p>
      ${sub}
    </div>
  </div>`;
}
