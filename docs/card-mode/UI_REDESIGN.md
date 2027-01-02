# Card mode: thiết kế lại màn đấu ("Arena")

Demo chơi được: `docs/concept/arena-demo.html` (nguồn: `docs/concept/arena/`). Demo dùng đúng luật và AI của game (`src/engine/cardmode`), chỉ thay phần nhìn và thao tác. **Đã duyệt và đưa vào game ngày 2027-01-02**, cho cả map, shop, draft và các màn còn lại. File này là bản đề xuất ban đầu; quy tắc đang dùng ở `docs/ART_STYLE.md`.

**Phạm vi của đề xuất:** màn đấu của Card mode.

## 1. Khuyến nghị

Chọn hướng **Arena (A + C)**: sân bóng nghiêng chiếm cả màn hình, bài full-art xòe ở dưới, HUD chỉ còn máu, bóng và lượt.

Cảm giác cần đạt: *đang xem một trận anime, mỗi lá bài là một pha bóng, và hiểu chuyện gì xảy ra trước khi kịp đọc chữ.*

| | Hiện tại | Arena |
|---|---|---|
| Sân | khung 348×129 trên màn 480×270 (35%) | phủ nền cả màn hình, riêng mặt cỏ khoảng 44% |
| Cầu thủ | cao khoảng 20 đơn vị | 30 đến 47 đơn vị, có đế màu đội |
| Chữ thường trực | 10 ô cầu thủ, 5 pha, tiêu đề, mô tả, giới hạn bài | tên người giữ bóng và người cản, máu |
| Hình trên lá bài | một icon cho mỗi loại | tranh manga của chính hành động đó |
| Kết quả của một lá | đọc mô tả | kéo lá lên là thấy đường bóng, ai cản được, mất mấy máu |

## 2. Hiện trạng trong code

- Canvas 2D thuần, không framework, không bước build. Mọi thứ vẽ theo đơn vị 480×270; máy dài thấy thêm hai bên (tới 2.4:1).
- Màn đấu là `src/ui/cardmode/table.js`, ghép từ `table_draw.js`, `table_input.js`, `flights.js`, `moments.js`, `drag.js`, `flare.js`, `news.js`, `track_view.js`. Sân là `stage.js`, lá bài là `art.js`, ảnh vẽ sẵn là `kept.js`.
- Luật là generator `play(M)`: phát sự kiện `{ ev }` và câu hỏi `{ ask }`. UI chỉ nghe và trả lời, nên **thay cả giao diện mà không đổi luật**.
- Cầu thủ vẽ bằng bộ xương (`rig.js`, `body.js`, `look.js`), nên phóng to bao nhiêu cũng nét. Dùng cho avatar, cut-in và trang cầu thủ.

## 3. Vấn đề của UI hiện tại

| Ưu tiên | Vấn đề | Ảnh hưởng | Cách sửa |
|---|---|---|---|
| Cao | Sân nhỏ, bị hai cột cầu thủ ép | không thấy vị trí và pha bóng | sân tràn màn hình, bỏ hai cột |
| Cao | Chữ là nơi chính báo sự kiện | phải đọc liên tục | cut-in, đường bóng, một từ lớn rồi biến mất |
| Cao | Lá bài chỉ có icon | không có cảm giác sưu tầm | full-art theo hành động, hai hạng khung |
| Cao | Không thấy trước kết quả | phải nhớ luật | xem trước khi kéo |
| Vừa | Mọi khung nặng như nhau | không biết nhìn đâu | vùng sáng nhất luôn là chỗ có bóng |
| Vừa | Skill là 10 cụm icon nhỏ | khó biết ai đang có gì | người đang hành động hiện lớn ở góc, người khác chạm để xem |
| Thấp | Thanh 5 pha luôn hiện | ít ích lợi sau vài trận | bỏ, chỉ báo khi có chuyện |

## 4. Các hướng đã cân nhắc

| | A. Sân nghiêng | B. Bàn chiến thuật | C. Sân + bài | D. Hai cầu thủ đối mặt |
|---|---|---|---|---|
| Ý chính | trận đấu là trung tâm | cầu thủ là lá bài trên bảng | bài tác động thẳng lên sân | cận cảnh người giữ bóng và người cản |
| Thấy vị trí | rất rõ | rõ | rất rõ | yếu |
| Bài nổi bật | vừa | rất cao | cao | cao |
| Chất bóng đá | cao | thấp | cao | vừa |
| Chi phí | vừa | vừa | vừa | thấp |

B dễ thành game bài chung chung. D mất chiến thuật vị trí. Bản chọn lấy sân của A, cách tương tác của C, và dùng cận cảnh của D cho khoảnh khắc lớn.

**Học gì từ ảnh tham khảo** (không chép hình hay bố cục)
- *Soccer Chess*: góc nhìn từ khán đài, cầu thủ đứng trên đế, ô đi được sáng lên.
- *Slay the Spire*: bài xòe, lá đang xem phóng to, phần lớn màn hình để trống cho trận.
- *Yu-Gi-Oh! Master Duel*: lá bài có sức nặng, hai lá va nhau, sân đấu tối và ấm.
- *Tam Quốc Sát*: lá trả lời lá, mục tiêu sáng viền, trạng thái gắn vào người.
- *Marvel Snap*: tranh nhân vật tràn khung, chữ trên lá rất ít.

