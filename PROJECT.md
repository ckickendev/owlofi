# PROJECT.md: Owlofi

Đặc tả gốc của dự án. AI phải đọc hết file này trước mỗi sprint. Nếu prompt sprint mâu thuẫn với file này, dừng lại và hỏi.

## 1. Sản phẩm

- **Một câu:** app nhạc và âm thanh ban đêm. Mở lên để chill một mình, rồi nhạc tự lắng dần thành tiếng mưa, tiếng lửa để bạn ngủ.
- **Người dùng:** người hay thức khuya một mình, thích lofi và ambient, thường để nhạc chạy khi đi ngủ.
- **Bối cảnh dùng:** 10 giờ đêm tới 3 giờ sáng, trong phòng riêng, đèn tối, có thể đang đọc, nghĩ ngợi, hoặc đã nằm xuống.
- **Cảm giác cần có:** như ngồi cạnh cửa sổ ban đêm. Yên, ấm, không ai đòi hỏi gì.
- **Tên:** "Owlofi" (owl + lofi, đọc là "ao-lô-phai") là tên đã chọn. Tên hiển thị vẫn chỉ khai báo ở một nơi, phòng khi phải đổi vì nhãn hiệu.
- **Linh vật:** một con cú đeo tai nghe. Ở chế độ Sleep, mắt cú khép dần theo Drift. Xem bản vẽ SVG trong `docs/web-demo.html`.
- **Ngôn ngữ giao diện:** tiếng Anh. Mọi chuỗi nằm trong `src/strings.ts`.

### Điểm khác biệt: Drift
App ngủ thường chỉ phát rồi tắt. App này **chuyển dần từ nhạc sang đệm êm, rồi chỉ còn âm thanh nền** trong 30 đến 60 phút, và âm thanh nền chạy tới sáng.

### Hai chế độ
| Chế độ | Khi nào | Âm thanh |
|---|---|---|
| **Chill** | Còn thức, muốn thư giãn | Nhạc đổi bài liên tục, kèm âm thanh nền |
| **Sleep** | Đi ngủ | Bắt đầu như Chill, rồi Drift đưa về âm thanh nền |

Đang ở Chill, bấm **"I'm going to bed"** là chuyển sang Sleep, không ngắt tiếng.

### Cảnh (scene)
Mỗi cảnh có 3 lớp: 3 bài nhạc, 1 lớp đệm (pad), 1 âm thanh nền (ambience). Bản đầu có 4 cảnh:

| id | Tên hiện trong app | Không khí |
|---|---|---|
| `rain-window` | Rain on the Window | Mưa ngoài cửa sổ, đèn bàn, piano mềm |
| `last-train` | Last Train | Toa tàu vắng, đường ray đều đều, guitar |
| `campfire` | Campfire | Lửa tí tách, đêm trong rừng, đàn dây ấm |
| `city-2am` | City at 2 AM | Thành phố xa xa, đèn đường, Rhodes và jazz chậm |

### Không làm trong bản đầu
Tạo nhạc AI trong app, tài khoản, máy chủ, quảng cáo, analytics, mạng xã hội, theo dõi giấc ngủ, thu âm, báo thức, kể chuyện, bản web, widget.

### Không được nói trong app
Không hứa chữa mất ngủ, lo âu, trầm cảm hay cô đơn. Không nói âm thanh có tác dụng y khoa. Không bịa đánh giá, số người dùng hay nghiên cứu.

## 2. Công nghệ

| Phần | Chọn |
|---|---|
| Nền | Expo SDK 58 (React Native 0.88), TypeScript `strict` |
| Điều hướng | `expo-router` |
| Âm thanh | `react-native-audio-api` 1.x |
| Hình và chuyển động | `react-native-svg`, `react-native-reanimated` |
| Trạng thái | `zustand` + `persist` |
| Lưu trên máy | `expo-sqlite/kv-store` |
| Kiểm thử | `jest-expo`, `@testing-library/react-native` |
| Build | Development build. **Không dùng Expo Go**, vì thư viện âm thanh không chạy trong đó |
| Nền tảng | Android trước. Giữ code chạy được trên iOS, nhưng chỉ nói "đã chạy trên iOS" khi đã build và thử thật |

Quy tắc phiên bản:
- Cài thư viện native bằng `npx expo install <tên>`. Không tự gõ số phiên bản.
- Trước khi dùng một API, đọc tài liệu của đúng phiên bản đang cài và file `.d.ts` trong `node_modules`. Không đoán tên hàm.
- Không thêm thư viện ngoài bảng này nếu chưa nêu lý do và được đồng ý.

Tài liệu cần đọc:
- https://docs.expo.dev/versions/latest/
- https://docs.swmansion.com/react-native-audio-api/docs/fundamentals/getting-started
- https://docs.swmansion.com/react-native-audio-api/docs/other/audio-api-plugin
- https://docs.swmansion.com/react-native-audio-api/docs/system/audio-manager
- https://docs.swmansion.com/react-native-audio-api/docs/system/playback-notification-manager
- https://docs.swmansion.com/react-native-audio-api/docs/sources/audio-buffer-source-node
- https://docs.swmansion.com/react-native-audio-api/docs/utils/decoding

