'use strict';

if (Auth.getUser()?.role === 'STUDENT') {
  initAppLayout('schedule');
  setPageTitle('Lịch học');
} else {
  Auth.requireAuth();
  throw new Error('PAGE_ACCESS_BLOCKED');
}

let viewDate = new Date();
let fetchedSubjects = [];
let fetchedTasks = [];
let fetchedCalendarEvents = [];
let importParsed = []; // Mảng sự kiện xem trước để import

/* ═══════════════════════════════════════════
   DATA SYNC WITH BACKEND/MOCK
   ═══════════════════════════════════════════ */

async function fetchCalendarData() {
  if (APP_CONFIG.USE_MOCK) {
    fetchedSubjects = Store.forUser('subjects');
    fetchedTasks = Store.forUser('tasks');
    
    // Convert mock data exams, schedules, tasks to CalendarEvents representation
    fetchedCalendarEvents = [];
    
    // Exams -> CalendarEvent
    Store.forUser('exams').forEach(ex => {
      const sub = Store.getSubject(ex.subjectId);
      fetchedCalendarEvents.push({
        id: ex.id,
        title: `Thi: ${sub ? sub.name : 'Môn học'}`,
        startAt: ex.examDate,
        endAt: new Date(new Date(ex.examDate).getTime() + 5400000).toISOString(),
        eventType: 'EXAM',
        subjectId: ex.subjectId || null,
        location: ex.room || '',
        description: ex.note || '',
        source: 'MANUAL'
      });
    });

    // Schedules -> CalendarEvent
    const schedules = Store.forUser('classSchedules');
    const today = new Date();
    schedules.forEach(sch => {
      const sub = Store.getSubject(sch.subjectId);
      // Generate for the visible month + adjacent weeks
      for (let week = -2; week < 6; week++) {
        const base = new Date(today);
        let delta = sch.dayOfWeek - today.getDay();
        base.setDate(today.getDate() + delta + week * 7);
        const [sh, sm] = sch.startTime.split(':').map(Number);
        const [eh, em] = sch.endTime.split(':').map(Number);
        const startAt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), sh, sm);
        const endAt = new Date(base.getFullYear(), base.getMonth(), base.getDate(), eh, em);
        fetchedCalendarEvents.push({
          id: `${sch.id}-${week}`,
          title: sub ? sub.name : 'Môn học',
          startAt: startAt.toISOString(),
          endAt: endAt.toISOString(),
          eventType: 'CLASS',
          subjectId: sch.subjectId || null,
          location: sch.room || '',
          description: sch.note || '',
          source: 'MANUAL'
        });
      }
    });
  } else {
    const results = await Promise.allSettled([
      Api.subjects.list(),
      Api.tasks.list(),
      Api.calendarEvents.list()
    ]);
    const labels = ['môn học', 'công việc', 'lịch'];
    const errors = [];

    if (results[0].status === 'fulfilled') {
      const subRes = results[0].value;
      fetchedSubjects = Array.isArray(subRes.data) ? subRes.data : (subRes.data?.subjects || []);
    } else {
      fetchedSubjects = [];
      errors.push(`${labels[0]}: ${results[0].reason?.message || 'không rõ lỗi'}`);
    }

    if (results[1].status === 'fulfilled') {
      const taskRes = results[1].value;
      fetchedTasks = Array.isArray(taskRes.data) ? taskRes.data : (taskRes.data?.tasks || []);
    } else {
      fetchedTasks = [];
      errors.push(`${labels[1]}: ${results[1].reason?.message || 'không rõ lỗi'}`);
    }

    if (results[2].status === 'fulfilled') {
      const eventRes = results[2].value;
      fetchedCalendarEvents = Array.isArray(eventRes.data) ? eventRes.data : (eventRes.data || []);
    } else {
      fetchedCalendarEvents = [];
      errors.push(`${labels[2]}: ${results[2].reason?.message || 'không rõ lỗi'}`);
    }

    if (errors.length) {
      console.error('Lỗi tải dữ liệu lịch học:', errors);
      showToast(`Không tải được ${errors.map(e => e.split(':')[0]).join(', ')}`, 'error');
    }
  }
}

/* ═══════════════════════════════════════════
   ICS EXPORT
   ═══════════════════════════════════════════ */

