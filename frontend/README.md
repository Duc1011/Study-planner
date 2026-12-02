# Frontend — Study Planner

Giao diện website quản lý học tập (HTML + Tailwind CDN + JavaScript).

## Chạy thử

**Cách 1 (khuyên dùng):** VS Code → cài extension **Live Server** → chuột phải `index.html` → *Open with Live Server*

**Cách 2:** Mở trực tiếp `index.html` bằng trình duyệt (một số tính năng localStorage vẫn hoạt động).

## Tài khoản demo

- Email: `demo@student.edu.vn`
- Mật khẩu: `123456`

Hoặc **Đăng ký** tài khoản mới (dữ liệu riêng, chưa có mẫu).

## Cấu trúc

```
frontend/
  index.html          Trang landing
  pages/              Các màn sau đăng nhập
  assets/js/
    store.js          Dữ liệu mock (localStorage)
    auth.js           Đăng nhập / đăng ký
    layout.js         Sidebar + header
    pages/*.js        Logic từng trang
```

## Trang đã có

| Trang | Chức năng |
|-------|-----------|
| dashboard | Thống kê, tiến độ theo môn |
| tasks | CRUD, lọc, đổi trạng thái |
| subjects | CRUD môn học + màu |
| schedule | Lịch học + Lịch thi + Hạn nộp (Tích hợp ICS) |
| exams | (Đã gộp vào schedule) |
| calendar | (Đã gộp vào schedule) |
| notifications | Danh sách, đánh dấu đã đọc |
| profile | Sửa họ tên, mã SV, Đổi mật khẩu |

## Nối backend (Đã triển khai)

Hệ thống đã triển khai sẵn file `assets/js/api.js` để kết nối thẳng với Backend.

Trong `assets/js/config.js`:
```js
USE_MOCK: false, // Gọi REST API thay vì localStorage
API_BASE: 'http://localhost:3000/api/v1',
```

**Để chạy toàn bộ hệ thống với Backend:**
1. Mở terminal vào thư mục `backend/`
2. Chạy `npm run db:seed` để tạo dữ liệu mẫu (rất quan trọng)
3. Chạy `npm run dev` để bật server
4. Mở frontend qua Live Server như Cách 1.
