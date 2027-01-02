# Art style: "Trận đêm, cọ và mực" (Card mode)

Đọc file này trước khi vẽ màn mới, nút mới, lá bài mới hoặc tạo tranh mới cho Card mode. Chốt ngày 2027-01-02.

- **Áp dụng cho:** mọi màn của Card mode (`src/ui/cardmode/`).
- **Không áp dụng cho:** Cup run, vẫn giữ "Match cover" nền sáng (`docs/ai/ui.md`). Đừng trộn hai bộ: Card mode không dùng `chrome.js`, Cup run không dùng `ink.js`.
- **Prompt tạo tranh:** `docs/card-mode/CARD_ART.md`.
- **Code:** màu và hình khối ở `ink.js`, lá bài ở `art.js`, khung màn hình ở `frame.js`, tải tranh ở `pictures.js`.

## 1. Năm nguyên tắc

1. **Sân và lá bài sáng nhất.** Mọi thứ khác là nền navy tối, lùi ra sau.
2. **Một nét vẽ.** Mép cọ không thẳng tuyệt đối, viền mực đậm, có gạch bóng. Không có khung bo tròn phẳng, không kính mờ, không viền neon.
3. **Ít chữ.** Nhìn hình là hiểu, chạm vào mới đọc chi tiết. Không hiện phần trăm.
4. **Màu có nghĩa.** Màu nói hành động, đội hoặc độ quan trọng; không dùng để trang trí.
5. **Lá bài thuộc về hành động, không thuộc về cầu thủ.** Người trong tranh không lộ mặt. Cầu thủ của game chỉ ở trên sân, ở avatar và ở cut-in.

## 2. Màu

**Nền và chữ** (`N` trong `ink.js`)

| Tên | Mã | Dùng cho |
|---|---|---|
| `ink` | `#070b18` | viền, bóng, màn che |
| `navy` / `plate` | `#0e1630` / `#141f42` | bảng, nút phụ |
| `rim` | `#33457c` | viền mờ trên bảng |
| `text` / `dim` | `#f4f7ff` / `#9fb0d8` | chữ chính / chữ phụ |
| `gold` | `#ffd15c` | xu, phần thưởng, tiêu đề đặc biệt |
| `good` / `danger` | `#6dffb0` / `#ff4b55` | chọn được, có lợi / mất máu, xấu |
| `you` / `them` | `#ff5a4a` / `#3f8bff` | đội mình / đội kia, luôn đúng như vậy |

**Hành động** (`toneOf(type)`: sáng, chính, tối). Dùng ở mọi nơi nhắc tới hành động: lá bài, icon, đường bóng, cut-in.

| Shoot | Dribble | 1-2 | Block | Tackle | Intercept | Chiến thuật | Curse |
|---|---|---|---|---|---|---|---|
| đỏ `#e8412a` | cam `#f28a1a` | lục `#27a557` | lam `#2f86ea` | lam đậm `#2b49b8` | cyan `#10b0d2` | vàng `#d79a14` | tím |

**Skill** dùng tím (`TONE.own`, tên skill `#e9c8ff`). Viền lá trên tay: vàng = sút được ngay, lục = trả lời được, tối = không dùng được.

Cần màu mới thì thêm vào `ink.js`, không viết mã màu lẻ trong từng màn.

## 3. Chữ

Font Barlow Condensed, chỉ 500 và 700. Vẽ bằng `txt()` / `lines()`, đơn vị 480 × 270.

| Loại | Cỡ | Kiểu |
|---|---|---|
| Khoảnh khắc lớn (GOAL, VICTORY) | 40 trở lên | 700, nghiêng, viền mực dày |
| Tiêu đề màn | 20 đến 24 | 700, nghiêng, viền mực 4 |
| Nhãn nút | 13 đến 19 | 700, nghiêng, viền mực = cỡ × 0,2 |
| Tên, số | 11 đến 16 | 700, nghiêng |
| Mô tả | 11 đến 12, chỗ chật tối thiểu 9,8 | 500, thẳng |

