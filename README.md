# Lab 1 — Architecting Latency Hiding

## Thông tin bài nộp

- Sinh viên: **Lê Hồng Thái**
- Mã sinh viên: **N23DCCN054**
- Email trường: **n23dccn054@student.ptithcm.edu.vn**
- Đơn vị: Khoa Công nghệ Thông tin 2, Học viện Công nghệ Bưu chính Viễn thông – Phân viện TP. Hồ Chí Minh
- Môn học: **INT1405 – Hệ thống Phân tán**

Ứng dụng minh họa yêu cầu thực hành Lecture 01: so sánh form kiểm tra tại server với form kiểm tra tại client khi thời gian chờ lớn.

## Chạy ứng dụng

Từ thư mục chứa file chạy, dùng Python 3.10 trở lên. Trên Windows dùng `py -m venv .venv` và thay `.venv/bin/python` bằng `.venv\Scripts\python.exe`.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Mở http://127.0.0.1:5000. Giao diện tối cùng phong cách Lab 2: hai form A/B và phần so sánh ở trên, bảng kết quả phía dưới, nằm trong một màn hình laptop. Bảng dài cuộn riêng trong khung. Trên màn hình nhỏ, dùng thanh A · Server / B · Client / Kết quả / So sánh ở dưới để chuyển khu vực. Dừng bằng Ctrl+C. Những lần chạy tiếp chỉ cần lệnh `.venv/bin/python app.py` trong thư mục Lab1.

## Kiến trúc

- `app.py`: Flask phục vụ trang web và API `POST /api/register`, luôn kiểm tra lại dữ liệu tại server.
- `templates/index.html`: hai form cùng trường nhập, dùng `novalidate` để kiểm soát thí nghiệm.
- `static/app.js`: kiểm tra tại client, gọi API, đo thời gian, tổng hợp và xuất CSV.
- `static/style.css`: dashboard tối, tương phản rõ, chiều cao theo màn hình; dùng font hệ thống, không tải font bên ngoài.
- Không có DB và không tạo tài khoản. Server không lưu hoặc in email/mật khẩu. Bảng kết quả chỉ lưu số liệu trong bộ nhớ trình duyệt, mất khi tải lại trang.

## Kịch bản demo

1. Chọn độ trễ 1.000 ms. Bấm **Điền dữ liệu sai** để hai form có cùng đầu vào.
2. Bấm **Thử đăng ký** ở A, chờ kết quả. Làm tương tự ở B.
3. A gửi HTTP và chờ khoảng 1 giây. B phản hồi lỗi tại client mà không gửi HTTP.
4. Lặp lại mỗi form ít nhất 5 lần. Bảng tính trung bình riêng cho dữ liệu sai ở cùng mức delay; lỗi kết nối không tính vào trung bình.
5. Đổi mức delay sang 0 / 500 / 2.000 / 3.000 ms và lặp lại.
6. Bấm **Điền dữ liệu hợp lệ**, thử A và B. Cả hai đều phải chờ server; không kết luận mọi thao tác của B đều nhanh hơn.
7. Thử riêng email sai, mật khẩu ngắn, xác nhận không khớp và các trường trống.
8. Xuất CSV để đưa số liệu vào báo cáo. Có thể mở DevTools → Network để kiểm chứng B không gửi `/api/register` khi dữ liệu sai.

## Quy tắc kiểm tra

- Email bắt buộc, có dạng đơn giản `tên@miền.đuôi`; đây không phải bộ kiểm tra toàn bộ chuẩn email.
- Mật khẩu ít nhất 8 Unicode code point (Python `len`, JavaScript `Array.from`).
- Xác nhận bắt buộc và phải giống mật khẩu, không trim mật khẩu.
- API trả 200 khi hợp lệ, 422 khi dữ liệu đăng ký sai, 400 khi cấu trúc JSON hoặc delay sai.
- Mức delay là số nguyên 0–3.000 ms; API giới hạn request 16 KiB.

## Phép đo và giới hạn

`performance.now()` đo thời gian từ khi xử lý sự kiện submit đến lúc cập nhật kết quả vào giao diện (không phải thời điểm pixel thực sự được vẽ lên màn hình). Kết quả bao gồm validation, thời gian HTTP nếu có và xử lý phản hồi. Dao động nhỏ giữa các lần là bình thường.

`time.sleep` trong backend mô phỏng thời gian chờ một yêu cầu; **không phải giả lập mạng WAN thực** và không đo RTT thuần túy. Khi nhập sai, client validation bỏ được một lượt hỏi server. Khi dữ liệu đúng, server vẫn phải kiểm tra lại và xử lý yêu cầu.

Giả định sai được minh họa trực tiếp: **“Latency is zero”** trong 8 giả định sai của hệ thống phân tán. Chuyển kiểm tra định dạng về client giảm tác động của độ trễ nhưng không làm mạng hết trễ hoặc thay thế kiểm tra tại server.

## Gợi ý báo cáo

1. Mục tiêu và sơ đồ hai luồng A/B.
2. Môi trường chạy, mức delay, dữ liệu đầu vào, số lần đo.
3. Bảng kết quả CSV và trung bình cùng nhóm dữ liệu/cùng delay.
4. Giải thích vì sao B nhanh với dữ liệu sai, còn dữ liệu đúng vẫn chờ.
5. Liên hệ latency hiding, code migration và giả định “Latency is zero”; nêu giới hạn mô phỏng.

## Sơ đồ tách kiểm tra client/server

```text
A: Trình duyệt → POST /api/register → Flask kiểm lại → Phản hồi
B: Trình duyệt kiểm định dữ liệu
   ├─ Sai  → Hiện lỗi tại chỗ, không gửi HTTP
   └─ Đúng → POST /api/register → Flask kiểm lại → Phản hồi
```

## Minh chứng

- [Ảnh chụp thực nghiệm](evidence/demo.png)
- [Số liệu đo CSV](evidence/measurements.csv)
