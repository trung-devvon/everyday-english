# Kế hoạch Everyday English

- **Nền tảng.** Tổ chức mã theo bài học, flashcard và tra cứu. Kiểm tra kiểu TypeScript và hợp đồng JSON bằng Zod. Mỗi trang tải mã và dữ liệu khi người học mở.
- **Lộ trình.** Cho chọn tuần và ngày từ `study_plan.json`. Chỉ tải bài của ngày được chọn, nối từ, cụm từ và hội thoại theo ID. Giữ ngày đang học khi quay lại.
- **Ôn tập.** Lưu vị trí và thẻ đã nhớ bằng IndexedDB. Thêm hàng đợi thẻ cần ôn và ghi lần ôn tiếp theo. Giữ tiến độ đã lưu sau khi nâng cấp.
- **Tra cứu.** Ưu tiên khớp chính xác, gợi ý khi gõ sai, lọc theo chủ đề, loại và cấp độ. Tải ví dụ khi chọn kết quả và giới hạn số hàng hiển thị khi cuộn.
- **Tiêu chí cho tính năng mới.** Giữ viền, bóng cứng và màu hiện tại. Kiểm tra màn hình nhỏ, bàn phím và chế độ giảm chuyển động. Có trạng thái tải, rỗng và lỗi. Kiểm tra dữ liệu mẫu, lượng tải theo trang và tiến độ sau khi tải lại.
