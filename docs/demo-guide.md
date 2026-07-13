# Hướng dẫn trình diễn

Tài liệu này mô tả cách chạy, tài khoản mẫu, cơ chế Mock API, dữ liệu giả và các luồng trình diễn của **Hệ thống quản lý đối tượng hưởng chính sách cấp xã**. Đây là hệ thống học thuật độc lập, không kết nối VNeID hoặc hệ thống chính phủ thật và không dùng dữ liệu cá nhân thật.

## 1. Nguồn yêu cầu

- Nguồn chính: `context/Report3_Software Requirement Specification.docx`.
- Tên tài liệu: _Report 3 – Software Requirement Specification_.
- Mốc tài liệu: Hanoi, July 2026.
- Metadata bản được phân tích: DOCX revision 1, modified 2026-07-13.
- Bảng Record of Changes đang trống và tài liệu không ghi số phiên bản nghiệp vụ riêng. Vì vậy, dự án ghi nhận đây là bản SRS mới nhất có trong `context/` tại thời điểm triển khai.
- Khi SRS và phần làm rõ actor khác nhau, dự án áp dụng thứ tự ưu tiên trong `AGENTS.md`: actor group chỉ phục vụ tài liệu; quyền đăng nhập được gán cho concrete system role.

## 2. Tài khoản demo

Tất cả tài khoản dưới đây dùng chung mật khẩu không nhạy cảm: `Demo@123`.

| Tên đăng nhập | Vai trò hiển thị        | System role            | Trang sau đăng nhập         |
| ------------- | ----------------------- | ---------------------- | --------------------------- |
| `citizen`     | Công dân                | `CITIZEN`              | `/citizen/dashboard`        |
| `reception`   | Cán bộ tiếp nhận        | `RECEPTION_OFFICER`    | `/reception/dashboard`      |
| `appraisal`   | Cán bộ thẩm định        | `APPRAISAL_OFFICER`    | `/appraisal/dashboard`      |
| `head`        | Trưởng phòng            | `HEAD_OF_DIVISION`     | `/division-head/dashboard`  |
| `leader`      | Lãnh đạo xã             | `COMMUNE_LEADER`       | `/commune-leader/dashboard` |
| `records`     | Cán bộ văn thư, lưu trữ | `RECORDS_CLERK`        | `/records/dashboard`        |
| `management`  | Cán bộ quản lý          | `MANAGEMENT_OFFICER`   | `/management/dashboard`     |
| `admin`       | Quản trị hệ thống       | `SYSTEM_ADMINISTRATOR` | `/administration/dashboard` |

Có thể đăng nhập bằng tên đăng nhập ở bảng trên. Bộ chuyển nhanh tài khoản, nếu được bật, chỉ xuất hiện khi chạy development và không xuất hiện trong production build. `PROCESSING_APPROVAL_OFFICER` là actor-group identifier, không phải tài khoản demo và không được gán cho người dùng.

## 3. Cài đặt và chạy

Yêu cầu: Node.js LTS và npm.

### 3.1 Cài dependencies

Khi repository đã có `package-lock.json`:

```bash
npm ci
```

Trong lần khởi tạo đầu tiên, nếu lockfile chưa tồn tại:

```bash
npm install
```

### 3.2 Chạy development

```bash
npm run dev
```

Theo cấu hình dự án, Vite mở tại `http://127.0.0.1:4173`. Nếu cổng đã được sử dụng, terminal sẽ hiển thị cổng thay thế.

### 3.3 Kiểm tra chất lượng

```bash
npm run lint
npm run test
npm run test:coverage
npm run build
```

Script `npm run test` đã được cấu hình chạy một lần bằng `vitest run` để phù hợp CI và bàn giao.

### 3.4 Xem production build

```bash
npm run preview
```

Theo cấu hình dự án, Vite Preview mở tại `http://127.0.0.1:4174`.

### 3.5 Biến môi trường

Sao chép `.env.example` thành `.env.local` khi cần tùy chỉnh:

```dotenv
VITE_API_BASE_URL=/api
VITE_ENABLE_MOCK_API=true
```

Để chạy bản demo độc lập, giữ `VITE_ENABLE_MOCK_API=true`. Khi đặt `false`, ứng dụng cần một back-end tương thích với các typed REST contracts; front-end không tự chuyển sang đọc seed data trực tiếp.