## 3. Cấu trúc thư mục

```
app/                     màn hình expo-router, chỉ ghép UI
  _layout.tsx
  index.tsx              chọn cảnh
  player.tsx             đang phát
  settings.tsx
src/
  audio/
    AudioEngine.ts       lớp duy nhất được chạm vào react-native-audio-api
    layers.ts            một lớp âm thanh: nguồn, gain, lặp
    trackRotation.ts     chọn và nối bài nhạc tiếp theo
    drift.ts             hàm thuần: đường cong Drift
    levels.ts            hàm thuần: thanh trượt -> gain
    sleepTimer.ts        hàm thuần: giờ tắt
    types.ts
  scenes/scenes.ts       danh sách cảnh, đọc từ manifest
  state/                 playerStore.ts, settingsStore.ts
  components/
  theme.ts
  strings.ts
assets/audio/<scene>/    music-1..3, pad, ambience
assets/audio/manifest.json
scripts/                 script Node xử lý và kiểm tra âm thanh
docs/
  DECISIONS.md           quyết định kỹ thuật và lý do
  TEST-LOG.md            kết quả thử trên máy thật
  web-demo.html          trang giới thiệu, tham khảo màu, linh vật và Drift
```

- Component không gọi thư viện âm thanh trực tiếp. Luồng: UI -> store -> `AudioEngine`.
- `AudioEngine` không import React.
- File dài quá khoảng 200 dòng thì tách theo trách nhiệm.

## 4. Thiết kế âm thanh

### Sơ đồ
```
musicA, musicB -> trackFade -> musicUser -> musicDrift --+
pad (lặp)      ------------->  padUser   -> padDrift   --+-> masterGain -> destination
ambience (lặp) ------------->  ambUser   -> ambDrift   --+
```
Mỗi lớp có hai gain riêng: `User` theo thanh trượt, `Drift` theo thời gian. Người dùng kéo thanh trượt không được phá lịch Drift.

### File âm thanh
- Nhạc: tối đa 120 giây. Pad: tối đa 90 giây. Ambience: khoảng 60 giây.
- Định dạng phát hành: AAC `.m4a`, để app không quá nặng.
- **Mọi file đều phải lặp liền được.** AAC có thể thêm khoảng đệm ở đầu và cuối, nên làm như sau:
  1. Tạo đoạn tuần hoàn dài đúng `L` giây (trộn đuôi vào đầu bằng equal-power crossfade)
  2. Xuất file gồm: 1 giây cuối của đoạn + cả đoạn + 1 giây đầu của đoạn
  3. Phát với `loopStart = 1`, `loopEnd = 1 + L`, bắt đầu từ giây 1
  4. Vì nội dung tuần hoàn, độ lệch nhỏ do codec không tạo ra tiếng hở
- Nếu cách này không đạt khi đo trên máy, chuyển lớp đó sang WAV hoặc FLAC và ghi lại lý do.
- `manifest.json` ghi cho mỗi file: id, tên, `L`, nguồn gốc, giấy phép. Thiếu một mục là lỗi.

### Đổi bài nhạc
- Bài sau được giải mã trước khoảng 20 giây rồi nối bằng crossfade 6 giây. Xong thì bỏ bài cũ khỏi bộ nhớ.
- Xoay vòng 3 bài, không lặp lại bài vừa phát.
- Bài sau chưa sẵn sàng hoặc bị lỗi: bài hiện tại lặp tiếp. **Không bao giờ để im lặng.**

### Drift
`T` là thời gian Drift: 30 (mặc định), 45 hoặc 60 phút. Giá trị là hệ số nhân, nối bằng đường cong mượt:

| Thời điểm | Nhạc | Pad | Ambience |
|---|---|---|---|
| 0 | 1.0 | 0.0 | 1.0 |
| 0.4 T | 0.7 | 0.6 | 1.0 |
| 0.7 T | 0.0 | 1.0 | 0.9 |
| T | 0.0 | 0.0 | 0.8 |
| Sau T | 0.0 | 0.0 | 0.8 |

- Ở Chill: nhạc 1.0, pad 0.0, ambience 1.0.
- Lên lịch Drift bằng `AudioParam` trên đồng hồ `AudioContext`, không dùng `setTimeout`.
- Bấm dừng tạm thì Drift dừng theo; phát lại thì đi tiếp từ chỗ cũ.
- Nhạc về 0 thì dừng hẳn việc đổi bài và giải phóng bộ nhớ nhạc. Pad về 0 thì giải phóng pad.
- Có nút "Back to music" để quay lại Chill.

