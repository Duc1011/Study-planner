const PRIORITY_LABELS = {
  LOW: { label: 'Thấp', class: 'bg-slate-100 text-slate-700' },
  MEDIUM: { label: 'Trung bình', class: 'bg-blue-100 text-blue-700' },
  HIGH: { label: 'Cao', class: 'bg-amber-100 text-amber-800' },
  URGENT: { label: 'Khẩn', class: 'bg-red-100 text-red-700' },
};

const STATUS_LABELS = {
  TODO: { label: 'Chưa làm', class: 'bg-gray-100 text-gray-700' },
  IN_PROGRESS: { label: 'Đang làm', class: 'bg-sky-100 text-sky-700' },
  DONE: { label: 'Hoàn thành', class: 'bg-green-100 text-green-700' },
  CANCELLED: { label: 'Đã hủy', class: 'bg-stone-100 text-stone-500' },
};

const TASK_TYPE_LABELS = {
  ASSIGNMENT: 'Bài tập',
  EXAM: 'Thi',
  PROJECT: 'Dự án',
  PERSONAL: 'Cá nhân',
};

const DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const NAV_ITEMS = [
  { href: 'dashboard.html', icon: '📊', label: 'Tổng quan', id: 'dashboard' },
  { href: 'tasks.html', icon: '✅', label: 'Công việc', id: 'tasks' },
  { href: 'subjects.html', icon: '📚', label: 'Môn học', id: 'subjects' },
  { href: 'schedule.html', icon: '📅', label: 'Lịch học', id: 'schedule' },
  { href: 'exams.html', icon: '📝', label: 'Lịch thi', id: 'exams' },
  { href: 'notifications.html', icon: '🔔', label: 'Thông báo', id: 'notifications' },
  { href: 'profile.html', icon: '👤', label: 'Hồ sơ', id: 'profile' },
];
