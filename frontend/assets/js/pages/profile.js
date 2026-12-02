if (!Auth.requireAuth()) {
  throw new Error('AUTH_REQUIRED');
}

initAppLayout('profile');
setPageTitle('Hồ sơ');

const user = Auth.user();



const userInitial = (user?.fullName || 'U').charAt(0).toUpperCase();

document.getElementById('main-content').innerHTML = `
  <div class="space-y-6 max-w-5xl">
    <div class="flex items-center justify-between">
      <h2 class="text-2xl font-bold text-slate-900 md:hidden">Hồ sơ</h2>
    </div>

    ${APP_CONFIG.USE_MOCK ? `
    <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900 mb-6">
      <strong>Chế độ demo:</strong> Dữ liệu lưu trên trình duyệt (localStorage).
    </div>
    ` : ''}

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      <!-- Cột Trái (2/3): Thông tin cá nhân & Bảo mật -->
      <div class="lg:col-span-2 space-y-6">
        
        <!-- Thông tin cá nhân -->
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <h3 class="text-lg font-semibold text-slate-800">Thông tin cá nhân</h3>
          </div>
          <div class="p-6">
            <div class="flex flex-col sm:flex-row gap-6 mb-6">
              <!-- Avatar -->
              <div class="flex flex-col items-center gap-2">
                <div class="relative group cursor-pointer" id="avatar-container">
                  <div id="avatar-preview" class="w-24 h-24 rounded-full overflow-hidden bg-gradient-to-tr from-blue-100 to-indigo-50 text-blue-700 flex items-center justify-center text-4xl font-bold border-2 border-white shadow-md">
                    ${user?.avatar ? `<img src="${APP_CONFIG.API_ORIGIN || 'http://localhost:3000'}${user.avatar}" class="w-full h-full object-cover" />` : userInitial}
                  </div>
                  <div class="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <span class="text-white text-2xl">📷</span>
                  </div>
                </div>
                <input type="file" id="avatar-input" accept=".jpg,.jpeg,.jfif,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif" hidden />
                <p class="text-xs text-slate-400 mt-1" id="avatar-status">Nhấp để đổi ảnh</p>
              </div>
              
              <form id="profile-form" class="flex-1 space-y-4">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label class="text-sm font-medium text-slate-700">Họ tên</label>
                    <input name="fullName" value="${escapeHtml(user?.fullName || '')}" required class="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-colors" placeholder="Nhập họ và tên..." />
                  </div>
                  <div>
                    <label class="text-sm font-medium text-slate-700">Mã sinh viên</label>
                    <input name="studentCode" value="${escapeHtml(user?.studentCode || '')}" class="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-colors" placeholder="VD: B21DCCN..." />
                  </div>
                </div>
                <div>
                  <label class="text-sm font-medium text-slate-700">Email</label>
                  <input value="${escapeHtml(user?.email || '')}" disabled class="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-500 cursor-not-allowed" />
                  <p class="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
                    <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    Email dùng để đăng nhập nên không thể thay đổi.
                  </p>
                </div>
                <div class="flex justify-end pt-2">
                  <button type="submit" id="btn-save-profile" disabled class="px-5 py-2.5 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm">
                    Lưu thông tin
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <!-- Bảo mật tài khoản -->
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div class="px-6 py-4 border-b border-slate-100 bg-slate-50">
            <h3 class="text-lg font-semibold text-slate-800">Bảo mật tài khoản</h3>
            <p class="text-sm text-slate-500 mt-0.5">Quản lý mật khẩu để bảo vệ tài khoản của bạn</p>
          </div>
          <div class="p-6">
            <form id="password-form" class="space-y-4 max-w-xl">
              <!-- Mật khẩu hiện tại -->
              <div>
                <label class="text-sm font-medium text-slate-700">Mật khẩu hiện tại</label>
                <div class="relative mt-1.5">
                  <input type="password" name="currentPassword" required class="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-colors" placeholder="••••••••" />
                  <button type="button" class="toggle-password absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                  </button>
                </div>
              </div>
              
              <!-- Mật khẩu mới -->
              <div>
                <label class="text-sm font-medium text-slate-700">Mật khẩu mới</label>
                <div class="relative mt-1.5">
                  <input type="password" name="newPassword" id="new-password" required minlength="6" class="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-colors" placeholder="••••••••" />
                  <button type="button" class="toggle-password absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                  </button>
                </div>
                <p class="text-xs text-slate-500 mt-1.5">Mật khẩu phải có ít nhất 6 ký tự.</p>
              </div>

              <!-- Xác nhận mật khẩu mới -->
              <div>
                <label class="text-sm font-medium text-slate-700">Xác nhận mật khẩu mới</label>
                <div class="relative mt-1.5">
                  <input type="password" name="confirmPassword" required minlength="6" class="w-full px-3 py-2.5 pr-10 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-100 focus:border-blue-500 transition-colors" placeholder="••••••••" />
                  <button type="button" class="toggle-password absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600">
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                  </button>
                </div>
              </div>
              
              <div class="pt-2">
                <button type="submit" class="px-5 py-2.5 bg-slate-800 text-white rounded-lg font-medium hover:bg-slate-900 transition-colors shadow-sm">
                  Cập nhật mật khẩu
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <!-- Cột Phải (1/3): Thông tin tài khoản -->
      <div class="space-y-6">
        <div class="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
          <h3 class="text-lg font-semibold text-slate-800 mb-4">Thông tin tài khoản</h3>
          <ul class="space-y-4">
            <li class="flex items-center justify-between border-b border-slate-50 pb-3">
              <span class="text-sm text-slate-500 flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"></path></svg>
                Vai trò
              </span>
              <span class="text-sm font-semibold text-slate-800">
                ${user?.role === 'ADMIN' ? 'Quản trị viên' : 'Học viên'}
              </span>
            </li>
            <li class="flex items-center justify-between border-b border-slate-50 pb-3">
              <span class="text-sm text-slate-500 flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                Trạng thái
              </span>
              <span class="text-xs font-semibold px-2 py-1 rounded-full ${user?.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
                ${user?.isActive ? 'Đang hoạt động' : 'Bị khóa'}
              </span>
            </li>
            <li class="flex items-center justify-between">
              <span class="text-sm text-slate-500 flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg>
                Ngày tham gia
              </span>
              <span class="text-sm font-medium text-slate-700">
                ${formatDate(user?.createdAt)}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>`;

