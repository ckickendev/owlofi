# Toàn bộ đặc tả và sprint

> Đọc hết để hiểu, nhưng chỉ làm Sprint 0 rồi dừng lại chờ tôi xác nhận. Mỗi sprint sau chỉ bắt đầu khi tôi yêu cầu. Nếu dự án chưa có PROJECT.md và MUSIC-BRIEF.md, hãy tạo chúng từ nội dung dưới đây.

---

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

---

# Hướng dẫn làm nhạc cho 4 cảnh

Cần 12 bài nhạc, 4 pad, 4 ambience. Tạo nhạc bằng ACE-Step trên máy bạn, trong repo `ACE-Step-1.5`. File `lofi.js` có sẵn trong repo cũng dùng được làm nhạc tạm.

## Quy tắc chung
- Không lời, không giọng người. Không có tiếng đột ngột, trống mạnh, hay nốt cao gắt.
- Nhạc: 60 đến 75 BPM, dài khoảng 2 phút. Ba bài trong một cảnh dùng cùng giọng hoặc giọng gần nhau.
- Pad: không nhịp, không giai điệu, cùng giọng với nhạc của cảnh để chồng lên nhau không bị chỏi.
- Mỗi mô tả tạo ít nhất 4 bản, giữ bản tốt nhất. Nghe hết bài trước khi giữ.
- Không ghi tên nghệ sĩ trong mô tả.

## Mô tả cho ACE-Step

| Cảnh | Giọng | Nhạc | Pad |
|---|---|---|---|
| Rain on the Window | F major | `lofi, soft felt piano, warm tape texture, very light brushed drums, mellow bass, intimate, late night, instrumental` | `ambient pad, soft warm synth, slow swells, no drums, no melody, dark, sleep, instrumental` |
| Last Train | D minor | `lofi, clean electric guitar, slow gentle drums, round bass, nostalgic, night travel, instrumental` | `ambient drone, muted guitar swells, long reverb, no drums, no melody, instrumental` |
| Campfire | G major | `soft acoustic guitar, warm strings, no drums, slow, peaceful, night in the forest, instrumental` | `warm low strings, sustained, almost still, no percussion, no melody, instrumental` |
| City at 2 AM | C minor | `slow jazz lofi, rhodes piano, upright bass, soft brushes, smoky, late night city, instrumental` | `rhodes pad, slow tremolo, deep warm synth, no drums, no melody, instrumental` |

Ba bài của một cảnh: giữ mô tả, đổi một nhạc cụ hoặc cảm xúc mỗi lần.

## Ambience
Mưa trên kính, tàu chạy trong đêm, lửa trại, thành phố xa xa. Ba cách, ưu tiên từ trên xuống:
1. Tự thu bằng điện thoại
2. Bản thu có giấy phép CC0 hoặc giấy phép thương mại. Lưu lại link và ảnh chụp giấy phép
3. Tạo bằng code (mưa làm khá tốt, tàu và thành phố khó hơn)

Tránh tiếng nói, tiếng còi, tiếng chuông rõ ràng.

## Trước khi dùng để bán
- Kiểm tra giấy phép của từng model ACE-Step đã dùng, không chỉ giấy phép của code
- Nghe lại xem có giống bài nào đã biết không
- Ghi vào manifest: tạo bằng công cụ gì, ngày nào, mô tả nào

---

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

---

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

---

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

---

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

---

# Sprint 4: Giao diện

Đọc hết `PROJECT.md`, đặc biệt mục 5. Chỉ làm sprint này.

## Mục tiêu
Mở app thấy muốn ở lại. Lúc buồn ngủ vẫn dùng được bằng một tay.

## Màn hình
**Chọn cảnh (`index`)**
- Các cảnh là khung cửa sổ lớn, vuốt ngang. Chạm là phát ở chế độ Chill.
- Cảnh nghe lần trước nằm đầu tiên.

**Đang phát (`player`)**
- Cảnh chiếm phần lớn màn hình
- Tên cảnh, chế độ, nút Play/Pause
- Nút chính: "I'm going to bed" khi ở Chill, "Back to music" khi ở Sleep
- Chọn thời gian Drift: 30, 45, 60 phút
- Kéo từ dưới lên: 3 thanh trượt Music, Warmth (pad), Outside (ambience) và hẹn giờ tắt