- Chữ nằm trực tiếp trên sân hoặc tranh **phải có viền mực**.
- Mô tả trong trận tối đa 2 dòng. Dài hơn thì để trong trang chi tiết.
- Chữ trong game là tiếng Anh. Không viết tên phím, dùng `{ok}`, `{menu}`. Gọi là "special card", không gọi "gold card".

## 4. Khối dựng màn hình

| Cần | Dùng | Ghi chú |
|---|---|---|
| Bảng, thanh | `plate(ctx, x, y, w, h, { l, r, fill, rim, brush })` | `l`, `r` = độ nghiêng hai đầu (4 đến 9); `brush: true` = mép tóe cọ, chỉ cho nút chính và thanh máu |
| Nút | `key(ctx, { …box, label, sub, cost, hot, off, tone }, on, t)` | xem bảng dưới |
| Nền phòng thay đồ | `room(r)` | mọi màn ngoài trận và map |
| Bảng thông tin | `board(ctx, x, y, w, h)` | |
| Máu và xu | `purse(r, run)` | góc phải trên |
| Hàng nút | `keys(…)` trong `frame.js` | |
| Lá bài / mặt sau | `drawCard(r, c, box, opts)` / `cardBack` | tỉ lệ 1 : 1,4 |
| Mặt / người cầu thủ | `mug` / `picture` | nền màu đội |

**Màu nút**

| Màu | Nghĩa |
|---|---|
| đỏ | hành động chính, hoặc tab đang mở |
| vàng (`hot`) | bước đi tiếp, mỗi màn **một** nút |
| navy | việc phụ, tab chưa mở, thoát |
| tím | skill dùng được |
| xám (`off`) | chưa dùng được, chạm vào thì nói lý do |

**Cỡ chạm:** tối thiểu **34 đơn vị** mỗi chiều (`TOUCH`, khoảng 45 px trên phone), cách nhau ít nhất 4. Vật nhỏ hơn phải có vùng chạm rộng hơn hình. Nút quyết định trong trận ở góc phải dưới.

## 5. Lá bài

Vẽ trên khung 100 × 140.

- **Trái trên:** số và chất. **Trái dưới:** icon hành động, để bài chồng nhau vẫn đọc được. **Dưới:** tên; lá Special có thêm một dòng lợi thế rất ngắn (`PLUS` trong `art.js`).
- **Basic = ban ngày:** nền sáng, áo trắng, khung thép mảnh, bảng tên màu phẳng.
- **Special = trận đêm:** nền tối, áo sẫm, năng lượng cùng màu hành động, khung kim loại góc cắt, sao ✦ ở phải trên. Gồm lá `rare` và lá có tên riêng `sig`.
- **Người trong tranh** đủ tay chân, không bao giờ là mystery player của game.
- **Lá có tên riêng:** avatar cầu thủ dưới ô số; viền vàng bình thường, viền lục khi chính người đó đang được đánh.
- **Curse:** tím đen, không số, không chất.
- Mô tả chỉ hiện khi lá được phóng to.

**File tranh:** `assets/cards/<type>_<basic|special>.webp`, 448 × 475 (0,943 : 1), dưới khoảng 40 KB. Góc trái trên 30% × 42% và góc phải trên 25% × 25% bị che, không để mặt hay bóng ở đó. Không chữ, không logo, không số áo.

## 6. Trận đấu