function toICSDate(date) {
  return new Date(date).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function escapeICS(str) {
  if (!str) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

function buildICS(events) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0',
    'PRODID:-//StudyPlanner//StudyPlanner Calendar//VI',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Study Planner — Lịch học tập',
    'X-WR-TIMEZONE:Asia/Ho_Chi_Minh',
  ];
  events.forEach((ev, idx) => {
    const uid = `sp-${idx}-${Date.now()}@studyplanner`;
    lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${toICSDate(new Date())}`,
      `DTSTART:${toICSDate(ev.start)}`, `DTEND:${toICSDate(ev.end)}`,
      `SUMMARY:${escapeICS(ev.title)}`);
    if (ev.description) lines.push(`DESCRIPTION:${escapeICS(ev.description)}`);
    if (ev.location)    lines.push(`LOCATION:${escapeICS(ev.location)}`);
    lines.push(`CATEGORIES:${escapeICS(ev.category)}`);
    lines.push('BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY',
      `DESCRIPTION:Nhắc: ${escapeICS(ev.title)}`, 'END:VALARM', 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

function collectAllEvents() {
  const events = [];
  fetchedTasks.forEach((t) => {
    if (!t.dueDate || t.status === 'CANCELLED') return;
    const sub   = t.subjectId ? fetchedSubjects.find(s => s.id === t.subjectId) : null;
    const start = new Date(t.dueDate);
    const end   = new Date(start.getTime() + 3600000);
    events.push({
      title: `📌 ${t.title}${sub ? ' [' + sub.name + ']' : ''}${t.status === 'DONE' ? ' ✓' : ''}`,
      description: [t.description || '', `Ưu tiên: ${t.priority}`, `Trạng thái: ${t.status}`, 'Xuất từ Study Planner'].filter(Boolean).join('\\n'),
      start, end, category: 'Deadline,Study Planner',
    });
  });
  fetchedCalendarEvents.forEach((ev) => {
    const start = new Date(ev.startAt);
    const end   = new Date(ev.endAt || start.getTime() + 3600000);
    let prefix = '📅';
    if (ev.eventType === 'CLASS') prefix = '📘';
    if (ev.eventType === 'EXAM') prefix = '📝';
    if (ev.eventType === 'DEADLINE') prefix = '⏰';

    events.push({
      title: `${prefix} ${ev.title}`,
      description: [ev.description || '', 'Xuất từ Study Planner'].filter(Boolean).join('\\n'),
      location: ev.location || '',
      start, end, category: `${ev.eventType},Study Planner`,
    });
  });
  return events;
}

function exportToICS() {
  const events = collectAllEvents();
  if (!events.length) { showToast('Không có sự kiện nào để xuất', 'info'); return; }
  const blob = new Blob([buildICS(events)], { type: 'text/calendar;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = `study-planner-${new Date().toISOString().slice(0, 10)}.ics`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast(`Đã xuất ${events.length} sự kiện ✓`);
}

/* ═══════════════════════════════════════════
   ICS IMPORT PREVIEW UI (REAL API + MOCK)
   ═══════════════════════════════════════════ */

// CLIENT-SIDE PARSER ONLY FOR MOCK MODE FALLBACK
function parseICSDate(str) {
  if (!str) return null;
  const val = str.includes(':') ? str.split(':').pop() : str;
  const clean = val.replace(/Z$/, '').replace(/[-:]/g, '');
  if (clean.length === 8) {
    return new Date(parseInt(clean.slice(0, 4)), parseInt(clean.slice(4, 6)) - 1, parseInt(clean.slice(6, 8)));
  }
  return new Date(
    parseInt(clean.slice(0, 4)), parseInt(clean.slice(4, 6)) - 1, parseInt(clean.slice(6, 8)),
    parseInt(clean.slice(9, 11) || 0), parseInt(clean.slice(11, 13) || 0), parseInt(clean.slice(13, 15) || 0)
  );
}

function expandEventByRrule(ev) {
  if (!ev.recurrenceRule) return [ev];
  
  const rules = {};
  ev.recurrenceRule.split(';').forEach(part => {
    const [k, v] = part.split('=');
    if (k && v) rules[k] = v;
  });

  const freq = rules.FREQ;
  if (!freq || (freq !== 'WEEKLY' && freq !== 'DAILY')) return [ev];

  let until = rules.UNTIL ? parseICSDate(rules.UNTIL) : null;
  let count = rules.COUNT ? parseInt(rules.COUNT, 10) : null;
  const interval = rules.INTERVAL ? parseInt(rules.INTERVAL, 10) : 1;

  if (!until && !count) count = 52; 
  if (count > 104) count = 104;

  const expanded = [ev];
  
  let currentStart = new Date(ev.startAt);
  let currentEnd = new Date(ev.endAt);
  let iter = 1;

  while (true) {
    if (count && iter >= count) break;
    
    if (freq === 'WEEKLY') {
      currentStart.setDate(currentStart.getDate() + 7 * interval);
      currentEnd.setDate(currentEnd.getDate() + 7 * interval);
    } else if (freq === 'DAILY') {
      currentStart.setDate(currentStart.getDate() + 1 * interval);
      currentEnd.setDate(currentEnd.getDate() + 1 * interval);
    }
    
    if (until && currentStart > until) break;
    if (iter >= 104) break;

    expanded.push({
      ...ev,
      icsUid: ev.icsUid ? `${ev.icsUid}-R${iter}` : '',
      startAt: currentStart.toISOString(),
      endAt: currentEnd.toISOString()
    });
    
    iter++;
  }
  
  return expanded;
}

function unescapeICS(str) {
  if (!str) return '';
  return str.replace(/\\n/g, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
}

function parseICSFileClient(text) {
  const unfolded = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines    = unfolded.split(/\r?\n/);
  const events = [];
  let current  = null;
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line === 'BEGIN:VEVENT') { current = {}; continue; }
    if (line === 'END:VEVENT' && current) {
      if (current.SUMMARY || current.DTSTART) events.push(current);
      current = null;
      continue;
    }
    if (!current) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx < 0) continue;
    const propFull = line.slice(0, colonIdx);
    const value    = line.slice(colonIdx + 1);
    const propName = propFull.split(';')[0].toUpperCase();
    current[propName] = value;
  }
  
  // Convert to preview standard format
  return events.filter(r => r.DTSTART).map(r => {
    const title = unescapeICS(r.SUMMARY || '');
    const startAt = parseICSDate(r.DTSTART);
    const endAt = r.DTEND ? parseICSDate(r.DTEND) : new Date(startAt.getTime() + 3600000);
    const t = title.toLowerCase();
    
    let eventType = 'OTHER';
    if (['học phần', 'lớp học phần', 'buổi học', 'tiết học', 'lớp:', 'class', 'lecture'].some(k => t.includes(k))) eventType = 'CLASS';
    else if (['thi', 'lịch thi', 'exam', 'kiểm tra', 'midterm', 'final'].some(k => t.includes(k))) eventType = 'EXAM';
    else if (['deadline', 'nộp', 'submit', 'due'].some(k => t.includes(k))) eventType = 'DEADLINE';

    return {
      icsUid: unescapeICS(r.UID || ''),
      title,
      description: unescapeICS(r.DESCRIPTION || ''),
      location: unescapeICS(r.LOCATION || ''),
      startAt: startAt?.toISOString(),
      endAt: endAt?.toISOString(),
      isAllDay: !r.DTSTART.includes('T'),
      eventType,
      source: 'GOOGLE_ICS',
      recurrenceRule: r.RRULE || null
    };
  }).filter(e => e.startAt).flatMap(e => expandEventByRrule(e));
}

function openImportPreview(events) {
  importParsed = events;

  const typeIcon  = { CLASS: '📘', EXAM: '📝', DEADLINE: '⏰', PERSONAL: '👤', OTHER: '📅' };
  const typeBg    = { CLASS: 'bg-blue-50 border-blue-100 text-blue-700', EXAM: 'bg-red-50 border-red-100 text-red-700', DEADLINE: 'bg-amber-50 border-amber-100 text-amber-700', PERSONAL: 'bg-purple-50 border-purple-100 text-purple-700', OTHER: 'bg-slate-50 border-slate-200 text-slate-700' };

  const subjectOptions = fetchedSubjects.map(s => 
    `<option value="${s.id}">${escapeHtml(s.name)}</option>`
  ).join('');

  const rows = events.map((ev, i) => {
    // Guessed subject association
    const matchedSubject = fetchedSubjects.find(s => 
      ev.title.toLowerCase().includes(s.name.toLowerCase()) || 
      s.name.toLowerCase().includes(ev.title.toLowerCase())
    );

    return `
    <div class="flex flex-col gap-3 p-4 rounded-xl border hover:bg-slate-50 transition border-slate-200 bg-white" id="import-row-${i}">
      <div class="flex items-start gap-3">
        <input type="checkbox" class="mt-1 w-4 h-4 accent-blue-600 shrink-0" data-import-idx="${i}" checked />
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="font-bold text-sm text-slate-800">${escapeHtml(ev.title)}</span>
          </div>
          <p class="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <span>📅 ${ev.startAt ? new Date(ev.startAt).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' }) : '—'}</span>
            ${ev.location ? `· 📍 <span class="truncate max-w-[200px]" title="${escapeHtml(ev.location)}">${escapeHtml(ev.location)}</span>` : ''}
          </p>
        </div>
      </div>
      
      <!-- Select dropdowns for customizing event types and subjects on the fly -->
      <div class="grid grid-cols-2 gap-3 pl-7 pt-1 border-t border-dashed border-slate-100">
        <div>
          <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Loại sự kiện</label>
          <select id="import-type-${i}" class="w-full text-xs border border-slate-200 bg-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-blue-500 font-medium">
            <option value="CLASS" ${ev.eventType === 'CLASS' ? 'selected' : ''}>📘 Lịch học</option>
            <option value="EXAM" ${ev.eventType === 'EXAM' ? 'selected' : ''}>📝 Lịch thi</option>
            <option value="DEADLINE" ${ev.eventType === 'DEADLINE' ? 'selected' : ''}>⏰ Hạn nộp</option>
            <option value="PERSONAL" ${ev.eventType === 'PERSONAL' ? 'selected' : ''}>👤 Cá nhân</option>
            <option value="OTHER" ${ev.eventType === 'OTHER' ? 'selected' : ''}>📅 Khác</option>
          </select>
        </div>
        <div>
          <label class="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Gắn môn học</label>
          <select id="import-subject-${i}" class="w-full text-xs border border-slate-200 bg-white rounded-lg px-2 py-1.5 focus:outline-none focus:border-blue-500 font-medium">
            <option value="">-- Không gắn môn --</option>
            ${fetchedSubjects.map(s => `<option value="${s.id}" ${matchedSubject?.id === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>`).join('')}
          </select>
        </div>
      </div>
    </div>`;
  }).join('');

  document.getElementById('import-preview-list').innerHTML = rows || '<p class="text-sm text-slate-500 text-center py-8">Không tìm thấy sự kiện hợp lệ.</p>';
  document.getElementById('import-count').textContent = `${events.length} sự kiện`;
  document.getElementById('import-check-all').checked = true;

  openModal('import-modal');
}

async function doImport() {
  const checkedIndices = [...document.querySelectorAll('[data-import-idx]:checked')].map(
    (el) => parseInt(el.dataset.importIdx)
  );
  if (!checkedIndices.length) { showToast('Vui lòng chọn ít nhất một sự kiện để nhập', 'info'); return; }

  const finalEvents = checkedIndices.map(idx => {
    const rawEvent = importParsed[idx];
    const updatedType = document.getElementById(`import-type-${idx}`).value;
    const updatedSubjectId = document.getElementById(`import-subject-${idx}`).value || null;
    return {
      ...rawEvent,
      eventType: updatedType,
      subjectId: updatedSubjectId
    };
  });

  const btn = document.getElementById('btn-do-import');
  btn.disabled = true;
  btn.innerHTML = `
    <div class="animate-spin rounded-full h-4 w-4 border-b-2 border-white inline-block"></div>
    Đang nhập...
  `;

  try {
    if (APP_CONFIG.USE_MOCK) {
      // Mock Import logic into localStore tables
      const userId = Store.currentUserId();
      let countTask = 0, countExam = 0, countSch = 0;
      
      finalEvents.forEach(ev => {
        const start = new Date(ev.startAt);
        const end = new Date(ev.endAt || start.getTime() + 3600000);
        
        if (ev.eventType === 'EXAM') {
          Store.upsert('exams', {
            id: uid(), userId,
            subjectId: ev.subjectId,
            examDate: start.toISOString(),
            room: ev.location || '',
            note: ev.description || ''
          });
          countExam++;
        } else if (ev.eventType === 'CLASS') {
          Store.upsert('classSchedules', {
            id: uid(), userId,
            subjectId: ev.subjectId || (fetchedSubjects[0]?.id || null),
            dayOfWeek: start.getDay(),
            startTime: `${String(start.getHours()).padStart(2,'0')}:${String(start.getMinutes()).padStart(2,'0')}`,
            endTime: `${String(end.getHours()).padStart(2,'0')}:${String(end.getMinutes()).padStart(2,'0')}`,
            room: ev.location || '',
            note: ev.description || ''
          });
          countSch++;
        } else {
          Store.upsert('tasks', {
            id: uid(), userId,
            subjectId: ev.subjectId,
            title: ev.title,
            description: ev.description || '',
            type: ev.eventType === 'DEADLINE' ? 'ASSIGNMENT' : 'PERSONAL',
            priority: 'MEDIUM',
            status: 'TODO',
            dueDate: start.toISOString(),
            completedAt: null,
            fromCalendar: true
          });
          countTask++;
        }
      });
      showToast(`Đã đồng bộ thành công ${finalEvents.length} sự kiện vào Lịch học!`);
    } else {
      // Real API import
      const result = await Api.calendarEvents.importICS(finalEvents);
      showToast(`Đồng bộ thành công! Thêm mới: ${result.data.created}, Cập nhật: ${result.data.updated} sự kiện.`);
    }

    // Tự động chuyển viewDate đến tháng của sự kiện đầu tiên
    if (finalEvents.length > 0 && finalEvents[0].startAt) {
      const firstEventDate = new Date(finalEvents[0].startAt);
      if (!isNaN(firstEventDate.getTime())) {
        viewDate = new Date(firstEventDate.getFullYear(), firstEventDate.getMonth(), 1);
      }
    }

    closeModal('import-modal');
    await fetchCalendarData();
    render();
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Lỗi khi nhập lịch học', 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `
      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
      </svg>
      Nhập vào Study Planner
    `;
  }
}

/* ═══════════════════════════════════════════
   CALENDAR RENDER
   ═══════════════════════════════════════════ */

function eventsOnDay(y, m, d) {
  const dayStart = new Date(y, m, d, 0, 0, 0);
  const dayEnd   = new Date(y, m, d, 23, 59, 59);

  const tasks = fetchedTasks.filter((t) => {
    if (!t.dueDate || t.status === 'CANCELLED') return false;
    const dd = new Date(t.dueDate);
    return dd >= dayStart && dd <= dayEnd;
  });

  const events = fetchedCalendarEvents.filter((ev) => {
    if (!ev.startAt) return false;
    const dd = new Date(ev.startAt);
    return dd >= dayStart && dd <= dayEnd;
  });

  return { tasks, events };
}

function subjectEventStyle(subject) {
  const color = subject?.color;
  if (!/^#[0-9a-f]{6}$/i.test(color || '')) return '';
  return [
    `background-color: ${color}18 !important`,
    `border-color: ${color}30 !important`,
    `border-left-color: ${color} !important`,
    `color: ${color} !important`,
  ].join('; ');
}

function render() {
  const y        = viewDate.getFullYear();
  const m        = viewDate.getMonth();
  const first    = new Date(y, m, 1);
  const lastDay  = new Date(y, m + 1, 0).getDate();
  const startPad = first.getDay();

  let cells = '';
  for (let i = 0; i < startPad; i++) {
    cells += `<div class="min-h-[120px] bg-slate-50/50 border border-slate-100"></div>`;
  }
  for (let d = 1; d <= lastDay; d++) {
    const { tasks, events } = eventsOnDay(y, m, d);
    const isToday = new Date().toDateString() === new Date(y, m, d).toDateString();
    
    // Sort events
    events.sort((a, b) => {
      const order = { EXAM: 1, CLASS: 2, DEADLINE: 3, PERSONAL: 4, OTHER: 5 };
      return (order[a.eventType] || 9) - (order[b.eventType] || 9);
    });

    let itemsHtml = '';
    
    // Render imported CalendarEvents with custom beautiful badges
    events.forEach(ev => {
      let icon = '📅';
      let borderClass = 'border-l-4 border-l-slate-400 bg-slate-50 text-slate-700 border-slate-100';
      if (ev.eventType === 'CLASS') {
        icon = ''; // clean text looks better
        borderClass = 'border-l-4 border-l-blue-500 bg-blue-50 text-blue-800 border-blue-50';
      } else if (ev.eventType === 'EXAM') {
        icon = '📝 ';
        borderClass = 'border-l-4 border-l-red-500 bg-red-50 text-red-800 border-red-50 font-bold';
      } else if (ev.eventType === 'DEADLINE') {
        icon = '⏰ ';
        borderClass = 'border-l-4 border-l-amber-500 bg-amber-50 text-amber-800 border-amber-50';
      } else if (ev.eventType === 'PERSONAL') {
        icon = '👤 ';
        borderClass = 'border-l-4 border-l-purple-500 bg-purple-50 text-purple-800 border-purple-50';
      }
      
      const sub = ev.subjectId ? fetchedSubjects.find(s => s.id === ev.subjectId) : null;
      let styleStr = '';
      if (sub && sub.color) {
        styleStr = `style="${subjectEventStyle(sub)}"`;
      }

      const timeStr = ev.startAt ? new Date(ev.startAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
      
      const tooltipContent = `
        <div class="font-bold text-sm mb-1">${escapeHtml(ev.title)}</div>
        <div class="opacity-90 flex items-center gap-1.5 mb-0.5"><span class="w-3">⏰</span> ${timeStr ? timeStr : 'Cả ngày'}</div>
        ${ev.location ? `<div class="opacity-90 flex items-start gap-1.5 mb-0.5"><span class="w-3">📍</span> <span>${escapeHtml(ev.location)}</span></div>` : ''}
        ${ev.description ? `<div class="mt-2 pt-2 border-t border-gray-700 opacity-80 whitespace-pre-wrap">${escapeHtml(ev.description)}</div>` : ''}
      `;
      
      itemsHtml += `<div id="cal-event-${ev.id}" class="text-[11px] p-1.5 rounded-md shadow-sm border ${borderClass} mb-1.5 cursor-pointer hover:shadow-md transition-shadow cal-event-block" ${styleStr} data-tooltip-html="${escapeHtml(tooltipContent)}">
        <div class="font-bold flex items-center gap-1 text-[10px] opacity-75 mb-0.5">
          ${icon ? `<span>${icon}</span>` : ''}
          <span>${timeStr ? timeStr : 'Cả ngày'}</span>
        </div>
        <div class="font-semibold leading-tight line-clamp-2 break-words">${escapeHtml(ev.title)}</div>
        ${ev.location ? `<div class="text-[9.5px] opacity-80 truncate mt-1 flex items-center gap-0.5">📍 ${escapeHtml(ev.location)}</div>` : ''}
      </div>`;
    });

    // Render manual tasks (công việc)
    tasks.forEach(t => {
      const isDone = t.status === 'DONE';
      const sub = t.subjectId ? fetchedSubjects.find(s => s.id === t.subjectId) : null;
      const displayTitle = sub ? `[${sub.name}] ${t.title}` : t.title;
      
      const tooltipContent = `
        <div class="font-bold text-sm mb-1">📌 ${escapeHtml(displayTitle)}</div>
        ${t.description ? `<div class="mt-2 pt-2 border-t border-gray-700 opacity-80 whitespace-pre-wrap">${escapeHtml(t.description)}</div>` : ''}
      `;
      
      itemsHtml += `<div id="cal-task-${t.id}" class="text-[11px] p-1.5 rounded-md shadow-sm border border-l-4 border-l-emerald-500 bg-emerald-50 text-emerald-800 mb-1.5 font-medium ${isDone ? 'line-through opacity-50' : ''} cal-event-block" data-tooltip-html="${escapeHtml(tooltipContent)}">
        <div class="font-semibold flex items-center gap-1 text-[10px] opacity-75 mb-0.5">📌 Công việc</div>
        <div class="leading-tight line-clamp-2 break-words">${escapeHtml(displayTitle)}</div>
      </div>`;
    });

    cells += `<div class="min-h-[120px] border border-slate-100 p-1.5 ${isToday ? 'bg-blue-50/50' : 'bg-white'} hover:bg-slate-50 transition-colors flex flex-col group cursor-pointer" data-add-task-date="${new Date(y, m, d).toISOString()}">
      <span class="text-xs font-semibold self-center mb-1 ${isToday ? 'inline-flex w-6 h-6 items-center justify-center rounded-full bg-blue-600 text-white shadow-sm' : 'text-slate-500'} pointer-events-none">${d}</span>
      <div class="flex-1 overflow-y-auto hide-scrollbar relative">
        ${itemsHtml}
      </div>
    </div>`;
  }

  document.getElementById('cal-grid').innerHTML   = cells;
  document.getElementById('cal-title').textContent = `Tháng ${m + 1}/${y}`;
  focusCalendarItemFromUrl();
}

function focusCalendarItemFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const focusId = params.get('focus');
  if (!focusId) return;

  const target = fetchedCalendarEvents.find(ev => ev.id === focusId);
  if (target?.startAt) {
    const targetDate = new Date(target.startAt);
    if (targetDate.getFullYear() !== viewDate.getFullYear() || targetDate.getMonth() !== viewDate.getMonth()) {
      viewDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      window.requestAnimationFrame(render);
      return;
    }
  }

  setTimeout(() => {
    const el = document.getElementById('cal-event-' + focusId) || document.getElementById('cal-task-' + focusId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-2', 'ring-blue-500', 'bg-blue-50', 'transition-all', 'duration-500');
    setTimeout(() => el.classList.remove('ring-2', 'ring-blue-500', 'bg-blue-50'), 3000);
    window.history.replaceState({}, document.title, window.location.pathname);
  }, 100);
}

/* ═══════════════════════════════════════════
   MOUNT HTML
   ═══════════════════════════════════════════ */

document.getElementById('main-content').innerHTML = `
<div class="space-y-4">

  <!-- Toolbar -->
  <div class="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
    <div>
      <h2 class="text-lg font-bold text-slate-800">Lịch biểu tích hợp</h2>
      <p class="text-xs text-slate-500 mt-0.5">Lịch học, lịch thi đồng bộ từ Google Calendar và công việc cá nhân</p>
    </div>

    <div class="flex items-center gap-2 ml-auto flex-wrap">
      <!-- Điều hướng tháng -->
      <div class="flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-slate-50">
        <button id="cal-prev" class="w-8 h-8 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition">‹</button>
        <span id="cal-title" class="font-bold text-sm min-w-[100px] text-center text-slate-700"></span>
        <button id="cal-next" class="w-8 h-8 flex items-center justify-center rounded-md text-slate-600 hover:bg-white hover:shadow-sm transition">›</button>
      </div>
      <button id="cal-today" class="px-3.5 py-2 text-xs font-semibold text-blue-600 border border-blue-200 bg-blue-50/50 hover:bg-blue-50 rounded-lg transition">Hôm nay</button>

      <!-- Nhập lịch (ẩn file input thật) -->
      <input type="file" id="ics-file-input" accept=".ics,text/calendar" class="hidden" />
      <button id="btn-import-ics"
        class="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-blue-400 hover:text-blue-700 rounded-lg shadow-sm transition">
        📥 Nhập Google Calendar (.ics)
      </button>

      <!-- Xuất lịch -->
      <button id="btn-export-ics"
        class="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-600 hover:bg-slate-700 rounded-lg shadow-sm transition">
        📤 Xuất lịch biểu
      </button>

      <!-- Thêm công việc -->
      <button id="btn-add-task-modal"
        class="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm shadow-blue-600/10 transition">
        + Thêm công việc
      </button>
    </div>
  </div>

  <!-- Legend -->
  <div class="flex items-center gap-4 text-xs font-medium text-slate-500 bg-slate-50 border border-slate-100 p-2.5 rounded-lg">
    <span class="flex items-center gap-1">📘 Lịch học</span>
    <span class="flex items-center gap-1">📝 Lịch thi</span>
    <span class="flex items-center gap-1">📌 Công việc</span>
    <span class="flex items-center gap-1">⏰ Hạn nộp</span>
  </div>

  <!-- Calendar grid -->
  <div class="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
    <div class="grid grid-cols-7 bg-slate-50 text-center text-xs font-bold text-slate-500 border-b border-slate-200 py-3">
      ${DAY_LABELS.map((d) => `<div>${d}</div>`).join('')}
    </div>
    <div id="cal-grid" class="grid grid-cols-7"></div>
  </div>

  <!-- Drag-and-drop drop zone -->
  <div id="ics-dropzone"
    class="hidden border-2 border-dashed border-blue-300 bg-blue-50/50 rounded-xl py-8 text-center text-sm text-blue-500 transition-all">
    <div class="text-3xl mb-2">📂</div>
    <p class="font-semibold">Thả file <code class="bg-blue-100 px-1.5 py-0.5 rounded">.ics</code> để đồng bộ lịch ngay</p>
    <p class="text-xs text-blue-400 mt-1">Lịch học và lịch thi thực tế của bạn trên lớp</p>
  </div>

</div>

<!-- ══ IMPORT PREVIEW MODAL ══ -->
<div id="import-modal" class="hidden fixed inset-0 z-50 modal-backdrop items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
  <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden border border-slate-100 animate-slide-in">

    <!-- Header modal -->
    <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
      <div>
        <h3 class="font-bold text-slate-800 text-base">Xem trước & Tùy chỉnh lịch</h3>
        <p class="text-xs text-slate-500 mt-0.5">Hệ thống đã nhận diện các sự kiện từ Google Calendar</p>
      </div>
      <button data-close-modal="import-modal"
        class="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition text-xl leading-none">×</button>
    </div>

    <!-- Chọn tất / bỏ tất -->
    <div class="px-6 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
      <label class="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer select-none">
        <input type="checkbox" id="import-check-all" class="w-4 h-4 accent-blue-600" checked />
        Chọn tất cả sự kiện
      </label>
      <span class="text-xs font-medium text-slate-500">Đã tìm thấy <strong id="import-count" class="text-slate-700">0</strong></span>
    </div>

    <!-- Danh sách sự kiện -->
    <div id="import-preview-list" class="flex-1 overflow-y-auto px-5 py-4 space-y-3 bg-slate-50/50"></div>

    <!-- Ghi chú tự động phân loại -->
    <div class="px-6 py-3.5 border-t border-slate-100 bg-blue-50/70 border-b">
      <p class="text-xs text-blue-800 leading-relaxed">
        💡 <strong>Mẹo:</strong> Hệ thống tự động phát hiện lịch học và lịch thi. Bạn có thể sửa đổi phân loại hoặc ghép sự kiện với môn học tương ứng trước khi bấm nhập.
      </p>
    </div>

    <!-- Footer modal -->
    <div class="flex gap-3 px-6 py-4 bg-white">
      <button id="btn-do-import"
        class="flex-1 flex items-center justify-center gap-2 py-2.5 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 active:scale-98 transition-all shadow-md shadow-blue-600/10 text-sm">
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
        </svg>
        Xác nhận nhập lịch biểu
      </button>
      <button data-close-modal="import-modal"
        class="px-5 py-2.5 border border-slate-300 rounded-xl text-slate-600 hover:bg-slate-50 transition font-semibold text-sm">
        Hủy
      </button>
    </div>
  </div>
</div>

<!-- ══ TASK MODAL ══ -->
<div id="quick-task-modal" class="hidden fixed inset-0 z-50 modal-backdrop items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
  <div class="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6">
    <h3 class="text-lg font-bold text-slate-800 mb-4">Thêm công việc</h3>
    <form id="quick-task-form" class="space-y-3">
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
          <label class="text-sm font-medium text-slate-700">Deadline</label>
          <input type="datetime-local" id="quick-task-due" name="dueDate" required class="w-full mt-1 px-3 py-2.5 border rounded-lg" />
        </div>
        <div>
          <label class="text-sm font-medium text-slate-700">Môn học</label>
          <select name="subjectId" id="quick-task-subject" class="w-full mt-1 px-3 py-2.5 border rounded-lg"></select>
        </div>
      </div>
      <div class="flex gap-2 pt-2">
        <button type="submit" class="flex-1 py-2.5 bg-blue-600 text-white font-semibold rounded-xl hover:bg-blue-700 transition">Lưu</button>
        <button type="button" data-close-modal="quick-task-modal" class="px-5 border rounded-xl text-slate-600 hover:bg-slate-50">Hủy</button>
      </div>
    </form>
  </div>
</div>`;

/* ═══════════════════════════════════════════
   EVENT LISTENERS & HANDLERS
   ═══════════════════════════════════════════ */

async function initCalendarPage() {
  await fetchCalendarData();
  render();

  document.getElementById('cal-prev').onclick   = () => { viewDate.setMonth(viewDate.getMonth() - 1); render(); };
  document.getElementById('cal-next').onclick   = () => { viewDate.setMonth(viewDate.getMonth() + 1); render(); };
  document.getElementById('cal-today').onclick  = () => { viewDate = new Date(); render(); };

  // Export
  document.getElementById('btn-export-ics').onclick = () => exportToICS();

  // Import Trigger
  document.getElementById('btn-import-ics').addEventListener('click', () => {
    document.getElementById('ics-file-input').value = '';
    document.getElementById('ics-file-input').click();
  });

  document.getElementById('ics-file-input').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleICSFile(file);
  });

  // Drag & Drop
  const dropzone  = document.getElementById('ics-dropzone');
  const mainArea  = document.getElementById('main-content') || document.body;

  mainArea.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.remove('hidden');
  });
  mainArea.addEventListener('dragleave', (e) => {
    if (!mainArea.contains(e.relatedTarget)) {
      dropzone.classList.add('hidden');
    }
  });
  mainArea.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.add('hidden');
    const file = [...e.dataTransfer.files].find((f) => f.name.endsWith('.ics') || f.type === 'text/calendar');
    if (file) handleICSFile(file);
    else showToast('Chỉ hỗ trợ file .ics từ Google Calendar', 'error');
  });

  // Checkbox chọn tất
  document.getElementById('import-check-all').addEventListener('change', (e) => {
    document.querySelectorAll('[data-import-idx]').forEach((cb) => { cb.checked = e.target.checked; });
  });

  // Nút Import Confirm
  document.getElementById('btn-do-import').addEventListener('click', doImport);

  // Mở modal thêm Task
  document.getElementById('btn-add-task-modal').onclick = () => openQuickTaskModal();

  // Click vào ô lịch để thêm Task
  document.getElementById('cal-grid').addEventListener('click', (e) => {
    if (e.target.closest('.cal-event-block')) return; // Không mở modal nếu bấm vào cục sự kiện
    const cell = e.target.closest('[data-add-task-date]');
    if (cell) {
      openQuickTaskModal(cell.dataset.addTaskDate);
    }
  });

  // Xử lý lưu Task
  document.getElementById('quick-task-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const userId = Store.currentUserId();
    const dueDate = fd.get('dueDate');
    const taskData = {
      id: uid(), userId,
      title: fd.get('title'),
      description: fd.get('description'),
      dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      subjectId: fd.get('subjectId') || null,
      priority: 'MEDIUM',
      status: 'TODO',
      type: 'PERSONAL'
    };

    if (APP_CONFIG.USE_MOCK) {
      Store.upsert('tasks', taskData);
    } else {
      await Api.tasks.create(taskData);
    }
    
    closeModal('quick-task-modal');
    showToast('Đã thêm công việc thành công');
    await fetchCalendarData();
    render();
  });

  // Inject & handle custom tooltip
  const tooltip = document.createElement('div');
  tooltip.id = 'custom-tooltip';
  tooltip.className = 'fixed z-[100] opacity-0 pointer-events-none bg-gray-900 text-white p-3 rounded-lg shadow-xl text-xs max-w-xs transition-opacity duration-150 transform scale-95 origin-bottom';
  document.body.appendChild(tooltip);

  const calGrid = document.getElementById('cal-grid');
  
  calGrid.addEventListener('mouseover', (e) => {
    const block = e.target.closest('.cal-event-block');
    if (block) {
      const html = block.dataset.tooltipHtml;
      if (!html) return;
      
      // We must unescape the HTML content before injecting it
      const unescaped = html.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
      tooltip.innerHTML = unescaped;
      
      // Remove native title if it exists so it doesn't conflict
      if (block.hasAttribute('title')) {
        block.removeAttribute('title');
      }
      
      const rect = block.getBoundingClientRect();
      
      // Calculate position
      let top = rect.top - tooltip.offsetHeight - 10;
      let left = rect.left + (rect.width / 2) - (tooltip.offsetWidth / 2);
      
      // Prevent off-screen
      if (top < 10) {
        top = rect.bottom + 10; // show below if not enough space above
        tooltip.classList.remove('origin-bottom');
        tooltip.classList.add('origin-top');
      } else {
        tooltip.classList.remove('origin-top');
        tooltip.classList.add('origin-bottom');
      }
      if (left < 10) left = 10;
      if (left + tooltip.offsetWidth > window.innerWidth - 10) left = window.innerWidth - tooltip.offsetWidth - 10;
      
      tooltip.style.top = `${top}px`;
      tooltip.style.left = `${left}px`;
      
      // Show
      tooltip.classList.remove('opacity-0', 'scale-95');
      tooltip.classList.add('opacity-100', 'scale-100');
    }
  });

  calGrid.addEventListener('mouseout', (e) => {
    const block = e.target.closest('.cal-event-block');
    if (block) {
      tooltip.classList.remove('opacity-100', 'scale-100');
      tooltip.classList.add('opacity-0', 'scale-95');
      // Reset position immediately so it doesn't block clicks while fading out
      setTimeout(() => {
        if (tooltip.classList.contains('opacity-0')) {
          tooltip.style.top = '-9999px';
        }
      }, 150);
    }
  });
}

function openQuickTaskModal(dateStr) {
  const form = document.getElementById('quick-task-form');
  form.reset();
  
  if (dateStr) {
    const d = new Date(dateStr);
    // Set mặc định 12:00 PM của ngày được click
    d.setHours(12, 0, 0, 0);
    const offset = d.getTimezoneOffset() * 60000;
    const localISOTime = (new Date(d - offset)).toISOString().slice(0, 16);
    document.getElementById('quick-task-due').value = localISOTime;
  }

  // Populate subject
  const subSelect = document.getElementById('quick-task-subject');
  subSelect.innerHTML = '<option value="">-- Không gắn môn --</option>' + 
    fetchedSubjects.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');

  openModal('quick-task-modal');
}

/* ─── Đọc và xử lý file ICS qua API hoặc Client fallback ─── */
async function handleICSFile(file) {
  // Show a loading toast
  showToast('Đang phân tích file lịch học...', 'info');

  if (APP_CONFIG.USE_MOCK) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const events = parseICSFileClient(ev.target.result);
        if (!events.length) {
          showToast('Không tìm thấy sự kiện nào hợp lệ trong file .ics', 'error');
          return;
        }
        openImportPreview(events);
      } catch (err) {
        console.error(err);
        showToast('Không thể đọc file .ics. Vui lòng thử lại.', 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
  } else {
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const response = await Api.calendarEvents.previewICS(formData);
      if (!response.success || !response.data || !response.data.length) {
        showToast('Không tìm thấy sự kiện nào hợp lệ trong file .ics', 'error');
        return;
      }
      openImportPreview(response.data);
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Lỗi xử lý file .ics ở máy chủ', 'error');
    }
  }
}

// Kick off
if (Auth.getUser()?.role === 'STUDENT') {
  initCalendarPage();
}
