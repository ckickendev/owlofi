# Bộ prompt dựng app nhạc ban đêm bằng React Native

**App là gì:** mở lên để chill một mình ban đêm, rồi nhạc tự lắng dần thành tiếng mưa, tiếng lửa để ngủ. Tên: Owlofi.

## Cách dùng

1. Tạo thư mục mới cho app, ngoài repo ACE-Step, ví dụ `C:\LOCAL-AI\night-app`.
2. Chép `PROJECT.md` và `MUSIC-BRIEF.md` vào đó, và chép `reference/web-demo.html` vào `docs/web-demo.html`.
3. Mở thư mục bằng một AI **sửa được file và chạy được lệnh** (Claude Code, Cursor, Codex...).
4. Dán prompt mở đầu bên dưới, rồi dán nội dung `sprint-0-nen-mong.md`.
5. Tự thử theo mục "Xong khi". Đạt rồi mới dán sprint tiếp theo. Nên mở phiên chat mới cho mỗi sprint.

Nếu AI không đọc được file, dùng `ALL-IN-ONE.md`. Đừng yêu cầu nó làm hết trong một lần.

## Prompt mở đầu (dán đầu mỗi phiên)

```
Bạn là kỹ sư React Native cấp cao, có kinh nghiệm về âm thanh chạy nền trên Android và iOS.

Đọc hết PROJECT.md, docs/DECISIONS.md và docs/TEST-LOG.md nếu có, rồi xem git log gần đây.
Sau đó tóm tắt trong tối đa 8 dòng: app là gì, đang ở sprint nào, rủi ro lớn nhất là gì.

Tuân thủ mục 7 của PROJECT.md. Chỉ làm sprint tôi giao, không làm trước.
Không đoán API: đọc tài liệu và file .d.ts của phiên bản đang cài.
Không nói đã thử trên máy thật nếu chưa thử.
Có điều gì mâu thuẫn hoặc thiếu thì hỏi trước khi code.

Trả lời tôi bằng tiếng Việt. Code, tên biến và giao diện app dùng tiếng Anh.
Chờ tôi gửi prompt của sprint.
```

## Kế hoạch

| Sprint | Kết quả | Vì sao ở vị trí này |
|---|---|---|
| 0. Nền móng | App trống chạy trên máy thật | Phát hiện lỗi môi trường sớm |
| 1. Lõi âm thanh | 3 lớp, tự đổi bài | Phần chính của sản phẩm |
| 2. Chạy cả đêm | 2 đêm không dừng | Rủi ro lớn nhất |
| **Cổng 1** | **Đạt mới đi tiếp** | |
| 3. Drift | Nhạc lắng dần thành tiếng mưa | Điểm khác biệt |
| 4. Giao diện | Chọn cảnh, một chạm là phát | |
| 5. Nhạc thật | 4 cảnh, 12 bài | Làm nhạc song song từ Sprint 1 được |
| 6. Làm chắc | Bản cho người ngoài thử | |
| **Cổng 2** | **3/5 người dùng đều và muốn trả tiền** | Tránh làm thanh toán cho app không ai mua |
| 7. Thanh toán | Gói năm và trọn đời | |
| 8. Phát hành | Lên Google Play | |

## Prompt kiểm tra (dán sau mỗi sprint, tốt nhất trong phiên mới)

```
Hãy review code của sprint vừa xong như một người chưa từng tham gia.
Đọc PROJECT.md và file sprint, xem git diff của sprint, chạy typecheck, lint và test.
Với từng dòng trong "Xong khi", ghi: ĐẠT kèm bằng chứng, CHƯA ĐẠT, hoặc CẦN NGƯỜI THỬ.
Tìm kỹ: phát trùng nguồn, im lặng khi đổi bài, dừng ở nền, Drift nhảy mức, hẹn giờ sai,
rò bộ nhớ, lỗi bị nuốt mất, việc làm ngoài phạm vi.
Chỉ báo cáo, xếp theo mức nghiêm trọng. Chưa sửa gì.
```

## Prompt sửa lỗi

```
Lỗi: <chuyện gì xảy ra>
Đúng ra phải: <mong đợi>
Các bước lặp lại: <1, 2, 3>
Máy: <kiểu máy, bản Android>
Log hoặc ảnh: <dán vào>

Tìm nguyên nhân gốc trước và cho tôi xem bằng chứng. Viết test tái hiện lỗi nếu được,
rồi sửa ít nhất có thể. Nếu sau 2 lần thử vẫn chưa xong thì dừng lại, nói những gì đã loại trừ.
```

## Việc bạn phải tự làm

- Cắm điện thoại Android và bật USB debugging
- Tạo nhạc, nghe và chọn. Nghe thử, ngủ thử
- Tạo tài khoản, trả phí, nhập mật khẩu
- Mua tên miền và tra nhãn hiệu "Owlofi" trước Sprint 8

## Lưu ý

- Phiên bản thư viện kiểm tra ngày 27/12/2026: Expo 58.1.5, react-native-audio-api 1.0.3 (có hỗ trợ React Native 0.88). Chưa ai dựng thử dự án từ bộ prompt này.
- Trang giới thiệu nằm trong `owlofi-landing/`. Trang cũ trong `snore-landing/` nói về tiếng ngáy, không dùng nữa.