## 4. Mock API và lưu trạng thái

Ứng dụng sử dụng luồng dữ liệu sau:

```text
Page/Component
→ feature hook
→ API service
→ Axios client
→ HTTP /api request
→ MSW handler
→ mutable mock store
```

- MSW chặn request dưới `/api` và trả response giống REST API thay thế được.
- Seed data bất biến được tách khỏi mutable state. Khi chạy lần đầu hoặc reset, mutable store được sao chép lại từ seed.
- Mutable mock state, session demo và scenario đang chọn được lưu trong `localStorage`; vì vậy workflow tiếp tục qua reload và qua các lần đăng nhập role khác trong cùng browser profile.
- Các tab trong cùng browser profile dùng chung dữ liệu. Browser profile, thiết bị hoặc origin khác không tự đồng bộ với nhau.
- Mock handlers có độ trễ để UI thể hiện loading, disabled, retry và progress states.
- Mọi mutation hợp lệ cập nhật store dùng chung, invalidates query liên quan và ghi processing history/audit log.
- Handler kiểm tra authentication, concrete role, permission, data scope và workflow stage; ẩn nút hoặc route guard không thay thế kiểm tra phía Mock API.
- OCR, Email, SMS, AI Chatbot, chữ ký số, file storage, backup và restore đều được mô phỏng qua service interface. Không có API key, chứng thư, token hoặc secret thật trong source hay `localStorage`.
- Authentication token/session chỉ có giá trị trình diễn phía client, không đại diện cho cơ chế bảo mật production.

## 5. Kịch bản Mock API

Mặc định ứng dụng dùng kịch bản `Thành công`. Trong development, bộ chọn kịch bản Mock cho phép chuyển trạng thái có chủ đích; test suite cũng chọn scenario trực tiếp để kết quả không ngẫu nhiên.

| Scenario               | Mục đích trình diễn                    | Kết quả mong đợi                                                            |
| ---------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| `success`              | Happy path và dữ liệu có sẵn           | Request hoàn thành sau độ trễ mô phỏng, state được cập nhật                 |
| `empty`                | Danh sách không có dữ liệu             | Bảng/list hiển thị empty state và `Không có dữ liệu.`                       |
| `validation-error`     | Sai trường hoặc thiếu trường bắt buộc  | HTTP 422, lỗi tại field và message đúng SRS                                 |
| `business-error`       | Vi phạm quy tắc nghiệp vụ              | HTTP 409, ví dụ duplicate hồ sơ, thiếu số dư hoặc thiếu tồn kho             |
| `forbidden`            | Sai role, permission, scope hoặc stage | HTTP 403 và `Bạn không có quyền thực hiện thao tác này.`                    |
| `server-error`         | Lỗi server/network                     | HTTP 500 hoặc network error, có retry state, không lộ lỗi nội bộ            |
| `ocr-failure`          | OCR không khả dụng                     | Hiển thị lỗi OCR và cho phép nhập thủ công                                  |
| `signature-failure`    | Ký số mô phỏng thất bại                | Quyết định giữ trạng thái chưa ký, có thể thử lại                           |
| `notification-failure` | Email/SMS không khả dụng               | In-app notification/state chính vẫn lưu; yêu cầu gửi ngoài được xếp pending |
| `backup-failure`       | Backup/restore thất bại                | Progress chuyển failed, state nghiệp vụ không bị thay đổi một phần          |

Scenario chỉ điều khiển các request liên quan; ví dụ `ocr-failure` không làm hỏng policy search. Chuyển lại `success` hoặc reset dữ liệu để tiếp tục luồng chuẩn.

## 6. Reset dữ liệu mẫu

### 6.1 Từ giao diện

Trong development, chọn **Đặt lại dữ liệu demo** tại khu vực công cụ demo. Hành động này:

1. Hiển thị hộp xác nhận.
2. Đăng xuất session hiện tại.
3. Xóa mutable mock store và scenario tùy chỉnh của origin hiện tại.
4. Sao chép lại seed data nguyên bản.
5. Đặt scenario về `success` và tải lại ứng dụng.

### 6.2 Reset thủ công

Nếu UI không thể mở do dữ liệu trình duyệt cũ:

