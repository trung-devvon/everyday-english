# Quy ước giao diện

- Dùng Neubrutalism (Neo-Brutalism UI) cho các trang và thành phần mới.
- Trắng và đen là chủ đạo. Dùng vàng nhạt và xanh lam cho nút chính hoặc nội dung cần nhấn.
- Ưu tiên viền đen rõ, góc ít bo và bóng đổ cứng. Dùng React, shadcn/ui và Tailwind.
- Thêm `cursor-pointer` cho nút, liên kết và các phần tử bấm được. Dùng `cursor-not-allowed` cho nút bị vô hiệu hóa. Giữ trạng thái focus dễ thấy khi dùng bàn phím.

## Đọc dự án và dữ liệu

- Khi có `graphify-out/graph.json`, truy vấn Graphify trước nếu cần dò luồng mã hoặc quan hệ giữa module. Sau đó chỉ mở file liên quan. Dùng `graphify update .` sau khi sửa mã.
- Bộ JSON học tiếng Anh nằm trong `data/`. Trong `data/study_modes.json`, các đường dẫn `./…` trỏ tới tệp cùng thư mục.
- Dùng lệnh bên dưới để lấy thống kê hoặc bản ghi khớp. Không in nguyên file, đoạn dài hoặc dữ liệu trong `dist/` vào ngữ cảnh AI. Khi chỉ cần xem cấu trúc, đọc một đoạn đầu tệp đủ lấy tối đa 3 bản ghi mẫu.
- `node scripts/search-data.mjs --stats` xem số lượng. `node scripts/search-data.mjs --query "đặt vé" --domain travel --limit 3` tra cứu. Giới hạn tối đa 20 kết quả, mặc định 5. Thêm `--id voc_available` để xem một mục đầy đủ.
- Trang chính nhúng ngày đầu ở bước build và tải dữ liệu riêng khi chọn ngày khác. Trang `/tra-cuu/` tải chỉ mục khi truy cập, rồi tải từng nhóm chi tiết khi chọn kết quả. Sửa JSON gốc và chạy lại build để cập nhật dữ liệu xuất bản.
- Đặt mã trang và dữ liệu theo tính năng trong `src/features/`. Dùng `src/app/` cho điều hướng, `src/components/ui/` cho giao diện dùng chung và `scripts/` cho xử lý dữ liệu lúc build.
- Tính năng mới kiểm tra JSON tại lúc nhận dữ liệu, chỉ tải phần cần cho màn hình và chạy `pnpm typecheck`. Kiểm tra bàn phím, màn hình nhỏ, trạng thái tải, rỗng, lỗi và khôi phục tiến độ trước khi hoàn tất.