- Sân phủ nền cả màn hình. HUD chỉ có: máu hai bên, bóng và lượt ở giữa, menu, bài đối thủ.
- Sân vẽ sẵn trong `arena.webp`, khớp đúng với phép chiếu `proj(x 0..100, d 0..1, h)` trong `stage.js`. **Đổi `proj` thì phải vẽ lại tranh sân.** Vật trên sân luôn đặt qua `proj`.
- Mỗi người có đế màu đội. Tên chỉ hiện ở người giữ bóng và người cản được.
- **Ace luôn ở trái dưới**, dù ai giữ bóng; cạnh là chồng deck và chồng discard. Viền vàng = Ace đang tham gia lượt này; skill sáng = dùng được ngay. Cạnh máu đối phương là Ace của họ.
- **Mystery player** (đồng đội không skill): dáng người, áo, tay, chân đều tối, mặt chìm trong bóng, tóc ngắn rối không nổi bật; chỉ viền áo, tất và đế mang màu đội. Chân dung: `mystery.webp`. Deck mở ra theo thứ tự ngẫu nhiên.
- Phán xét, duel, bài lộ: sân tối đi, tên trên sân ẩn, chỉ một thứ ở giữa, chờ "Go on".
- Nói kết quả bằng hai chữ lớn ("Stolen", "Through") và tên người. Câu dài vào "Match so far".

## 7. Chuyển động

- Nhanh và dứt khoát: bài bay 0,34 giây, nút nảy 0,1 đến 0,25 giây, đến đích hơi quá rồi lùi (`back`).
- Một thời điểm chỉ một thứ gây chú ý. Cut-in toàn màn dành cho cú sút, lá đặc biệt và bàn thua.
- Tôn trọng `reduced()`: bỏ rung, bỏ nhấp nháy, vẫn đủ thông tin.
- Không thông tin nào chỉ hiện khi rê chuột.

## 8. Giữ 60 fps

- Hình phức tạp vẽ một lần rồi chép: `plate` và `drawCard` tự làm, thứ khác dùng `keep` hoặc `stamp`. **Mọi thứ làm hình đổi phải nằm trong key**, kể cả `pictured()` khi hình có tranh.
- Không tạo canvas, `clip` hay bóng mờ (`shadowBlur`) trong mỗi khung hình.
- Lá bài có vài cỡ vẽ sẵn (`ZOOMS` trong `art.js`). Cỡ mới dùng nhiều thì thêm vào đó.
- Màn đứng yên đặt `still: true`; cần cử động thì gọi `stir()`.
- Thiếu tranh vẫn phải chơi được: `img()` có thể trả về `null`.
- Nền kéo từ `view.x0` tới `view.x1`, không phải 0 tới 480.

## 9. Thêm mới

**Một loại bài:** dữ liệu trong `src/data/cardmode.js` → tên trong `TYPES` của `pictures.js` → màu trong `ink.js` (bài chiến thuật đã có sẵn màu vàng) → icon nét trắng 48 × 48 trong `SIGN` của `art.js` → hai tranh Basic và Special → thêm vào trang Rules (`help.js`).

**Một màn:** `tapScreen` (`people.js`) → nền `room` → tiêu đề trái trên, `purse` phải trên → nội dung trên `board` → nút đi tiếp màu vàng ở phải dưới → mọi ô bấm trong `spots()` đủ 34 đơn vị.

**Kiểm tra trước khi xong**
- [ ] Nhìn 1 giây biết phải bấm gì
- [ ] Chữ không đè nhau, không đè bài, ở 16:9 và ở phone dài 20:9
- [ ] Nút đủ 34 đơn vị; dùng được bằng ngón tay, chuột, phím, tay cầm
- [ ] Chỉ một nút vàng
- [ ] Màu lấy từ `ink.js`
- [ ] Còn chơi được khi xóa thư mục tranh
- [ ] `node tools/test.js cardmode cardskills structure`

## 10. Không làm

- Mặt cầu thủ, ngôi sao thật hay nhân vật có sẵn trong tranh lá bài.
- Chữ nằm trong file tranh.
- Gradient tím hồng, kính mờ, góc bo tròn phẳng, emoji thay icon.
- Hai kiểu icon trong cùng một hàng.
- Thu nhỏ chữ dưới 9,8 để nhét cho vừa; hãy cắt câu.
