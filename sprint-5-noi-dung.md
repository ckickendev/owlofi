# Sprint 5: Nhạc thật và đủ 4 cảnh

Đọc `PROJECT.md` và `MUSIC-BRIEF.md`. Chỉ làm sprint này.

## Mục tiêu
Thay âm thanh tạm bằng 12 bài nhạc, 4 pad, 4 ambience thật.

## Tôi làm
Tạo và chọn nhạc theo `MUSIC-BRIEF.md`, đặt file WAV vào `audio-source/<scene>/`, ghi nguồn gốc và giấy phép.

## AI làm
1. Chạy `prepare-audio` cho mọi file. Báo file nào bị cắt, quá to, quá nhỏ hoặc có đỉnh đột ngột.
2. Chỉnh độ to đồng đều giữa các bài và giữa các cảnh.
3. Không đưa `audio-source/` vào git hoặc vào app.
4. Hoàn thiện hình SVG cho `last-train`, `campfire`, `city-2am`.
5. Đổi cảnh khi đang phát: giảm, giải phóng cảnh cũ, tải cảnh mới, tăng. Không giữ hai cảnh trong RAM.
6. Cảnh lỗi file: báo nhẹ, các cảnh khác vẫn dùng được.
7. Màn hình giấy phép âm thanh lấy từ manifest.

## Xong khi
- [ ] Đổi cảnh 20 lần, RAM không tăng dần
- [ ] RAM âm thanh lúc cao nhất dưới 160 MB
- [ ] Dung lượng app được ghi vào báo cáo, mục tiêu dưới 120 MB
- [ ] Mọi file có nguồn gốc và giấy phép
- [ ] Tôi đã nghe hết từng bài và cả 4 lần Drift