1. Mở Browser DevTools.
2. Chọn **Application** → **Storage**.
3. Chọn **Clear site data** cho origin đang chạy.
4. Reload trang.

Không cần xóa source code, `node_modules` hoặc chạy lại `npm install`. Reset chỉ tác động dữ liệu demo của browser origin hiện tại.

Nên reset trước mỗi buổi thuyết trình hoặc trước khi chạy lại một workflow từ đầu. Backup do Admin tạo trong một phiên cũng bị xóa khi reset về seed.

## 7. Luồng end-to-end: hồ sơ công dân đến lưu trữ

Luồng dưới đây sử dụng cùng một browser profile để mọi role thấy state đã thay đổi.

### 7.1 Nộp hồ sơ

1. Reset seed, đăng nhập `citizen`.
2. Mở **Tra cứu chính sách**, chọn một chính sách đang active, effective và published.
3. Chạy **Kiểm tra điều kiện hưởng**. Kết quả chỉ là đánh giá sơ bộ, không thay thế thẩm định chính thức.
4. Chọn **Nộp hồ sơ**, điền thông tin người nộp/hộ gia đình và tải đủ giấy tờ bắt buộc.
5. Có thể **Lưu nháp**, mở lại và chỉnh sửa; sau đó chọn **Gửi hồ sơ**.
6. Kiểm tra mã hồ sơ, notification mới và timeline ở **Hồ sơ của tôi**.

Kết quả: public status là `Submitted`; internal `workflowStage` là `INTAKE`; `currentHandlerRole` là `RECEPTION_OFFICER`.

### 7.2 Tiếp nhận, số hóa và OCR

1. Đăng xuất, đăng nhập `reception`.
2. Mở **Danh sách hồ sơ tiếp nhận** và tìm mã hồ sơ vừa tạo.
3. Kiểm tra tính đầy đủ; tải thêm tài liệu tại quầy nếu cần.
4. Mở **OCR và kiểm tra kết quả**, chạy OCR, sửa trường confidence thấp và xác nhận. Dữ liệu OCR chưa được officer xác nhận không được dùng làm dossier chính thức.
5. Xuất/xem **Phiếu tiếp nhận**.
6. Chuyển hồ sơ sang thẩm định.

Kết quả: public status chuyển `Under Review`; internal stage chuyển `APPRAISAL`; processing history lưu người thực hiện, role, stage cũ/mới, thời gian và ghi chú.

### 7.3 Yêu cầu và nộp bổ sung

Có hai action riêng, không dùng chung một permission:

- `RECEPTION_OFFICER` yêu cầu bổ sung khi kiểm tra completeness ở stage `INTAKE`.
- `APPRAISAL_OFFICER` yêu cầu bổ sung khi đánh giá chứng cứ/eligibility ở stage `APPRAISAL`.

Để trình diễn:

1. Tại stage phù hợp, officer chọn **Yêu cầu bổ sung**, nhập lý do, danh sách giấy tờ và deadline.
2. Đăng nhập `citizen`, mở notification hoặc hồ sơ có status `Supplement Required`.
3. Chọn **Bổ sung hồ sơ**, tải tài liệu và gửi trước deadline.
4. Hồ sơ quay lại đúng queue/stage đã phát sinh yêu cầu; không tự chuyển sang role tiếp theo.

Deadline hết hạn, thiếu reason/document list hoặc request từ sai stage phải bị Mock API từ chối.

### 7.4 Thẩm định, duyệt cấp phòng và duyệt cuối

1. Đăng nhập `appraisal`, mở **Hồ sơ chờ thẩm định**.
2. Kiểm tra hồ sơ, OCR, điều kiện; chạy/kiểm tra benefit calculation; lưu kết luận.
3. Chọn **Trình Trưởng phòng**. Appraisal Officer không có action của Head hoặc Commune Leader.
4. Đăng nhập `head`, mở queue cấp phòng, xem application, appraisal result và calculation.
5. Chọn **Chuyển Lãnh đạo xã**. Head có thể reject với lý do khi flow cho phép nhưng không có final signing.
6. Đăng nhập `leader`, mở queue phê duyệt cuối, xem toàn bộ hồ sơ và ý kiến cấp phòng.
7. Thực hiện final approval và ký số mô phỏng.

