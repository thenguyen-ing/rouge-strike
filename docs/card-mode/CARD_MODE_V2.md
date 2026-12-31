# Card Mode, bản 2: kiểu Tam Quốc Sát

Concept của m ngày 2026-12-31. Không còn chỉ số RPG hay phần trăm, chỉ có lá bài và skill. **Đã vào game chính (2026-12-31): màn hình tiêu đề > Card mode.** Code: `docs/ai/cardmode.md`. **Từ 2027-01-01 mode này là một run 3 chặng có map, skill dạy được, giới hạn bài theo máu và stun; luật hiện hành ở `docs/GAMEPLAY.md` > Card mode, phần dưới là lịch sử.** Demo cũ: `docs/concept/duel-demo.html`.

## Luật của m

- Khung thành có máu, hết máu là thua. Không có đồng hồ. Elite và boss nhiều máu hơn.
- Ba khu: trung tâm (DF gặp FW đối thủ), khu giữa (MF gặp MF), cận thành (FW gặp DF).
- Một lượt: đầu lượt, phán xét, rút 2 lá, ra bài, kết thúc (chuyền cho đồng đội đi tiếp).
- Mỗi lá có loại, chất (nắm đấm đỏ, cánh chim vàng, khiên xanh, thoi tím) và số điểm.
- Sút cần Block, Rê cần Tackle, 1-2 cần Intercept. Rê và 1-2 đưa bóng lên một khu.
- Coach: cú sút kế thêm 1 sát thương. Fast: rút 2 lá. Restrict: đối thủ mất 1 lá.
- Free kick: lên một khu. Penalty: chọn 1 trong 3 hướng.

**M chỉnh sau khi chơi thử:**
- Rê, 1-2 hoặc chuyền bị triệt tiêu thì bóng thuộc về người vừa cản. Riêng Tackle bị phán là phạm lỗi thì đội tấn công vẫn giữ bóng.
- Sau mỗi pha, ai ở đâu đứng nguyên đó. Chuyền là bóng bay tới chỗ người nhận, không kéo người nhận về.

## Chỗ t tự điền, chờ m duyệt

| # | Còn thiếu | Demo đang dùng | Lý do |
|---|---|---|---|
| 1 | Khi nào mất bóng? | Ngoài lúc bị triệt tiêu: sau mỗi cú sút, hoặc sau 3 lượt mà chưa sút | Đội có bóng rút bài mỗi lượt. Không giới hạn thì cứ chuyền qua lại để gom bài |
| 2 | Ai được đi lượt kế? | Người đang đứng ở khu có bóng hoặc khu kề bên, mỗi người một lượt mỗi đợt | Buộc phối hợp giữa các tuyến |
| 3 | Intercept cướp bóng lúc nào? | Khi người giữ bóng chuyền đi mà cả lượt không ra lá nào | T hiểu câu "phase này đối thủ ko dùng bài" như vậy |
| 4 | Rê và 1-2 ở cận thành làm gì? | Loại một hậu vệ khỏi pha đó | Hết khu để tiến. Hợp với ý "sút phải qua hết cầu thủ trong khu" |
| 5 | Khu không có ai thủ? | Không ra được lá cản, kể cả khi khu trống vì người ở đó đã dâng lên | Dâng cao là đánh đổi thật |
| 5b | Khi nào về lại đội hình? | Sau bàn thắng, hoặc khi thủ môn giữ bóng | Giống game chính |
| 6 | Khi nào có phạm lỗi? | Tackle xong phải phán xét. Đỏ: free kick. Ở cận thành, đỏ hoặc vàng: penalty | Dùng luôn phán xét |
| 7 | Đội không có bóng rút bài lúc nào? | 1 lá mỗi khi đối thủ mở đợt tấn công | Không rút thì hết lá thủ |
| 8 | Restrict chọn đối thủ nào? | Bốc úp 1 lá từ tay chung của đội kia | Vì tay bài là chung |
| 9 | Giữ tối đa mấy lá? | 8 lá khi hết lượt | |
| 10 | Sút từ đâu? | Chỉ ở cận thành | |

Tên nhóm lá đặc biệt: t đề xuất **Tactic** (chiến thuật).

