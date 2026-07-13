# Hệ thống quản lý đối tượng hưởng chính sách cấp xã

Ứng dụng React phục vụ trình diễn học thuật quy trình tiếp nhận, thẩm định, phê duyệt, ban hành quyết định, quản lý đối tượng hưởng và nguồn lực hỗ trợ ở cấp xã. Toàn bộ API, OCR, thông báo, chatbot, chữ ký số, sao lưu và lưu trữ tệp đều được mô phỏng trong trình duyệt; dự án không kết nối hệ thống nhà nước hay sử dụng dữ liệu cá nhân thật.

Nguồn yêu cầu được đối chiếu từ `context/Report3_Software Requirement Specification.docx`, bản DOCX revision 1, cập nhật ngày 13/07/2026. Do SRS gộp nhiều người xử lý dưới một actor, ứng dụng tách thành tám vai trò đăng nhập độc lập, trong đó có vai trò Văn thư – lưu trữ để thực hiện các bước ban hành và lưu trữ được mô tả trong SRS.

## Chạy dự án

Yêu cầu Node.js 20 trở lên và npm.

```bash
npm install
npm run dev
```

Mặc định Vite chạy tại `http://127.0.0.1:4173`. Mock API được bật mặc định; có thể cấu hình theo [.env.example](.env.example).

Các lệnh kiểm tra:

```bash
npm run lint
npm run test
npm run test:coverage
npm run build
npm run preview
```

## Tài khoản trình diễn

Mật khẩu chung: `Demo@123`.

| Tên đăng nhập | Vai trò           | Trang sau đăng nhập         |
| ------------- | ----------------- | --------------------------- |
| `citizen`     | Công dân          | `/citizen/dashboard`        |
| `reception`   | Cán bộ tiếp nhận  | `/reception/dashboard`      |
| `appraisal`   | Cán bộ thẩm định  | `/appraisal/dashboard`      |
| `head`        | Trưởng phòng      | `/division-head/dashboard`  |
| `leader`      | Lãnh đạo xã       | `/commune-leader/dashboard` |
| `records`     | Văn thư – lưu trữ | `/records/dashboard`        |
| `management`  | Cán bộ quản lý    | `/management/dashboard`     |
| `admin`       | Quản trị hệ thống | `/administration/dashboard` |

Không có tài khoản “Processing & Approval Officer” dùng chung. Quyền thẩm định, duyệt cấp phòng và phê duyệt/ký cuối được tách biệt và được kiểm tra ở menu, route, action panel và Mock API.

## Kiến trúc

Luồng dữ liệu chính:

```text
Trang React → feature hook → API service → Axios → MSW handler → mock store/localStorage
```

- `src/app`: providers, router và cấu hình điều hướng.
- `src/features`: các mô-đun theo vai trò/nghiệp vụ.
- `src/shared`: domain types, permission, messages và UI dùng chung.
- `src/services/api`: Axios client có thể thay Mock API bằng back-end thật.
- `src/mocks`: seed data tách biệt, store có persistence, handlers và kịch bản lỗi.
- `docs`: ma trận yêu cầu, phân quyền, route map và hướng dẫn trình diễn.

Mock state được lưu trong `localStorage`, vì vậy luồng hồ sơ có thể tiếp tục sau khi chuyển route hoặc tải lại trang. Xem cách đặt lại seed data và các kịch bản lỗi trong [docs/demo-guide.md](docs/demo-guide.md).

## Thư viện và mục đích

| Thư viện                      | Mục đích                                       |
| ----------------------------- | ---------------------------------------------- |
| React, React Router           | Giao diện component và route được bảo vệ       |
| Vite, TypeScript              | Toolchain phát triển, build và kiểu dữ liệu    |
| Ant Design                    | Hệ thống component UI duy nhất                 |
| Axios                         | HTTP client dùng chung                         |
| TanStack Query                | Trạng thái API, cache và invalidation          |
| React Hook Form, Zod          | Form và kiểm tra dữ liệu                       |
| MSW                           | Mock REST API có kiểm tra phân quyền/quy trình |
| Recharts                      | Biểu đồ dashboard/báo cáo khi cần              |
| Vitest, React Testing Library | Kiểm thử workflow, authorization và hành vi UI |
| ESLint, Prettier              | Phân tích tĩnh và định dạng mã nguồn           |

## Tài liệu truy vết

- [Ma trận yêu cầu](docs/frontend-requirement-matrix.md)
- [Ma trận vai trò – quyền](docs/role-permission-matrix.md)
- [Sơ đồ route](docs/route-map.md)
- [Hướng dẫn demo](docs/demo-guide.md)

Đây là hệ thống mô phỏng phục vụ học tập, không dùng cho quyết định hành chính thực tế.
