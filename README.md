# 🌸 ASCII Lilies

Bó hoa ly cùng lá ruscus và hoa baby (baby's breath) nở dần bằng **ký tự ASCII màu** trên nền đen.
Không cần thư viện, không cần build: chỉ HTML + JavaScript thuần.

**▶ Xem demo:** [trungnguyen01.github.io/motchuthoa](https://trungnguyen01.github.io/motchuthoa/)

<!-- Thêm ảnh/GIF chụp màn hình ở đây: ![demo](demo.gif) -->

## Chạy thử

Mở file `index.html` bằng trình duyệt. Hoặc chạy server tĩnh bất kỳ, ví dụ `npx serve`, hoặc Live Server của VS Code.

## Quá trình nở (khoảng 15 giây)

1. Những cành ly cao vươn lên từ bó hoa, lá hình mũi mác mở ra dọc thân. Cành ruscus cong vòng ra xung quanh.
2. Mỗi cành mang một cụm nụ xanh dài trên các cuống ngắn, nụ phồng to dần.
3. Nụ chín chuyển từ xanh sang hồng phấn, hoa baby phân nhánh và bung thành từng đám hoa trắng nhỏ.
4. Từng nụ tách thành sáu cánh, mở thành hình ngôi sao, đầu cánh cong ngược, lộ nhị dài với bao phấn sẫm.
5. Vài nụ chỉ ửng hồng hoặc vẫn xanh, giống một bó hoa thật.

Sau đó bó hoa tiếp tục đung đưa nhẹ.

## Điều khiển

| Thao tác | Tác dụng |
|---|---|
| Click, `Space` hoặc `R` | Phát lại quá trình nở |
| `P` (hoặc `C`) | Đổi bảng màu |
| Chạm đúp / nhấn giữ (điện thoại) | Đổi bảng màu |

Có 6 bảng màu: hồng, trắng, nhiều màu, vàng, tím, cam hoàng hôn.

## Tuỳ chọn qua URL

| Tham số | Ví dụ | Ý nghĩa |
|---|---|---|
| `p` | `?p=3` | Bảng màu bắt đầu (0 đến 5) |
| `t` | `?t=8` | Bắt đầu từ giây thứ 8 của quá trình nở |
| `msg` | `?msg=Chúc%20mừng%20sinh%20nhật` | Hiện lời nhắn gõ chữ dưới bó hoa (tối đa 120 ký tự) |

Có thể kết hợp: `?p=4&msg=Gửi%20em`. Dùng để gửi link tặng người khác rất tiện.

## Tự chỉnh

Mở `bouquet.js`, khối **CÁ NHÂN HOÁ Ở ĐÂY** ở đầu file:

- `MESSAGE`: lời nhắn mặc định.
- `START_PALETTE`: bảng màu bắt đầu.
- `RAMP`: bộ ký tự từ nhạt đến đậm (thử `' .oO0@'`).

Các chỗ khác: mảng `PALETTES` (thêm màu), mảng `tops` trong `buildScene()` (số cành và vị trí), các hằng `OPEN_START`, `OPEN_GAP`, `OPEN_DUR` (tốc độ nở), hàm `sway()` (độ đung đưa).

## Cách hoạt động

Mỗi khung hình, cảnh được vẽ bằng các hình canvas thông thường lên một canvas ẩn rất nhỏ, mỗi pixel ứng với một ô ký tự. Sau đó mỗi pixel được vẽ lại thành một ký tự trong ` .:-=+*cxoaX#%&@`, chọn theo độ sáng và tô màu theo màu pixel. Một bản mờ phía dưới tạo hiệu ứng phát sáng.

## Triển khai lên GitHub Pages

Repo → **Settings** → **Pages** → **Deploy from a branch** → nhánh `main`, thư mục `/ (root)` → **Save**.

## 🎄 Cây thông Noel điều khiển bằng cử chỉ tay

Thư mục [`tree/`](tree/) chứa một trang riêng: cây thông Noel 3D điều khiển bằng **webcam + nhận diện bàn tay** (MediaPipe).

**▶ Xem demo:** [https://trungnguyen01.github.io/motchuthoa/tree/](https://trungnguyen01.github.io/motchuthoa/tree/)

- Trình duyệt sẽ hỏi quyền dùng **camera**. Hình ảnh chỉ xử lý ngay trên máy bạn, không gửi đi đâu.
- Cần **HTTPS** hoặc `localhost` để bật camera (GitHub Pages đã có HTTPS). Mở thẳng file bằng `file://` có thể không chạy.
- Cần kết nối internet lần đầu để tải model nhận diện tay (khoảng 17 MB). Các file wasm đã nằm sẵn trong `tree/wasm/`. Để tải nhanh hơn, đặt thêm `hand_landmarker.task` vào `tree/models/` (xem `tree/models/README.txt`), nếu không có trang sẽ tự tải từ Google.
- Trên điện thoại hãy mở bằng **Safari / Chrome**, không mở trong trình duyệt tích hợp của Zalo, Messenger, Facebook (các app này thường chặn camera).
- Cây **không tự hiện**, phải làm cử chỉ trước camera: mở bàn tay để hiện vòng tròn, rồi giơ thêm bàn tay thứ hai và giữ vài giây để cây mọc. Sau đó: một ngón tay giơ lên (đèn), hai bàn tay mở (quà), tạo hình trái tim (tuần lộc), nắm tay (tuyết). Di chuyển một bàn tay để xoay cây.
- Mẹo để nhận diện tốt: đủ sáng, để bàn tay cách camera khoảng 40 đến 70 cm, giữ yên mỗi cử chỉ khoảng nửa giây.
- Không có camera thì vẫn chơi được bằng phím: `1` đến `6` bật từng hiệu ứng, `R` đặt lại, `H` ẩn bảng hướng dẫn.
- Nguồn gốc: trang này là bản build của dự án gốc của **tubakhxn** (xem ghi chú trong `tree/index.html`). Hãy giữ phần ghi công này và kiểm tra giấy phép ở repo gốc nếu muốn chia sẻ lại.

## 🎁 Phim ASCII Giáng sinh: cực quang, cây thông, hộp quà và pháo hoa

Thư mục [`gift/`](gift/) là một "phim" ASCII dài khoảng một phút, vẽ hoàn toàn bằng ký tự màu:

1. **Cực quang** loé lên trên hồ băng đầy sao, **ông già Noel** lái xe trượt tuyết cùng tuần lộc mũi đỏ bay ngang bầu trời từ trái sang phải (bay qua vài lượt, rồi mờ dần khi pháo hoa bắt đầu).
2. Một gò tuyết hiện ra, **cây thông mọc** từng tầng, được quấn kim tuyến, treo cầu, giăng đèn và đặt ngôi sao, quanh gốc có các hộp quà.
3. Máy quay **zoom sát hộp quà**: hộp rung, nắp bật ra, **chú mèo thò đầu ra**, chớp mắt, nhắm mắt cười, và **tim bay lên**.
4. Sau khi tim bay hết, máy quay **zoom ra xa**, **pháo hoa** nổ khắp bầu trời cùng dòng chữ **Merry Christmas & Happy New Year**.

**▶ Xem demo:** [https://trungnguyen01.github.io/motchuthoa/gift/](https://trungnguyen01.github.io/motchuthoa/gift/)

| Thao tác | Tác dụng |
|---|---|
| Chạm lần đầu | Bắt đầu phim và bật nhạc (trình duyệt chỉ cho phát nhạc sau khi người xem chạm) |
| Click / chạm, `Space` hoặc `R` | Phát lại phim và nhạc từ đầu |
| Nút 🔊 góc phải trên, hoặc phím `M` | Tắt / bật tiếng |

Nhạc nền là file `gift/music.m4a` (khoảng 2.5 MB, 2 phút 36 giây). Nhạc chạy cùng nhịp với phim: đoạn đầu nhẹ khi có cực quang, nhạc sôi lên đúng lúc cây thông mọc. Nếu xoá file này, phim vẫn chạy bình thường nhưng không có tiếng.

> **Bản quyền nhạc:** bài hát thuộc về chủ sở hữu của nó (Changg, Smokele và hãng đĩa). Đăng công khai lên GitHub có thể bị gỡ theo yêu cầu bản quyền. Nếu muốn công khai lâu dài, hãy thay `music.m4a` bằng nhạc không bản quyền hoặc nhạc của chính bạn.

Tuỳ chọn qua URL:

| Tham số | Ví dụ | Ý nghĩa |
|---|---|---|
| `l1`, `l2` | `?l1=Giáng%20sinh%20vui%20vẻ&l2=Chúc%20mừng%20năm%20mới` | Đổi hai dòng chữ cuối phim |
| `t` | `?t=22` | Bắt đầu từ giây thứ 22 (chạm một lần để bật nhạc) (ví dụ `?t=26` xem thẳng cảnh mèo, `?t=43` xem pháo hoa) |

Tự chỉnh trong `gift/gift.js` (khối **CÁ NHÂN HOÁ Ở ĐÂY**): hai dòng chữ, bộ ký tự `RAMP`, số cột `COLS` và các mốc thời gian `T_*` của từng cảnh.
Cảnh được vẽ lại bằng code riêng, lấy cảm hứng từ một số video hoạt hình ASCII trên Instagram.

## Giấy phép

[MIT](LICENSE)