## Bộ bài demo: 40 lá mỗi đội

Sút 9, Block 5, Rê 7, Tackle 4, 1-2 6, Intercept 3, Coach 2, Fast 2, Restrict 2. Bốn chất đều nhau, mỗi chất 10 lá.

## 12 tướng

| Vị trí | Skill |
|---|---|
| FW | **Cannon**: Sút cần 2 Block. **Ice Cold**: khi sút, không ai được dùng skill. **Any Foot**: lá đỏ hoặc vàng dùng như Sút |
| MF | **Engine**: phán xét mỗi lượt của đội, xanh hoặc tím thì rút thêm 1. **Through Ball**: 1-2 lên hai khu. **Conductor**: xem 3 lá trên cùng, lấy 1 |
| DF | **Wall**: bị sút thì phán xét, xanh tính là một Block. **Shoulder**: đấu điểm, thắng thì cướp bóng. **Last Man**: lá thủ nào cũng dùng như Block |
| GK | **Iron Gloves**: vô hiệu Sút vàng. **Mind Reader**: penalty loại 1 hướng sai, giữ được Sút điểm 1–4. **Reflex**: phán xét, xanh thì cản được |

## Số liệu từ AI tự đấu (sau khi chỉnh)

600 trận mỗi dòng, chỉ để so sánh:

- Hai đội giống nhau: khoảng 22 lượt, 8 cú sút, 3 bàn. Đội đi trước thắng 54%.
- Với đội hình mặc định: thắng trận thường 75%, elite 49%, boss 31% (đã đổi skill của ba đối thủ cho hợp luật mới).
- AI rê ít hơn hẳn (11 xuống 5 lần mỗi trận), vì rê hỏng là mất bóng còn chuyền thì chỉ tốn một lượt.
- Hầu như không còn penalty, vì AI gần như không rê ở cận thành nữa.

## Chuỗi 3 trận: 5 người góp một deck

M chốt hướng này ngày 2026-12-31. Demo: `docs/concept/duel-run-demo.html`. Tay bài vẫn là của chung cả đội.

- Mỗi cầu thủ mang 8 lá, cả đội 40 lá. Chọn đội hình chính là chọn deck.
- Một trong 8 lá là **lá riêng**, có mặt cầu thủ. Ai cũng đánh được, đúng chủ đánh thì có thêm hiệu ứng.
- **Lá vàng** luôn mạnh hơn lá thường, ai đánh cũng vậy. Mỗi loại bài có một lá vàng, riêng Shoot có hai.
- Thắng một trận: hai lần chọn 1 trong 3 lá vàng, mỗi lá thay một lá cũ. Sau đó vào shop.
- Shop: mua lá vàng (2), biến lá thường thành vàng (3), đổi chất (1), ký cầu thủ khác (4), khung thành thêm 1 máu (5, mỗi lần ghé một lần). Tiền: 6 sau trận đầu, 8 sau elite.
- Ký cầu thủ mới: lá thắng được hoặc đã trả tiền thì ở lại, lá còn lại đi theo người cũ.

**Chỗ t tự điền, chờ m duyệt:** giá tiền; máu đầy lại trước mỗi trận; mua thêm máu khung thành; deck giữ ít nhất 8 lá thủ; không bỏ được lá riêng; tay bài tối đa 10 lá trong lượt (nếu không, lá Fast rút vòng vô tận); Last Man chỉ dùng được Tackle như Block (bản cũ dùng mọi lá thủ, gần như không thể thua).

AI tự đấu 1000 chuỗi với đội hình mặc định, tỉ lệ thắng trận thường / elite / boss:

| | Thường | Elite | Boss |
|---|---|---|---|
| Không nâng gì | 73% | 37% | 13% |
| Chỉ nâng bài | 73% | 40% | 23% |
| Nâng bài và máu | 73% | 54% | 39% |
| Đội hình 2-1-1, nâng cả hai | 91% | 87% | 84% |

Đội hình 2-1-1 đang quá mạnh. Kiểm tra: `node docs/concept/duel/run_check.mjs`. Build: `node docs/concept/duel/build.mjs run`.