Mỗi lần reject/return yêu cầu lý do. Invalid transition, action lặp lại hoặc action của sai role phải trả business/authorization error thay vì chỉ ẩn nút.

### 7.5 Ban hành, công bố và lưu trữ

1. Sau khi ký, đăng nhập `records`.
2. Mở **Quyết định chờ ban hành**, kiểm tra signed decision và metadata.
3. Ban hành văn bản với document code duy nhất.
4. Công bố kết quả cho công dân và lưu trữ dossier.
5. Đăng nhập lại `citizen` để xem notification, kết quả và quyết định đã công bố.

Commune Leader ký; Records Clerk ban hành/công bố/lưu trữ. Records Clerk không có quyền thẩm định, duyệt cấp phòng hoặc ký số.

### 7.6 Tạo hồ sơ người hưởng

1. Đăng nhập `management` sau khi quyết định đã valid/issued.
2. Mở **Danh sách đối tượng hưởng** và chọn tạo từ approved application chưa được liên kết.
3. Kiểm tra identity, category, policy/rule version và support information rồi lưu.
4. Xem beneficiary detail, household information và benefit history.
5. Thử status update; thay đổi ảnh hưởng quyền lợi bắt buộc reason, effective date và evidence.

Hệ thống phải chặn duplicate active beneficiary hoặc nguồn hồ sơ chưa approved/verified.

## 8. Luồng chính sách và quy tắc hưởng

1. Đăng nhập `head`.
2. Mở **Danh mục chính sách**, tạo một policy draft với code, category, legal basis, issuer, effective period, applicable area và document scope.
3. Mở **Quy tắc hưởng**, tạo eligibility conditions, parameters, rate/formula và chạy test calculation.
4. Kích hoạt phiên bản hợp lệ và công khai policy.
5. Đăng nhập `citizen`; policy mới phải xuất hiện trong tra cứu, eligibility checker và knowledge base mô phỏng của chatbot.
6. Tạo phiên bản rule mới để thay đổi rate/formula. Rule version đã dùng cho calculation lịch sử không được sửa trực tiếp.
7. Thử deprecate rule hoặc deactivate policy; pending applications/dependencies phải làm action bị chặn hoặc được lên lịch.

Không có hard delete policy/rule. Public portal chỉ hiển thị policy active, effective và published.

## 9. Luồng nhà tài trợ, kinh phí, kho và cấp phát

1. Đăng nhập `management`, tạo Sponsor mới; thử nhập lại cùng organization/contact để thấy duplicate business error.
2. Ghi nhận Funding Record có amount dương và evidence. Draft thiếu evidence không làm tăng available balance.
3. Phân bổ kinh phí cho beneficiary/program; thử amount lớn hơn balance để thấy lỗi không đủ số dư.
4. Tiếp nhận support item từ sponsor; item chưa lập phiếu nhập chưa trở thành available stock.
5. Lập và post **Phiếu nhập kho**; inventory on-hand tăng đúng một lần, double-post bị chặn.
6. Tạo **Kế hoạch phân bổ vật phẩm**. Reserved quantity không vượt available stock sau các reservation hiện có.
7. Thực hiện **Cấp phát vật phẩm**; actual quantity không vượt reserved quantity.
8. Xem **Lịch sử cấp phát**, inventory transaction và beneficiary benefit history; ba nơi phải phản ánh cùng mutation.
9. Nếu recipient vắng mặt, đánh dấu chưa giao để giữ reservation hoặc trả hàng về available stock theo lựa chọn được hỗ trợ.
10. Đăng nhập `citizen` và xác nhận đã nhận vật phẩm từ notification/deep link thuộc chính citizen đó.

Sponsor, funding, receipt, allocation và distribution history không được hard delete. Correction dùng reversal/adjustment record có reason và audit.

## 10. Luồng báo cáo

1. Đăng nhập một officer có quyền report, ví dụ `management`.
2. Mở **Báo cáo**, chọn report type, period và data scope được phép.
3. Preview generated data, nhập nhận xét và **Lưu nháp**.
4. Mở lại draft, cập nhật rồi **Gửi báo cáo**.
5. Thử edit hoặc delete sau khi submit; Mock API phải từ chối vì submitted report đã locked.
6. Export Excel/PDF và xem export metadata trên detail.