**Cài đặt (`settings`)**
- Keep it playing all night: hướng dẫn pin theo hãng máy
- Listening safely: để âm lượng thấp, vẫn nghe được báo thức
- Privacy, giấy phép âm thanh, phiên bản app

## Việc cần làm
1. Vẽ cảnh `rain-window` bằng SVG, có linh vật cú ngồi trên bậu cửa. Tham khảo `docs/web-demo.html`. 3 cảnh còn lại dùng hình tạm cùng bố cục.
2. Cảnh tối dần theo `driftProgress`. Hoạt ảnh dừng hẳn khi màn hình tắt hoặc app ra nền.
3. Ở Sleep, sau 20 giây không chạm: chỉ còn giờ và nút dừng, rất tối. Chạm lần đầu chỉ làm sáng lại.
4. Không có màn hình giới thiệu dài. Lần đầu mở app chỉ có một câu: "Pick a window. Stay as long as you like."
5. Trạng thái đang tải, lỗi, gián đoạn. Mỗi lỗi có một câu nói cách xử lý.
6. Nhớ cảnh, mức âm từng cảnh và thời gian Drift. Dữ liệu lưu có số phiên bản; dữ liệu hỏng thì về mặc định.
7. Màn hình debug chỉ có ở bản phát triển.

## Xong khi
- [ ] Từ lúc mở app tới lúc nghe tiếng chỉ cần một lần chạm
- [ ] Người chưa biết app tự tìm được nút đi ngủ, không cần chỉ
- [ ] Dùng được ở cỡ chữ 200%, trên màn hình rộng 360 dp, và với TalkBack
- [ ] Chạy lại bài thử 30 phút khóa màn hình, vẫn đạt

---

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

---

# Sprint 6: Làm chắc trước khi đưa người khác dùng

Đọc hết `PROJECT.md`. Không thêm tính năng. Chỉ làm sprint này.

## Mục tiêu
Bản dùng thử đủ tin cậy để đưa cho 5 người ngoài.

## Việc cần làm
1. Rà toàn bộ code theo `PROJECT.md`. Liệt kê chỗ sai lệch theo mức nghiêm trọng rồi sửa.
2. Thử tình huống xấu: bấm phát liên tục, đổi cảnh rất nhanh, bấm đi ngủ khi đang chuyển bài, máy bay, gần hết bộ nhớ, đổi múi giờ hoặc giờ mùa hè khi đang hẹn giờ, khởi động lại máy.
3. Đo và ghi vào `docs/TEST-LOG.md`: pin mất trong 8 giờ khóa màn hình, RAM, thời gian mở app, dung lượng.
4. Kiểm tra trợ năng: nhãn, thứ tự đọc, tương phản, cỡ chữ 200%.
5. Thêm "Copy diagnostics" trong cài đặt: chép phiên bản app, kiểu máy, bản Android và nhật ký 7 đêm vào bộ nhớ tạm. Không tự gửi đi đâu. Cần thư viện mới thì hỏi trước.
6. Icon và màn hình chờ theo màu của app, dùng linh vật cú.
7. Build bản release, cài lên máy thật, chạy lại toàn bộ bài thử của Sprint 2 và 3.
8. Viết `docs/BETA-GUIDE.md` bằng tiếng Anh, một trang, kèm 5 câu hỏi phản hồi.

## Xong khi
- [ ] Bản release qua hết bài thử, không chỉ bản phát triển
- [ ] Không còn lỗi mức nghiêm trọng
- [ ] Màn hình debug không có trong bản release

**CỔNG 2, tôi tự quyết định:**
- Tôi dùng 5 đêm
- 5 người vốn hay bật nhạc ban đêm dùng thử 7 đêm
- Ít nhất 3 người tự mở app từ 4 đêm trở lên, và nói sẽ trả tiền

Không đạt thì sửa sản phẩm, chưa làm thanh toán.

---

# Sprint 7: Thanh toán

Chỉ làm khi đã qua Cổng 2. Đọc hết `PROJECT.md` và tài liệu Expo của RevenueCat: https://www.revenuecat.com/docs/getting-started/installation/expo

## Mục tiêu
Bán gói Pro một cách minh bạch.

## Gói

