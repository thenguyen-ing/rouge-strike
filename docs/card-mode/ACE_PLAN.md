# Card Mode: plan chế độ Ace

Ngày 2027-01-02. **Đã vào game.** Luật và số liệu đang dùng: `docs/GAMEPLAY.md` và `docs/ai/cardmode.md`; file này giữ lại các quyết định và số đo lúc làm demo. Demo 1 trận: `docs/concept/ace-demo.html` (nguồn ở `docs/concept/ace/`, dựng lại bằng `build.sh`).

**Lý do:** quản lý skill của 5 cầu thủ cùng lúc gây mệt. Tam Quốc Sát chỉ có 1 tướng để nhớ.

## 1. Đã chốt

- Mỗi đội của người chơi có **1 Ace**, chọn 1 trong 5 đầu run. Thủ môn không làm Ace.
- Ace có tối đa **4 skill** (1 gốc + 3 học thêm). Máu khung thành là máu của Ace.
- Ace thua thử thách vẫn bị choáng.
- 4 người còn lại là **mystery player**: không skill, hình mystery giống hệt nhau, không có mặt riêng.
- Đối phương có thể có **nhiều hơn 1 Ace** để tăng độ khó.
- Bộ bài đầu run **20 lá**: bài của Ace + lá cơ bản của đồng đội, có 1 lá skill của Ace.
- Trên đường nhặt thêm được lá skill của Ace, **được trùng bản sao**, có giới hạn số lượng.
- Cơ chế đánh bài giữ nguyên.

- Gameplay của demo đã ổn (2027-01-02).
- **Mystery player là con người**, không phải robot, và **chỉ có trên sân** (và chân dung của họ), không bao giờ trong tranh lá bài. Áo, tay và chân đều tối, mặt chìm trong bóng, tóc ngắn rối như người trong tranh lá bài và không nổi bật.
- **Tranh lá bài:** lá thường = áo trắng, nền sáng; lá nâng cấp = áo tối, nền tối; cùng style với Shoot.
- **Tranh làm lại** (`docs/concept/ace/art/out/`, mới có trong demo, chưa vào `assets/cards/`): Block, Dribble, Exhausted, Restrict, Foreseer (cả hai hạng), Confuse, Poach thường. Block, Exhausted, Foreseer (cả hai hạng) và Dribble nâng cấp là ảnh của m. Vẽ lại bằng `python3 make.py`.

## 2. Đề xuất, chưa chốt

| Việc | Đề xuất (demo đang dùng) |
|---|---|
| Chia 20 lá | Ace 8 lá, mỗi mystery player 3 lá |
| Tối đa lá skill | 3 lá trong bộ. Lá nhặt thêm thay 1 lá cơ bản, bộ bài luôn 20 |
| Sàn của bộ bài | Ít nhất 4 Shoot, 3 Block, 7 lá phòng thủ |
| Máu Ace | 3 cho mọi Ace (đội hình 0-2-2 thêm 1 như hiện tại) |
| Đối thủ 1 / 2 / 3 Ace | 3 / 4 / 5 máu. Ace chính có 2 / 2 / 3 skill, Ace phụ có 1 |
| Kho skill để học | Skill của FW, MF, DF và 24 skill chỉ học. Skill thủ môn không dạy |
| Inspired | Không làm Ace được: skill này mượn skill gốc của đồng đội, mà họ không có |
| Góc trái dưới | Luôn là Ace. Skill đang dùng được thì sáng, còn lại mờ |

Phân bố dự kiến theo chặng:

| Chặng | Trận thường | Elite | Boss |
|---|---|---|---|
| 1 | 1 Ace | 1 Ace | 1 Ace + luật boss |
| 2 | 1 Ace | 2 Ace | 2 Ace + luật boss |
| 3 | 2 Ace | 2 Ace | 3 Ace + luật boss |

## 3. Shop

| Quầy | Bán |
|---|---|
| Ace | 3 sách skill để chọn, +1 máu (1 lần mỗi chặng), nâng cấp skill gốc (1 lần mỗi run) |
| Bộ bài | Lá skill của Ace (tối đa 3 trong bộ), lá đặc biệt, đổi chất, nâng lá, gỡ curse |