Reception, Appraisal, Head, Leader và Management dùng component báo cáo chung nhưng mỗi concrete role chỉ thấy report type/data scope của mình. Chỉ Draft Report có Delete theo SRS; các record khác trong hệ thống không tự động có delete action.

## 11. Luồng quản trị, audit, backup và restore

1. Đăng nhập `admin`.
2. Mở **Quản lý người dùng**, tạo account demo tạm, gán một concrete role và kiểm tra duplicate/required validation.
3. Deactivate account rồi thử login để thấy account inactive bị từ chối. User được deactivate, không hard delete.
4. Mở **Vai trò/Phân quyền**, thay đổi permission và xác minh navigation, direct route, action và Mock API handler cùng áp dụng thay đổi.
5. Mở **Nhật ký hệ thống**, filter theo actor/action/object/severity; thử mutation audit log phải bị từ chối vì log immutable.
6. Mở **Cấu hình tích hợp**, chạy health check Email/SMS/OCR. Credential chỉ hiển thị masked state, không phải secret thật.
7. Tại **Sao lưu**, chọn type/scope và chạy Backup Now; theo dõi queued → running → completed và mở Backup History.
8. Tạo một mutation sau backup, ví dụ account tạm hoặc config change.
9. Mở **Khôi phục**, chọn backup restore-ready, xác nhận và theo dõi progress.
10. Kiểm tra domain state quay về snapshot; restore action vẫn có audit record append-only.

Backup/restore chỉ mô phỏng browser-side snapshot, không tạo hoặc ghi đè database/file hệ thống thật.

## 12. Assumptions và cách giải quyết xung đột

### 12.1 Ownership của Policy/Benefit Rule

SRS có ba mô tả không đồng nhất: UC-48..54/Screen Authorization giao policy cho Management Officer; một số screen description gọi System Administrator; public publishing gắn với actor group xử lý/phê duyệt. Theo actor clarification và minimum screen coverage trong `AGENTS.md`, demo áp dụng:

- `HEAD_OF_DIVISION`: xem/tạo/cập nhật/deactivate/publish policy và cấu hình/deprecate benefit rule.
- `MANAGEMENT_OFFICER`: beneficiary và donor/resource; chỉ đọc policy khi một workflow cần tham chiếu.
- `SYSTEM_ADMINISTRATOR`: workflow/system/service configuration; không tự có policy mutation.
- `APPRAISAL_OFFICER` và `COMMUNE_LEADER`: không có policy configuration nếu không được gán permission rõ ràng.

### 12.2 Tách Supplement Request

SRS giao supplement cho cả Reception và grouped Processing Officer ở các stage khác nhau. Demo giữ hai permission/action độc lập:

- Intake completeness supplement thuộc Reception.
- Appraisal evidence/eligibility supplement thuộc Appraisal.

Citizen bổ sung xong quay về stage và handler role đã yêu cầu; không dùng một action chung có thể chạy ở mọi status.

### 12.3 Records Clerk

SRS có các bước/màn hình “Administrative Clerk/Cán bộ lưu trữ”, official document issuance, result publication và archive nhưng danh sách concrete role tối thiểu không tách rõ. Demo thêm `RECORDS_CLERK` làm role thứ tám để bảo đảm separation of duties:

- Commune Leader final-approves và digitally signs.
- Records Clerk issues, publishes và archives.
- Records Clerk không được appraise, head-review hoặc sign.

Nếu không tách role này, quyền post-sign dễ bị gán nhầm cho Appraisal/Head/Leader và tạo combined approval role trái contract.

### 12.4 Public status và internal workflow stage

Public application status dùng để công dân hiểu tiến độ; internal stage dùng để xác định queue và quyền hành động. Demo không đổi public status chỉ để chuyển queue.

Ví dụ:

| Public status         | Internal `workflowStage`        | `currentHandlerRole`    |
| --------------------- | ------------------------------- | ----------------------- |
| `Submitted`           | `INTAKE`                        | `RECEPTION_OFFICER`     |
| `Supplement Required` | `INTAKE` hoặc `APPRAISAL`       | Role đã gửi yêu cầu     |
| `Under Review`        | `APPRAISAL`                     | `APPRAISAL_OFFICER`     |
| `Under Review`        | `HEAD_REVIEW`                   | `HEAD_OF_DIVISION`      |
| `Under Review`        | `FINAL_APPROVAL` hoặc `SIGNING` | `COMMUNE_LEADER`        |
| `Approved`            | `RECORDS_ISSUANCE`              | `RECORDS_CLERK`         |
| `Decision Issued`     | `RESULT_PUBLICATION`            | `RECORDS_CLERK`         |
| `Archived`            | `ARCHIVED`                      | không có active handler |

