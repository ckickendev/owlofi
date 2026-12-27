# Sprint 1: Lõi âm thanh 3 lớp

Đọc hết `PROJECT.md`, đặc biệt mục 4. Chỉ làm sprint này.

## Mục tiêu
Một cảnh phát đủ 3 lớp, lặp liền, tự đổi bài khi app đang mở.

## Việc cần làm
1. `scripts/make-placeholders.mjs`: tạo âm thanh tạm cho cảnh `rain-window`, có seed cố định:
   - 3 bài nhạc hợp âm chậm khác nhau rõ rệt, dễ phân biệt khi thử
   - 1 pad ngân dài
   - 1 tiếng mưa từ nhiễu đã lọc
2. `scripts/prepare-audio.mjs`: nhận WAV, tạo đoạn tuần hoàn, thêm 1 giây ở hai đầu, chỉnh độ to, xuất `.m4a` và cập nhật `manifest.json`. Cần `ffmpeg` thì hỏi tôi trước khi cài.
3. `scripts/check-audio.mjs`: báo lỗi nếu độ dài vượt giới hạn, đỉnh vượt 1.0, điểm nối có bước nhảy bất thường, hoặc manifest thiếu nguồn gốc hay giấy phép.
4. Hàm thuần có test: `levels.ts`, `drift.ts`, `sleepTimer.ts`.
5. `layers.ts`: tải bằng `decodeAudioData(require(...))`, lặp bằng `loop`, `loopStart`, `loopEnd`.
6. `trackRotation.ts`: đổi bài theo mục "Đổi bài nhạc".
7. `AudioEngine.ts`: `start(scene, mode)`, `pause()`, `resume()`, `stop()`, `setLevel(layer, v)`, `subscribe(listener)`.
8. `playerStore.ts` và màn hình debug: phát/dừng, 3 thanh trượt, tên bài đang phát, trạng thái, nút "Next track".

## Test bắt buộc (dùng bản giả của thư viện âm thanh)
- Gọi `start` hai lần liên tiếp không tạo nguồn trùng
- `stop` khi đang `starting` thì kết thúc ở `idle`
- Bài sau giải mã lỗi: bài hiện tại vẫn phát
- Bài cũ được giải phóng sau khi chuyển xong
- Không phát lại ngay bài vừa phát
- Đường cong Drift đúng ở 0, 0.4T, 0.7T, T và sau T

## Không làm
Drift trong engine, chạy nền, giao diện thật, nhạc thật.

## Xong khi
- [ ] Script kiểm tra và toàn bộ test đều qua
- [ ] Trên máy thật: nghe 10 phút bằng tai nghe, không thấy điểm nối ở pad và mưa
- [ ] Chuyển bài êm, không hụt tiếng
- [ ] Kéo thanh trượt nhanh không có tiếng lách tách