// --- LOGIC 1: Disable / Enable Save Button in Profile Form ---
const profileForm = document.getElementById('profile-form');
const btnSaveProfile = document.getElementById('btn-save-profile');

const originalFullName = user?.fullName || '';
const originalStudentCode = user?.studentCode || '';

const checkProfileChanges = () => {
  const fd = new FormData(profileForm);
  const currentFullName = fd.get('fullName').trim();
  const currentStudentCode = fd.get('studentCode').trim();

  // Bật nút lưu nếu dữ liệu khác biệt
  if (currentFullName !== originalFullName || currentStudentCode !== originalStudentCode) {
    btnSaveProfile.disabled = false;
  } else {
    btnSaveProfile.disabled = true;
  }
};

// Lắng nghe sự thay đổi trên form
profileForm.addEventListener('input', checkProfileChanges);

profileForm.onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const updateData = {
    fullName: fd.get('fullName').trim(),
    studentCode: fd.get('studentCode').trim()
  };

  btnSaveProfile.disabled = true;
  const originalText = btnSaveProfile.textContent;
  btnSaveProfile.textContent = 'Đang lưu...';

  try {
    if (APP_CONFIG.USE_MOCK) {
      const db = Store.load();
      const u = db.users.find((x) => x.id === user.id);
      if (u) {
        u.fullName = updateData.fullName;
        u.studentCode = updateData.studentCode;
        Store.save(db);
        
        const sessionUser = JSON.parse(localStorage.getItem('sp_user') || '{}');
        sessionUser.fullName = updateData.fullName;
        sessionUser.studentCode = updateData.studentCode;
        localStorage.setItem('sp_user', JSON.stringify(sessionUser));
      }
      showToast('Đã cập nhật hồ sơ thành công (Mock)');
    } else {
      const res = await Api.users.updateProfile(updateData);
      
      const sessionUser = JSON.parse(localStorage.getItem('sp_user') || '{}');
      sessionUser.fullName = res.data.user.fullName;
      sessionUser.studentCode = res.data.user.studentCode;
      localStorage.setItem('sp_user', JSON.stringify(sessionUser));
      
      showToast('Đã cập nhật hồ sơ thành công');
    }
    
    // Reload sau khi lưu để cập nhật Avatar và dữ liệu header
    setTimeout(() => window.location.reload(), 1000);
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Lỗi cập nhật hồ sơ', 'error');
    btnSaveProfile.disabled = false;
    btnSaveProfile.textContent = originalText;
  }
};

