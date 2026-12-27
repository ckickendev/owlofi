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