## 5. Bố cục

```
┌──────────────────────────────────────────────────────────────┐
│ BẠN ♥♥♥          ◄  ⚽ ⚽ ⚽  ►             VELVET CITY ♥♥♥ [mặt]│  11%
│ ≡                  (một từ lớn)                     bài úp (3) │
│        ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲              │
│   [goal]   ●DF      ○MF ●MF   ▓▓ khu có bóng ▓▓  ○DF   [goal] │  62%
│      ╱         ●MF       ○MF        ●FW                ╲      │
│    ╱‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾╲    │
│ ┌─────┐⬡                                          [skill]     │
│ │ mặt │⬡     ╱▔▔╲╱▔▔╲╱▔▔╲╱▔▔╲╱▔▔╲               [ PASS ]    │  27%
│ └─tên─┘▯▯    bài trên tay (51 rộng, đang xem 98)              │
└──────────────────────────────────────────────────────────────┘
```

- **Góc trái dưới:** người đang hành động cho đội bạn (giữ bóng khi tấn công, người cản khi thủ), kèm skill.
- **Nút phải dưới:** luôn là một việc duy nhất: Pass, End, Let it go, Go on.
- **Lá vừa đánh** nằm ở phía không có bóng, không che pha bóng.
- **Xem lá:** lá tự phóng to, hiện một đến ba dòng mô tả.
- **Xem cầu thủ:** chạm vào người trên sân, mở trang có tranh, skill và lá riêng.
- **Deck và discard:** hai chồng cạnh avatar, có số lá. Chạm để mở; deck hiện theo thứ tự ngẫu nhiên, discard lá mới nhất trước.
- **Nút menu** góc trái trên: lịch sử trận, tốc độ, âm thanh.
- **Cỡ chạm:** mọi nút tối thiểu 34 đơn vị, khoảng 45 px trên phone cao 360 px.

## 6. Hệ thống hình ảnh

**Màu**

| Vai trò | Màu |
|---|---|
| Nền, HUD | navy `#0e1630`, mực `#070b18` |
| Hành động trên lá bài | bảng màu trong `CARD_ART.md` |
| Skill | `#9a4bea` |
| Thưởng, lá vàng, nút cần bấm | `#ffd15c` |
| Đội bạn / đối thủ | `#ff5a4a` / `#3f8bff` |
| Làm được / nguy hiểm | `#6dffb0` / `#ff4b55` |

**Chữ:** Barlow Condensed có sẵn trong game. 700 nghiêng cho sự kiện và nút, 500 cho mô tả. Mỗi lúc chỉ một từ lớn.

**Hình khối:** tấm nghiêng về trước cho HUD và nút, lục giác cho số, chất, loại và skill.

**Chuyển động**
- Lá bài trôi theo lò xo, không nhảy.
- Nhanh ở đầu, chậm ở cuối; va chạm rung tối đa 0,5 giây.
- Cut-in chỉ cho Shoot, lá riêng và bàn thắng, dài 1,1 đến 2,1 giây, chạm để tua.
- Phán xét, duel và xem bài vẫn dừng chờ "Go on" như m đã quyết.

**Nét vẽ chung** (ngày 2-1-2027, m yêu cầu toàn bộ UI cùng nét với lá bài)
- **Tấm, nút, thanh máu:** màu quét cọ, viền mực không thẳng hẳn, gạch bóng ở góc dưới phải. Thanh máu và nút chính có tua cọ hai đầu. Một hàm `plate` trong `look.js` vẽ tất cả.
- **Nút:** đỏ = hành động, vàng = bước tiếp, navy = phụ, xám = chưa đủ điều kiện.
- **Tim, xu, bóng, đế cầu thủ:** viền mực; bóng lấy từ tranh bài.
- **Sân:** cỏ lấy từ chính các ảnh của m, trải theo phối cảnh; vạch sân như phấn. Khán đài vẽ tay, bên đỏ bên xanh. Cả khung cảnh là một ảnh (`art/arena.webp`).
- **Khung thành:** vẽ bằng code để lưới còn rung khi có bàn.

## 6b. Shop

Cùng demo: mở ra là shop, Kick off vào trận, hết trận quay lại shop. Dùng luật và giá thật của `run.js`.

| Trang | Có gì |
|---|---|
| Shop | 3 lá Special, 1 skill, Goal +1 HP, New goods |
| Deck | đủ 40 lá trên một màn, đổi chất, nâng thành Special, sắp xếp |
| Players | 5 cầu thủ, skill, ký người thay |

- Mua lá: chạm để xem to, Buy, chọn lá bị thay (lá không được thay thì tối), Swap.
- Mua skill: chọn người học; người không học được thì mờ; đủ 3 skill thì chọn skill quên.
- Chưa có trong demo: curse, chọn thưởng sau trận, sự kiện.

## 7. Hệ thống lá bài