| | Free | Pro |
|---|---|---|
| Cảnh | 1 (Rain on the Window) | Tất cả, gồm cảnh thêm sau này |
| Chill, Sleep, Drift | Có | Có |
| Phát cả đêm | Có | Có |

- `pro_yearly`: 29,99 USD/năm, thử 7 ngày
- `pro_lifetime`: 49,99 USD, mua một lần
- Entitlement: `pro`

Giá là giả định ban đầu, chưa được kiểm chứng.

## Việc cần làm
1. Cài `react-native-purchases`. Bọc trong `src/purchases/`, UI không gọi trực tiếp.
2. Khóa SDK lấy từ biến môi trường. **Khóa Test Store không được lọt vào bản release.** Thêm kiểm tra tự động cho việc này.
3. Màn hình mua:
   - Giá lấy từ cửa hàng, không ghi cứng
   - Nói rõ ngày bị trừ tiền và số tiền, ngay cạnh nút mua
   - Nút đóng thấy ngay
   - Có Restore purchases, điều khoản và chính sách riêng tư
   - Không đếm ngược, không giảm giá giả
4. Cảnh Pro ghi rõ "Pro" từ đầu và nghe thử được 60 giây. Chỉ mở màn hình mua khi người dùng chạm vào mua.
5. Nhắc trước khi hết dùng thử 2 ngày bằng thông báo trên máy. Hủy nhắc nếu đã hủy gói. Người dùng tắt thông báo thì nói rõ là sẽ không nhắc được.
6. Mất mạng: dùng trạng thái đã lưu. **Không bao giờ ngắt âm thanh giữa đêm vì lý do thanh toán.**
7. Hết Pro: cảnh Pro khóa lại ở lần phát sau, giữ nguyên cài đặt.

## Test bắt buộc
Mua thành công, bấm hủy, thanh toán chờ duyệt, khôi phục, hết hạn, mất mạng, hết hạn lúc đang phát.

## Xong khi
- [ ] Qua hết các trường hợp trên bằng Test Store
- [ ] Mua thử được bằng tài khoản thử nghiệm của Google Play
- [ ] Một người ngoài đọc màn hình mua và nói đúng khi nào bị trừ tiền, bao nhiêu

---

# Sprint 8: Phát hành trên Google Play

Đọc hết `PROJECT.md`. Kiểm tra yêu cầu hiện hành trên trang trợ giúp Play Console, vì chính sách hay thay đổi. Chỉ làm sprint này.

## Mục tiêu
App được duyệt thử nghiệm kín, rồi ra mắt.

## AI làm
1. Kiểm tra target API level, quyền trong manifest và chữ ký bản build.
2. Tạo cấu hình bản release và file AAB. Hướng dẫn tôi sao lưu khóa ký.
3. Soạn bằng tiếng Anh: tên, mô tả ngắn, mô tả dài, 6 ý cho ảnh chụp màn hình, ghi chú phiên bản. Không hứa chữa bệnh, không bịa số liệu.
4. Soạn chính sách riêng tư đúng với app thật, gồm cả RevenueCat nếu có. Ghi rõ đây là bản nháp cần tôi đọc lại.
5. Soạn sẵn câu trả lời cho Data safety, khai báo app sức khỏe nếu áp dụng, khai báo nội dung tạo bằng AI nếu cửa hàng yêu cầu, và lý do dùng foreground service `mediaPlayback` kèm kịch bản video minh họa.
6. Lập danh sách từng bước trong Play Console để tôi tự bấm.

## Tôi tự làm
- Tạo tài khoản nhà phát triển và trả phí
- Kiểm tra tên và nhãn hiệu trước khi nộp
- Đồng ý điều khoản, điền thuế và ngân hàng
- Tìm người thử: tài khoản cá nhân mới cần ít nhất 12 người tham gia liên tục 14 ngày

## Xong khi
- [ ] Bản thử nghiệm kín cài được từ Google Play
- [ ] Mua và khôi phục chạy đúng trên bản đó
- [ ] Mọi khai báo khớp với hành vi thật của app

## iOS, làm sau
Cần tài khoản Apple Developer. Build bằng EAS trên mây, không bắt buộc có máy Mac. Phải thử lại toàn bộ Sprint 2 và 3 trên iPhone thật, vì cách chạy nền khác Android.
