# Sprint 2: Chạy cả đêm

Đọc hết `PROJECT.md`. Đây là sprint rủi ro nhất. Đọc tài liệu AudioManager, PlaybackNotificationManager và audio-api-plugin trước khi code. Chỉ làm sprint này.

## Mục tiêu
Tắt màn hình, để 8 tiếng, âm thanh vẫn chạy và nhạc vẫn đổi bài.

## Việc cần làm
1. Cấu hình session: iOS category `playback`; trên cả hai nền tảng bật theo dõi gián đoạn.
2. Thông báo media có Play/Pause, tên cảnh và tên chế độ. Đồng bộ hai chiều với store. Tắt nút tua.
3. Xin quyền thông báo khi bấm phát lần đầu. Bị từ chối thì vẫn phát.
4. Xử lý gián đoạn: `AudioManager.observeAudioInterruptions('gain')` và sự kiện `interruption` (có `type` và `shouldResume`).
5. Xử lý rút tai nghe: sự kiện `routeChange` với lý do `OldDeviceUnavailable`.
   **Rủi ro đã biết:** tài liệu ghi trên Android sự kiện `routeChange` chỉ phát trong một "session", và session đó có vẻ chỉ có ở chế độ `inCommunication`, vốn dành cho cuộc gọi. Hãy thử trên máy thật ngay đầu sprint. Nếu không nhận được sự kiện khi phát nhạc bình thường, đừng bật `inCommunication`. Hãy viết một Expo module nhỏ lắng nghe `ACTION_AUDIO_BECOMING_NOISY`, và báo tôi trước khi làm.
6. Kiểm tra việc đổi bài khi màn hình khóa. Nếu JS bị làm chậm, lên lịch trước bằng đồng hồ `AudioContext`.
7. Hẹn giờ tắt theo mục 4 của `PROJECT.md`. Hết giờ thì dọn thông báo, về `idle`.
8. Nhật ký mỗi đêm, chỉ lưu trên máy: giờ bắt đầu, giờ kết thúc, lý do (`user`, `timer`, `interruption`, `route`, `error`, `unknown`), số lần đổi bài. Ghi dấu sống mỗi 60 giây. Lần mở sau, phiên chưa có kết thúc thì ghi `unknown` với giờ của dấu sống cuối.
9. Viết `docs/OVERNIGHT-TEST.md`: các bước thử cả đêm và lệnh `adb` để xem service, media session, và giả lập Doze.
10. Hỏi tôi dùng máy gì, rồi viết hướng dẫn ngắn để hãng máy đó không tắt app chạy nền.

## Test bắt buộc
- Hết gián đoạn: phát lại chỉ khi được phép
- Người dùng bấm dừng trong lúc gián đoạn: không tự phát lại
- Mất tai nghe: `paused`
- Hẹn giờ 1 h, gián đoạn 10 phút: vẫn tắt đúng `endAt`
- Đã quá `endAt` khi hết gián đoạn: không phát lại

## Không làm
Drift, giao diện thật, thanh toán.

## Xong khi (tôi tự thử trên máy thật)
- [ ] 30 phút khóa màn hình, rút sạc, vẫn chạy và có đổi bài
- [ ] Cuộc gọi đến giữa chừng được xử lý đúng
- [ ] Rút tai nghe: âm thanh dừng, loa ngoài không kêu
- [ ] Hẹn giờ 1 h tắt êm
- [ ] **Hai đêm liên tiếp, mỗi đêm ít nhất 7 tiếng, không dừng giữa chừng**

**CỔNG 1:** chưa đạt dòng cuối thì không sang Sprint 3. Nếu thất bại, tìm nguyên nhân từ nhật ký và `adb logcat`, rồi đề xuất tối đa 2 phương án.
