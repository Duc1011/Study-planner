# Website quản lý công việc & kế hoạch học tập — Sinh viên

Đồ án chuyên ngành Công nghệ phần mềm.

## Chạy dự án (Môi trường API thực)

1. Mở terminal vào thư mục `backend/`
2. Chạy `npm run db:push` để đồng bộ Prisma schema
3. Chạy `npm run db:seed` để nạp dữ liệu mẫu
4. Cấu hình SMTP trong `backend/.env` nếu muốn dùng chức năng lấy lại mật khẩu qua email
5. Chạy `npm run dev` để bật server Backend (cổng 3000)
6. Mở thư mục `frontend/` qua Live Server

Chi tiết: [frontend/README.md](frontend/README.md)

## Tài liệu thiết kế

Mục lục đầy đủ: **[docs/README.md](docs/README.md)**

| Tài liệu | Nội dung |
|----------|----------|
| [docs/01_REQUIREMENTS.md](docs/01_REQUIREMENTS.md) | Yêu cầu FR/NFR |
| [docs/02_SYSTEM_ARCHITECTURE.md](docs/02_SYSTEM_ARCHITECTURE.md) | Kiến trúc hệ thống |
| [docs/03_DATABASE_ERD.md](docs/03_DATABASE_ERD.md) | ERD & CSDL |
| [docs/04_API_SPECIFICATION.md](docs/04_API_SPECIFICATION.md) | REST API |
| [docs/SECURITY_AND_OPERATIONS.md](docs/SECURITY_AND_OPERATIONS.md) | Bảo mật, SMTP và vận hành |

## Cấu trúc

| Thư mục | Vai trò |
|---------|---------|
| `frontend/` | Giao diện web (HTML, Tailwind, JS) |
| `backend/` | API + Prisma schema |
| `docs/` | Báo cáo, sơ đồ, yêu cầu |

## Công nghệ

| Tầng | Stack |
|------|--------|
| Frontend | HTML, CSS, JavaScript, Tailwind CSS |
| Backend | Node.js, Express |
| Database | MongoDB |
| Auth | JWT |
| ORM | Prisma |
| Email | Nodemailer + SMTP Gmail |