Mỗi transition ghi actor identity, job title/role, action, previous/new status và stage, timestamp, comment/reason.

### 12.5 Các assumption khác

- Benefit termination cần reason/effective date/evidence và approval; reason death phải hoàn tất funeral allowance eligibility check trước khi kết thúc.
- Submitted report là immutable snapshot; chỉ draft được update/delete.
- Public eligibility và chatbot chỉ cung cấp hướng dẫn sơ bộ, không phải quyết định hành chính.
- System Administrator không mặc nhiên xem/chỉnh dữ liệu nghiệp vụ nếu không có permission tương ứng.
- Không triển khai hard delete nếu SRS chỉ nêu create/read/update/deactivate/deprecate/reversal.
- External service failures không được làm mất mutation chính đã lưu; notification thất bại được xếp pending để retry.

## 13. Dữ liệu giả trong seed

Toàn bộ dữ liệu là synthetic và chỉ dành cho demo. Seed nên bao gồm:

- Công dân/beneficiary với tên phổ biến hư cấu, Citizen ID dạng demo, số điện thoại `0900000xxx`, email thuộc miền reserved `.example`; không sao chép người thật.
- Policy mẫu như `CS-BTXH-001`, `CS-NCC-002`: draft, active unpublished, active published/effective, expired/inactive và policy có pending dependency.
- Application mẫu theo từng stage: draft, submitted/intake, supplement tại intake, pending appraisal, supplement tại appraisal, pending head review, pending final approval, signed waiting issuance, issued và archived.
- Beneficiary: Active NCC, Suspended BTXH, Terminated, hồ sơ cần funeral allowance check, hồ sơ chưa có benefit history và verified legacy dossier.
- Sponsor cá nhân/tổ chức giả; Funding Record đủ/thiếu balance; funding draft thiếu evidence.
- Support item như gạo, nhu yếu phẩm, áo ấm; received-but-unposted receipt, posted stock, reserved/low stock, partially distributed plan và pending recipient confirmation.
- Report draft của từng officer scope, submitted locked report và export-failure scenario.
- Audit logs cho login, create/update, workflow transition, reject, sign, export, permission change, backup và restore.
- Backup running/completed/failed, restore-ready snapshot và backup corrupt để kiểm tra error state.

Mã, email, số điện thoại, địa chỉ, document preview và file metadata trong seed đều là dữ liệu giả. Không nhập dữ liệu cá nhân thật khi trình diễn.

## 14. Gợi ý trình diễn nhanh

Nếu thời gian hạn chế, dùng thứ tự sau:

1. Citizen policy search → eligibility → submit.
2. Reception OCR → receipt → handoff.
3. Appraisal → Head → Leader sign.
4. Records issue/publish/archive.
5. Citizen nhận kết quả; Management tạo beneficiary.
6. Management chạy inbound inventory → allocation → distribution.
7. Admin mở audit log và chạy backup/restore progress.
8. Chuyển `forbidden` hoặc `ocr-failure` để chứng minh error/degraded states, sau đó reset.

## 15. Kết quả xác minh tại thời điểm bàn giao

- `npm run lint -- --max-warnings=0`: đạt.
- `npm test`: 4 test files, 35/35 test đạt.
- `npm run test:coverage`: đạt; báo cáo được sinh trong `coverage/`.
- `npm run build`: đạt; Vite production bundle được sinh trong `dist/`.
- Dev server, các deep link mẫu và `mockServiceWorker.js`: HTTP 200.
- Giới hạn môi trường: backend trình duyệt tích hợp không có browser khả dụng trong phiên bàn giao. Vì vậy kiểm tra live pixel, resize desktop/tablet/mobile và browser console phải được lặp lại khi bề mặt trình duyệt tích hợp hoạt động. Hạng mục này được ghi `Blocked` tại `ENV-LIMIT-IAB` trong ma trận, không bị bỏ qua hoặc tuyên bố đã hoàn tất.
