# Sprint 0: Nền móng

Đọc hết `PROJECT.md` trước. Chỉ làm sprint này.

## Mục tiêu
App trống chạy trên điện thoại Android thật bằng development build, có sẵn công cụ kiểm tra.

## Việc cần làm
1. Kiểm tra môi trường: Node, Git, JDK, Android SDK, `adb devices`. Báo thứ còn thiếu và cách cài trên Windows. Đừng tự cài phần mềm hệ thống khi chưa hỏi.
2. Tạo dự án Expo SDK 58 với TypeScript và `expo-router` ngay trong thư mục hiện tại. Giữ nguyên các file `.md` đang có.
3. Hỏi tôi package id (dạng `com.tencuaban.owlofi`). Nó không đổi được sau khi đưa lên cửa hàng.
4. Cài các thư viện trong mục 2 của `PROJECT.md`. Chưa cài thư viện thanh toán.
5. Cấu hình plugin `react-native-audio-api`:
   - `iosBackgroundMode: true`
   - `androidForegroundService: true`, `androidFSTypes: ["mediaPlayback"]`
   - quyền `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `POST_NOTIFICATIONS`
   - không có quyền thu âm
6. Bật TypeScript `strict`, ESLint, Jest. Thêm script `typecheck`, `lint`, `test`.
7. Tạo cấu trúc thư mục, `theme.ts`, `strings.ts`, `docs/DECISIONS.md`, `docs/TEST-LOG.md`.
8. Màn hình tạm: tên app và nút "Test tone" phát một âm nhỏ trong 1 giây.
9. Hướng dẫn tôi hai cách build: trên máy bằng `npx expo run:android`, hoặc trên mây bằng EAS.

## Không làm
Giao diện thật, cảnh, chạy nền.

## Xong khi
- [ ] `typecheck`, `lint`, `test` đều qua
- [ ] App mở được trên điện thoại Android thật
- [ ] Bấm "Test tone" nghe thấy tiếng
- [ ] Manifest sau khi build không có quyền `RECORD_AUDIO`