Trang ký cầu thủ bỏ đi.

**Demo shop** (2027-01-02, trong `ace-demo.html`, nút Shop; luật ở `camp.js`, màn ở `shop.js`). Chưa chốt:

- Ba trang: **Upgrade** (nâng lá thường thành đặc biệt, có xem trước / sau; đổi chất; gỡ curse), **Cards** (3 lá đặc biệt và 1 lá skill của Ace, mua thì thay một lá đang có), **Ace** (3 sách skill, +1 máu).
- Giá: nâng lá 3, đổi chất 1, lá đặc biệt 2, lá skill 4, sách skill 4, +1 máu 5, gỡ curse 3, hàng mới 1. Thắng đội 1 / 2 / 3 Ace được 4 / 6 / 8 xu.
- Mua lá không được làm bộ bài xuống dưới sàn ở mục 2. Ace đủ 4 skill thì phải chọn skill bỏ đi, trừ skill gốc.
- Chưa có: nâng cấp skill gốc (phải thiết kế riêng cho từng skill).

Bộ bài 20 lá làm việc nâng cấp mạnh hơn nhiều (máy đánh cả hai bên, Ace 2 skill, 800 trận mỗi ô):

| Số lá đã nâng | Thắng 1 Ace | 2 Ace | 3 Ace |
|---|---|---|---|
| 0 | 54% | 30% | 12% |
| 4 | 70% | 47% | 20% |
| 8 | 81% | 63% | 33% |
| 12 | 85% | 68% | 43% |
| 19 | 89% | 76% | 52% |

## 4. Kết quả mô phỏng

AI đánh cả hai bên, 1.500 trận mỗi dòng, chưa có lá đặc biệt và luật boss. Người chơi thật có thể khác nhiều.

| Skill của Ace | Lá skill | Thắng 1 Ace | Thắng 2 Ace | Thắng 3 Ace | Lá skill kích hoạt mỗi trận |
|---|---|---|---|---|---|
| 1 | 1 | 45% | 28% | 11% | khoảng 0,5 lần |
| 2 | 1 | 54% | 31% | 12% | khoảng 0,5 lần |
| 3 | 2 | 57% | 35% | 14% | khoảng 1,1 lần |
| 4 | 3 | 61% | 42% | 19% | khoảng 1,7 lần |

- Trận dài 19 đến 23 lượt, gần bằng bản hiện tại (khoảng 26). Không trận nào bị kẹt.
- Ace cầm bóng khoảng **35%** số lượt tấn công của đội.
- Lá skill chỉ có hiệu ứng thêm khi chính Ace đánh, nên với 1 lá thì **hai trận mới thấy một lần**. Giới hạn 3 lá không gây overpower trong mô phỏng.
- Đội hình lệch: đấu 1 Ace, 2-1-1 thắng 62 đến 75%, 0-2-2 chỉ 30 đến 51%. Phải chỉnh trước khi vào game.
- 3 Ace quá khó nếu chưa có lá đặc biệt. Cần đo lại trong cả run.

## 5. Cần quyết định sau khi chơi thử

1. Lá skill có nên kích hoạt cả khi đồng đội đánh không? Xuất hiện thường hơn, nhưng Ace bớt đặc biệt.
2. Máu Ace giống nhau (3), hay khác nhau theo từng Ace?
3. Giới hạn 3 lá skill có vừa không?

## 6. Các bước đưa vào game

1. **Engine:** đội có Ace và người không skill, bộ 20 lá, đối thủ nhiều Ace, boss. Viết test.
2. **Run:** draft (Ace, rồi đội hình), học skill chỉ cho Ace, lá skill làm phần thưởng, sự kiện. Run đang lưu không tương thích, sẽ bị bỏ.
3. **Shop:** hai quầy như mục 3.
4. **UI:** chép tranh mới vào `assets/cards/`, mystery player, góc Ace, map, trang boss, màn kết thúc, trang Rules.
5. **Cân bằng:** mô phỏng cả run, chỉnh đội hình và số máu, sửa tài liệu.