### Mức âm
- Thanh trượt `v` từ 0 đến 1, gain = `v * v * max`. `max`: nhạc 0.45, pad 0.25, ambience 0.20. File có đỉnh không quá 1.0, nên tổng không quá 0.9.
- Mặc định: nhạc 70%, pad 70%, ambience 60%. Nhớ riêng theo từng cảnh.
- Kéo thanh trượt: chuyển mượt khoảng 80 ms. Bắt đầu: tăng trong 3 giây. Dừng: giảm trong 1 giây. Đổi cảnh: giảm rồi tăng, tổng dưới 3 giây.

### Trạng thái
`idle | starting | playing | paused | interrupted | error`

Bấm phát nhiều lần liên tiếp không được tạo nguồn âm thanh trùng.

### Hẹn giờ tắt
- Off (mặc định, chạy tới khi bấm dừng), 1 h, 2 h, 4 h, 8 h.
- Lưu `endAt` theo giờ thật. Lên lịch giảm âm 60 giây cuối và `stop()` trên đồng hồ `AudioContext`.
- Sau gián đoạn, tính lại từ `endAt`. Đã quá giờ thì không phát lại.

### Chạy nền
- Android: foreground service loại `mediaPlayback` và thông báo media có Play/Pause.
- iOS: background mode `audio`, session category `playback`.
- Cuộc gọi hoặc app khác chiếm âm thanh: chuyển `interrupted`. Chỉ tự phát lại khi hệ thống báo nên phát lại và người dùng chưa bấm dừng.
- Rút tai nghe hoặc mất Bluetooth: **tạm dừng**. Không được bật ra loa ngoài giữa đêm.
- Vuốt tắt app khỏi danh sách gần đây: dừng hẳn, không để lại service.

### Bộ nhớ
Âm thanh giải nén, stereo 48 kHz, tốn khoảng 23 MB mỗi phút. Chỉ giữ một cảnh trong RAM, và hai bài nhạc cùng lúc chỉ trong lúc chuyển bài. Mục tiêu: riêng âm thanh dưới 160 MB lúc cao nhất.

## 5. Giao diện

Chỉ có giao diện tối.

| Tên | Mã màu | Dùng cho |
|---|---|---|
| night | `#141a2e` | nền |
| deep | `#0d1222` | khối nội dung, màn hình Sleep |
| line | `#323c5c` | viền |
| text | `#ece8df` | chữ chính |
| soft | `#b3b6c6` | chữ phụ |
| lamp | `#f2b36b` | nút chính, chế độ Chill |
| moon | `#93a9dd` | chế độ Sleep |
| ink | `#1a1408` | chữ trên nút màu lamp |

- Mỗi cảnh là một khung cửa sổ vẽ bằng SVG: mưa, cảnh qua cửa tàu, lửa, đèn thành phố. Chuyển động rất chậm.
- Khi Drift tiến tới, cảnh tối dần theo âm thanh.
- Font hệ thống. Chữ nội dung từ 16 trở lên, tôn trọng cỡ chữ của máy.
- Vùng chạm tối thiểu 48 x 48. Nút chính nằm trong tầm ngón cái. Tương phản chữ ít nhất 4.5:1.
- Máy bật giảm chuyển động thì cảnh đứng yên.
- Giọng văn ngắn, ấm, không sến. Không nhắc "you're lonely". Không pop-up, không khuyến mãi, không xin đánh giá vào ban đêm.

## 6. Riêng tư

- Dữ liệu chỉ nằm trên máy. Không xin quyền micro, vị trí hay danh bạ.
- Quyền thông báo chỉ xin khi bấm phát lần đầu, kèm một câu giải thích. Từ chối thì vẫn phát được.
- Không ghi khóa bí mật vào code hoặc git.

## 7. Quy tắc làm việc cho AI

1. Mỗi lần chỉ làm một sprint. Không làm trước việc của sprint sau.
2. Trước khi code: tóm tắt kế hoạch trong tối đa 10 dòng, nêu file sẽ tạo hoặc sửa.
3. Làm từng bước nhỏ. Chạy `npx tsc --noEmit`, lint và test trước khi báo xong.
4. **Không nói "đã thử trên máy thật" nếu chưa thử.** Ghi rõ: đã chạy tự động, hay cần người dùng tự kiểm tra. Không nói nhạc hay hoặc dở, vì AI không nghe được.
5. Gặp lỗi thì tìm nguyên nhân. Không xóa test, không tắt kiểm tra kiểu, không dùng `any` để lỗi biến mất.
6. Quyết định kỹ thuật quan trọng ghi vào `docs/DECISIONS.md`.
7. Cuối sprint: commit với tên `sprint-N: <mô tả>`, rồi báo cáo:
   - Đã làm gì
   - Kiểm tra tự động nào đã chạy, kết quả ra sao
   - Người dùng cần tự thử gì, từng bước
   - Còn thiếu hoặc rủi ro gì
8. Dừng lại sau báo cáo, chờ người dùng xác nhận.
