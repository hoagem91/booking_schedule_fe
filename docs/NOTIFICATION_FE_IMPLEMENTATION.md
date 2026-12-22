# Thông báo lịch hẹn trên FE

## Phạm vi

FE sử dụng API hộp thư của Examine để hiển thị thông báo đã lưu. Nguồn nghiệp vụ và luồng gửi email được mô tả trong [NOTIFICATION_KAFKA.md](../../examine/docs/NOTIFICATION_KAFKA.md).

Sau khi đặt hoặc hủy lịch thành công, FE làm mới số chưa đọc và danh sách đang mở. Thông báo hiển thị lấy từ BE. Kết quả đặt lịch và hủy lịch vẫn được hiển thị tại màn hình thao tác.

## Những phần đã thực hiện

- Thêm model và dịch vụ thông báo tại `src/app/models/notification.model.ts` và `src/app/services/notification/notification.service.ts`.
- Thêm chuông trên thanh đầu trang khi đăng nhập, kèm số chưa đọc và danh sách gần đây.
- Thêm trang `/profile/notifications`, hỗ trợ phân trang, lọc chưa đọc và đánh dấu tất cả đã đọc.
- Khi mở một thông báo chưa đọc, FE gọi API đánh dấu đã đọc. Thông báo lịch hẹn dẫn tới trang chi tiết lịch tương ứng.
- Làm mới thông báo sau khi đặt hoặc hủy thành công. Thêm liên kết xem thông báo ở màn hình kết quả.
- Hiển thị trạng thái lịch hẹn bằng tiếng Việt cho các nội dung có hậu tố trạng thái từ BE.
- Thêm trạng thái tải, danh sách trống, lỗi và nút thử lại.

## API được sử dụng

| Phương thức | Đường dẫn | Mục đích |
|---|---|---|
| GET | `/booking-schedule/api/notifications?page=0&size=20&unreadOnly=false` | Lấy danh sách |
| GET | `/booking-schedule/api/notifications/unread-count` | Lấy số chưa đọc |
| PATCH | `/booking-schedule/api/notifications/{id}/read` | Đánh dấu một thông báo |
| PATCH | `/booking-schedule/api/notifications/read-all` | Đánh dấu tất cả |

FE đọc dữ liệu trong `result` của phản hồi. Danh sách dùng `result.content` và thông tin `totalPages` để phân trang. `type` cùng `referenceId` được dùng để mở chi tiết lịch hẹn.

## Cập nhật và email

Khi thanh đầu trang hiển thị cho người đã đăng nhập, FE lấy số chưa đọc mỗi 30 giây. Danh sách đang mở được làm mới theo chu kỳ này. Sau thao tác thành công, FE yêu cầu cập nhật ngay. Bộ đếm thời gian dừng khi thanh đầu trang bị hủy.

Email tiếp tục do BE gửi qua Kafka và Brevo. FE hiển thị nội dung từ bảng thông báo thông qua API. Việc thư đến hộp thư phụ thuộc vào trạng thái gửi của Brevo.

## Chạy thử

1. Khởi động Examine với database và cấu hình theo tài liệu notification của BE.
2. Kiểm tra `proxy.conf.json` trỏ tới địa chỉ BE đang chạy. FE dùng đường dẫn tương đối `/booking-schedule`.
3. Chạy FE tại thư mục gốc

~~~powershell
npm start
~~~

4. Đăng nhập bằng tài khoản bệnh nhân, đặt lịch hợp lệ rồi mở chuông.
5. Mở thông báo để đánh dấu đã đọc và chuyển tới chi tiết lịch.
6. Hủy một lịch còn trong thời hạn được phép hủy, sau đó mở lại chuông hoặc trang thông báo.
7. Thử bộ lọc chưa đọc, phân trang và đánh dấu tất cả đã đọc.

## Kiểm thử

~~~powershell
npm run build
.\node_modules\.bin\ng.cmd test --configuration notifications --watch=false
~~~

Kiểm thử FE dùng phản hồi API mô phỏng. Để xác nhận toàn bộ luồng với MySQL, Kafka và Brevo, cần chạy các dịch vụ tương ứng.
Kết quả chạy nhóm notifications bằng Chrome Headless đạt 10/10 test. Nhóm kiểm tra API mô phỏng, trạng thái đọc, điều hướng, phân trang và lọc.

Cấu hình notifications chạy độc lập. Bộ test mặc định hiện có lỗi tham chiếu APP_ICONS trong app.spec.ts, cần xử lý riêng khi chạy toàn bộ bộ test.
