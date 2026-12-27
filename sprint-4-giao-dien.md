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