// --- LOGIC 2: Toggle Password Visibility ---
document.querySelectorAll('.toggle-password').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = btn.previousElementSibling;
    if (input.type === 'password') {
      input.type = 'text';
      // Icon Eye-slash (ẩn mật khẩu)
      btn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"></path></svg>';
    } else {
      input.type = 'password';
      // Icon Eye (hiện mật khẩu)
      btn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>';
    }
  });
});

// --- LOGIC 3: Password Update Form ---
const passForm = document.getElementById('password-form');
if (passForm) {
  passForm.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const currentPassword = fd.get('currentPassword');
    const newPassword = fd.get('newPassword');
    const confirmPassword = fd.get('confirmPassword');

    if (newPassword.length < 6) {
      showToast('Mật khẩu mới phải dài ít nhất 6 ký tự', 'error');
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast('Xác nhận mật khẩu không khớp!', 'error');
      return;
    }

    const btn = e.target.querySelector('button[type="submit"]');
    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Đang xử lý...';

    try {
      if (APP_CONFIG.USE_MOCK) {
        showToast('Tính năng đổi mật khẩu chưa hỗ trợ ở chế độ Mock', 'error');
      } else {
        await Api.users.changePassword({ currentPassword, newPassword, confirmPassword });
        showToast('Đã cập nhật mật khẩu thành công!');
        e.target.reset(); // Xóa trắng các input
        
        // Reset type back to password for all inputs if toggled
        document.querySelectorAll('#password-form input').forEach(inp => inp.type = 'password');
        document.querySelectorAll('#password-form .toggle-password').forEach(btn => {
           btn.innerHTML = '<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>';
        });
      }
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Lỗi khi cập nhật mật khẩu', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  };
}

// --- LOGIC 4: Upload Avatar ---
const avatarContainer = document.getElementById('avatar-container');
const avatarInput = document.getElementById('avatar-input');
const avatarPreview = document.getElementById('avatar-preview');
const avatarStatus = document.getElementById('avatar-status');

if (avatarContainer && avatarInput) {
  avatarContainer.onclick = () => avatarInput.click();

  avatarInput.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const allowedAvatarTypes = ['image/jpeg', 'image/jpg', 'image/pjpeg', 'image/png', 'image/x-png', 'image/webp', 'image/avif'];
    const allowedAvatarExtensions = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'avif'];
    const fileExtension = (file.name.split('.').pop() || '').toLowerCase();
    if (!allowedAvatarTypes.includes(file.type) || !allowedAvatarExtensions.includes(fileExtension)) {
      showToast('Chi chap nhan anh JPG, PNG, WEBP hoac AVIF.', 'error');
      avatarInput.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      avatarInput.value = '';
      showToast('Kích thước ảnh tối đa 5MB.', 'error');
      return;
    }

    // Tạm thời hiển thị ảnh preview
    const objectUrl = URL.createObjectURL(file);
    avatarPreview.innerHTML = `<img src="${objectUrl}" class="w-full h-full object-cover" />`;
    avatarStatus.textContent = 'Đang tải lên...';
    avatarStatus.classList.replace('text-slate-400', 'text-blue-500');

    try {
      if (APP_CONFIG.USE_MOCK) {
        showToast('Không hỗ trợ upload ảnh ở chế độ Mock.', 'error');
        avatarStatus.textContent = 'Lỗi upload (Mock)';
        avatarStatus.classList.replace('text-blue-500', 'text-red-500');
        return;
      }

      const fd = new FormData();
      fd.append('avatar', file);

      const res = await Api.users.uploadAvatar(fd);
      
      // Update session storage
      const sessionUser = JSON.parse(localStorage.getItem('sp_user') || '{}');
      sessionUser.avatar = res.data.user.avatar;
      localStorage.setItem('sp_user', JSON.stringify(sessionUser));

      showToast('Đã cập nhật ảnh đại diện!');
      avatarStatus.textContent = 'Cập nhật thành công';
      avatarStatus.classList.replace('text-blue-500', 'text-green-500');

      // Tự động load lại trang để cập nhật ảnh trên header
      setTimeout(() => window.location.reload(), 1000);

    } catch (err) {
      console.error('Upload avatar lỗi:', err);
      showToast(err.message || 'Lỗi khi tải ảnh lên.', 'error');
      avatarStatus.textContent = 'Lỗi cập nhật';
      avatarStatus.classList.replace('text-blue-500', 'text-red-500');
      avatarInput.value = '';
    }
  };
}