Theo quyết định ngày 2-1-2027, lá bài không gắn với cầu thủ: tranh generic, màu theo hành động, hai hạng Basic và Special. Chi tiết, prompt và kế hoạch: `CARD_ART.md`.

## 8. Tương tác

| Tình huống | Thao tác | Phản hồi |
|---|---|---|
| Xem lá | rê chuột hoặc chạm | lá phóng to, mở chữ, sân hiện đường bóng |
| Đánh lá | kéo lên sân (giữ quyết định cũ) | mép sân sáng xanh, người cản hiện icon lá có thể chặn, máu sẽ mất nhấp nháy |
| Lá có nhiều cách dùng | kéo sang trái hoặc phải | các ô loại hiện ở trên, ô đang chọn sáng |
| Chuyền | kéo bóng từ người giữ tới đồng đội, hoặc bấm Pass rồi chọn | vòng xanh quanh người nhận được, icon Intercept nếu có thể bị cắt |
| Shoot | kéo lá | cut-in, bóng lửa, rồi lưới rung hoặc bị chặn |
| Bị tấn công | kéo lá viền xanh, hoặc Let it go | máu của bạn nhấp nháy nếu bỏ qua một cú Shoot |
| Dùng skill | nút tím cạnh nút chính | tên skill bay lên, icon của người đó sáng |
| Phán xét | tự lật | chất nào tính thì sáng hai bên, kết quả màu xanh hoặc đỏ |
| Duel | kéo một lá | hai số lật, lao vào nhau, lá thua văng ra |
| Sai thao tác | – | tiếng báo lỗi, lá về tay |

Xem trước chỉ dùng thông tin ai cũng thấy, không bao giờ lộ bài đối thủ.

**Bàn phím:** mũi tên chọn lá, Enter đánh, Space là nút chính.

## 9. Màn hình

- Máy dài (2.4:1): sân giữ nguyên, khán đài và HUD ra sát mép.
- 16:10 và tablet: có lề trên dưới như game hiện tại.
- Lá trên tay tự chồng lên nhau khi nhiều hơn 6 lá, không thu nhỏ.

## 10. Kế hoạch đưa vào game

Chỉ thay `src/ui/cardmode`, không đụng `src/engine`, nên trận và run đang lưu vẫn dùng được.

| Bước | Làm gì | File | Xong khi |
|---|---|---|---|
| 1. Lá bài | thay cách vẽ lá theo `CARD_ART.md` | `art.js`, `kept.js` | mọi màn có lá bài dùng hình mới; 60 fps ở deck 40 lá |
| 2. Sân | góc nhìn mới, camera, đường xem trước | `stage.js`, `flare.js`, `own_looks.js` | test `cardmode` xanh, 80 động tác lá riêng còn đủ |
| 3. HUD và tay bài | bỏ hai cột, thêm góc nhân vật, nút chính | `table_draw.js`, `table_input.js`, `drag.js`, `flights.js` | chơi trọn trận bằng chuột, chạm, phím, tay cầm |
| 4. Khoảnh khắc | cut-in, phán xét, duel, penalty | `moments.js`, `news.js` | mọi câu hỏi của `rules.js` trả lời được |
| 5. Phần demo chưa có | luật boss, curse, dấu hiệu skill nhìn lại, tùy chọn Stops | `track_view.js`, `news.js`, `help.js` | đủ 9 boss, không mất thông tin nào so với hiện tại |
| 6. Shop | ba trang như demo, thêm curse và phần thưởng | `club.js`, `deck.js`, `learn.js` | mua, đổi, dạy, ký được hết như hiện tại |
| 7. Các màn khác | map, draft, sự kiện theo cùng nét | `map.js`, `draft.js`, `event.js` | hết cảnh hai phong cách trong một mode |

Dùng lại nguyên: `rules.js`, `ai.js`, `replay.js`, `track.js`, bộ vẽ nhân vật, icon, âm thanh, nhạc. Bước 2 phụ thuộc 1, bước 3 và 4 phụ thuộc 2.

**Rủi ro**
- *Hiệu năng trên máy yếu:* bản demo đầu chỉ đạt 36 fps ở 1600×900 vì lá bài bị thu nhỏ mỗi khung. Vẽ sẵn theo từng cỡ đưa lên 95 fps ở cùng chỗ đo. Điện thoại thật chưa đo.
- *Hai phong cách:* Arena tối, phần còn lại của game sáng (Match cover).
- *Mất thông tin:* bỏ hai cột thì skill của 8 người còn lại phải chạm mới thấy. Cần chơi thử với boss.

## 11. Cần m quyết

1. **Nền tối chỉ cho trận, hay cả Card mode?** Ngày 31-12 m chọn giao diện sáng và "không màn tối toàn phần"; brief mới gợi ý navy. T làm tối cho trận để sân và bài nổi lên.
2. ~~Tranh trên lá là ai?~~ Đã chốt: không ai cụ thể (`CARD_ART.md`).
3. **Kéo bóng để chuyền:** giữ không? Đây là ý t thêm, luật không đổi.
4. **Bỏ thanh 5 pha và hai cột cầu thủ:** có thấy thiếu gì khi chơi không?
