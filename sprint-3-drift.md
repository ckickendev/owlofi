# Sprint 3: Chill, Sleep và Drift

Đọc hết `PROJECT.md`, đặc biệt phần Drift. Đây là điểm khác biệt của app. Chỉ làm sprint này.

## Mục tiêu
Từ nhạc trôi dần về tiếng mưa mà người nghe không nhận ra lúc nào nó đổi.

## Việc cần làm
1. Thêm chế độ `chill` và `sleep` vào engine. `goToSleep(minutes)` và `backToMusic()` chạy khi đang phát, không ngắt tiếng.
2. Lên lịch cả ba đường Drift bằng `AudioParam`. Nếu thư viện thiếu loại đường cong cần dùng, chia thành nhiều đoạn thẳng ngắn.
3. Dừng tạm và phát lại: Drift đi tiếp đúng chỗ.
4. Đổi thời gian Drift giữa chừng: đi mượt từ mức hiện tại, không nhảy mức.
5. Khi nhạc về 0: ngừng đổi bài và giải phóng bộ nhớ nhạc. "Back to music" thì tải lại và tăng dần trong 5 giây.
6. Store cung cấp `driftProgress` từ 0 đến 1 để giao diện dùng.
7. Chế độ thử trong bản phát triển: chạy Drift 30 phút trong 60 giây để nghe nhanh.

## Test bắt buộc
- Kéo thanh trượt giữa lúc Drift không làm hỏng lịch
- `goToSleep` rồi `backToMusic` nhiều lần không để lại lịch cũ
- Dừng tạm 10 phút giữa Drift rồi phát lại: tiến độ không nhảy
- Hẹn giờ tắt xảy ra trước khi Drift xong: vẫn tắt êm

## Không làm
Giao diện thật, thêm cảnh.

## Xong khi
- [ ] Nghe bản 60 giây: thứ tự đúng nhạc, pad, mưa
- [ ] Nghe bản 30 phút thật với màn hình khóa: không có chỗ nào giật mình
- [ ] Một đêm đầy đủ ở chế độ Sleep, sáng dậy vẫn còn tiếng mưa
