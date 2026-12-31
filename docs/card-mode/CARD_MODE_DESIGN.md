> **Đã thay thế (2026-12-31).** M thấy bản luật này quá khó hiểu. Hướng hiện tại nằm ở [CARD_MODE_V2.md](CARD_MODE_V2.md).

# Rogue Strikers: Card Mode (tên tạm)

Tài liệu thiết kế gameplay, bản 1, 2026-12-31. Chỉ nói về luật chơi và cân bằng, không phải tài liệu kỹ thuật. Không file code hay asset nào bị sửa.

**Cách đọc nhãn**

| Nhãn | Nghĩa |
|---|---|
| **[CHỐT]** | Quyết định có sẵn trong brief, giữ nguyên |
| **[ĐỔI]** | T đề xuất khác brief, có lý do và cần m duyệt |
| **[MỚI]** | Brief chưa nói tới, t đề xuất thêm |
| Bốn điều ở mục 14.1 | Vẫn mang nhãn [ĐỔI] ở các mục trước, nhưng **đã được m chốt** ngày 2026-12-31 |
| **[SỐ]** | Giá trị khởi đầu để playtest, chưa được chứng minh |

**Các con số lấy từ đâu.** T dựng một mô hình trận đấu đơn giản, cho hai AI đấu với nhau 400 đến 1500 trận cho mỗi phương án. Cả hai AI đều giấu bài, chỉ thấy một lá của nhau và chơi theo xác suất. Sai số khoảng ±4 điểm phần trăm. Mô hình dùng tốt để **so các phương án với nhau**. Nó không nói được trận đấu có vui không, và không thay được playtest.

"Điểm %" trong tài liệu là tỉ lệ thắng cộng một nửa tỉ lệ hoà. Hai đội ngang nhau được khoảng 50.

---

## 1. Tóm tắt

**Ý tưởng một câu:** mỗi cầu thủ là một bộ bài nhỏ. Mỗi lần có người lao vào tranh bóng, hai bên úp bài rồi lật cùng lúc, và chuỗi bài lật ra đọc lên như một pha bóng thật: *rê qua người, dứt điểm, hậu vệ chắn, thủ môn cản*.

**Brief đúng ở phần cốt lõi**: bài là hành động bóng đá, mỗi cầu thủ một deck, chọn đồng thời, rê xong được sút ngay. Nhưng nếu làm đúng nguyên văn thì mode sẽ hỏng ở bốn chỗ:

| Vấn đề khi giữ nguyên brief | Bằng chứng | Đề xuất |
|---|---|---|
| **Tay bài chết.** Lá tấn công vô dụng khi thủ và ngược lại | Tiền đạo mẫu (8 công, 1 thủ) có 44% khả năng không rút được lá thủ nào. Hậu vệ mẫu có 88% khả năng cầm dưới 3 lá công | **Lá hai mặt**: Rê\|Tackle, Sút\|Block, Chuyền\|Intercept |
| **Bế tắc.** Thủ 3 lá, mỗi lá tự khoá một đòn | 0,15 bàn mỗi đội, 75% trận hoà | Số lá thủ tăng dần theo khu vực: 1, 2, 3, 3 |
| **Intercept khắc mọi thứ** | Khi chơi tối ưu, 71% tay thủ có từ 2 Intercept trở lên | Bỏ "3 Intercept chặn Sút", phạt −2 khi 2 Intercept chặn Rê |
| **So Power cứng quá giòn** | Hơn +1 toàn đội là không thua trận nào, đối thủ gần như không ghi được bàn (1,88 so với 0,01) | Chênh lệch đổi thành **% thành công** |

Bản luật ở mục 4 cho ra khoảng **1,3 bàn mỗi đội, 7 cú sút mỗi trận, 28% hoà**. Chọn bài có suy nghĩ hơn hẳn đánh bừa, và 6 sơ đồ nằm trong khoảng 46 đến 53 điểm.

**Rủi ro lớn nhất còn lại:** chỉ số cầu thủ mạnh hơn bài rất nhiều. Nâng một cầu thủ lên một bậc hiếm đáng khoảng 8 điểm %, còn một lá skill hạng A chỉ khoảng 2. Nếu không chỉnh giá, người chơi sẽ mua người thay vì xây deck (mục 9.5).

---

## 2. Phân tích game hiện tại

### 2.1. Một trận đang diễn ra thế nào

- Hai hiệp, mỗi hiệp 16 lượt. Hoà thì đá luân lưu. Thua một trận là hết run.
- Cầu thủ chạy thời gian thực trên sân. Hậu vệ áp sát đủ lâu thì vào **face-off**: bên có bóng chọn lệnh, bên kia chọn cách khắc chế.
- Khắc chế: Tackle > Rê, Intercept > Chuyền và 1-2, Block > Sút. Chọn đúng được ×1,2, chọn sai còn ×0,9.
- Đối thủ lộ một **tell** (đúng 45%). Nó cũng **học thói quen**: lặp một kiểu nhiều thì bị bắt bài.
- Chuyền, sút có hình học thật: chỉ người đứng trên đường bóng mới cản được.
- Guts là thể lực. Skill hạng cao tốn nhiều và sút hỏng thì bị phạt.
- Mỗi trận khoảng 5 phút, cả run khoảng 1,5 giờ.

### 2.2. Chín chỉ số đã xếp sẵn thành ba cột

| | Tốc độ | Sức mạnh | Kỹ thuật |
|---|---|---|---|
| Công | Dribble | Shot | Pass |
| Thủ | Tackle | Block | Intercept |
| Hệ số nhân | Speed | Power | Technique |

Mỗi cột vừa là một cặp công–thủ, vừa là một cặp **khắc chế nhau**. Đây là nền cho lá hai mặt ở mục 5: game đã có sẵn cấu trúc này, chỉ cần biến nó thành bài.

### 2.3. Dùng lại, điều chỉnh, bỏ

| Hệ thống | Xử lý trong Card Mode |
|---|---|
| Bản đồ 5 node + boss, 5 stage, Fame, The Club, daily | **Dùng lại nguyên** |
| 443 cầu thủ, 9 chỉ số, bậc hiếm, quốc gia | **Dùng lại**, đổi chỉ số thành điểm cộng (mục 6) |
| 202 skill, hạng C đến UR, giới hạn học theo bậc hiếm | **Điều chỉnh**: skill thành lá bài. Giữ 4 ô skill mỗi người |
| Guts | **Điều chỉnh**: chỉ lá Skill tốn Guts. Lá thường miễn phí, không còn yếu dần khi mệt |
| Tell, thói quen, "bị đọc" skill | **Điều chỉnh**: giữ cả ba, vì chúng chống lặp lại rất tốt |
| 4 phòng shop, pack chỉ từ boss, 1 Star pack mỗi stage | **Dùng lại** đúng quyết định của m |
| Luân lưu, kế hoạch giữa hiệp, coach | **Dùng lại** |
| Sân của boss, luật riêng của boss | **Điều chỉnh** thành luật bài (mục 8.4) |
| Chạy thời gian thực, đếm ngược 8 giây, ngắm điểm chuyền | **Bỏ** trong mode này |
| Đội hình 6 đến 8 người | **Bỏ** trong mode này, luôn 5 người (mục 2.4) |
| Phạm lỗi, thẻ, đá phạt, phạt góc | **Để sau**, bản đầu không có |

### 2.4. Các chỗ xung đột với mode mới

1. **Chạy thời gian thực và nhịp chơi bài.** Vừa điều khiển vừa tính bài sẽ làm cả hai nửa vời. Card Mode chơi hoàn toàn theo lượt, cầu thủ tự di chuyển bằng animation.
2. **Đội 8 người.** 8 người × 9 lá = 72 lá phải nhớ, và mỗi lá mới chỉ xuất hiện ở một phần tám đội. **[ĐỔI]** Mode này cố định **5 người đá chính (thủ môn + 4) và 2 dự bị**. Mỗi cầu thủ khi đó dự khoảng 5 pha mỗi trận, đủ để thấy deck của mình chạy.
3. **Brief mục 7 và mục 6.4.** Mục 7 nói vị trí chỉ ảnh hưởng chỉ số và xác suất. Mục 6.4 lại cần biết hậu vệ có đứng trên đường chuyền không. Cách hoà giải: sơ đồ quyết định **ai đứng ở đâu**, từ đó ra xác suất. Sơ đồ **không bao giờ** đổi bảng khắc chế hay cấm một lá bài.

---

## 3. Mục tiêu thiết kế

| Nguyên tắc | Kiểm tra bằng câu hỏi |
|---|---|
| Bóng đá trước | Đọc chuỗi bài thành lời, có ra một pha bóng không? |
| Không có lá chết | Mọi lá trên tay có dùng được trong pha này không? |
| Chuyền là một lựa chọn mạnh, không phải lựa chọn an toàn | Chuyền có cho thứ mà rê không cho không? |
| Đoán có cơ sở | Người chơi có ít nhất hai dấu hiệu để đoán đối thủ không? |
| Số nhỏ, tính nhẩm được | Người chơi có tính được % trong đầu không? |
| Ít màn hình | Mỗi pha chỉ có **một** lần chọn bài |

Trải nghiệm muốn giữ từ mode cũ: khoảnh khắc nín thở trước khi biết kết quả, skill có tên và hình riêng, đối thủ học thói quen, tỉ lệ hiển thị luôn là tỉ lệ thật.

---

## 4. Luật combat

### 4.1. Sân và thời gian

- Sân chia 4 khu, tính theo hướng tấn công của đội có bóng: **Z1** sân nhà, **Z2** giữa sân, **Z3** một phần ba cuối sân, **Z4** vòng cấm.
- Đồng hồ đếm bằng **pha bóng**. Mỗi hiệp 10 pha, cả trận 20 pha **[SỐ]**. Mục tiêu 15 giây mỗi pha, tức khoảng 5 phút mỗi trận.
- Mỗi hiệp bắt đầu ở Z2. Tung đồng xu chọn đội giao bóng hiệp một, đội kia giao hiệp hai. Sau bàn thua, đội bị thủng lưới giao bóng ở Z2.
- Dẫn 4 bàn thì trận dừng sớm, như hiện nay.
- Hết 20 pha mà hoà: **bàn thắng vàng** trong 4 pha **[MỚI]**, tung đồng xu lại, giao bóng ở Z2, vẫn hoà thì luân lưu như hiện nay.

### 4.2. Ai làm gì trong một pha

| Vai | Là ai | Dùng bài thế nào |
|---|---|---|
| **Người giữ bóng** | Cầu thủ đang có bóng | Rút bài, chọn tối đa 3 lá |
| **Người lao vào** | Một hậu vệ đội kia | Rút bài, chọn theo giới hạn khu vực |
| **Người kèm** | Hậu vệ đứng trên một đường chuyền | Không chọn bài. Khi cần thì **lật 1 lá** |
| **Người chắn** | Hậu vệ đứng giữa bóng và khung thành | Không chọn bài. Khi cần thì **lật 1 lá** |
| **Thủ môn** | | Không chọn bài. **Lật 2 lá**, dùng lá cao hơn |

**Luật lật bài [MỚI].** Người không trực tiếp tranh bóng lật lá trên cùng của **deck mình**. Lá đúng hệ thì dùng giá trị lá đó, sai hệ thì chỉ tính 2 điểm. Lá đã lật vào Discard. Nhờ vậy cả 5 deck đều có ích trong mọi pha, mà không thêm màn hình nào. Luật này thay cho chỉ số thụ động cố định.

**Vị trí tự động theo vai trò:**

| Bóng ở | Người lao vào (ưu tiên từ trái) | Người kèm | Người chắn |
|---|---|---|---|
| Z1 | FW, MF, DF | Tất cả những người còn lại | Không |
| Z2 | MF, DF, FW | MF và DF còn lại | Không |
| Z3, Z4 | DF, MF, FW | MF còn lại | DF còn lại |

- Mỗi người kèm phủ **một** đường chuyền, ưu tiên người nhận nguy hiểm nhất ở phía trên.
- Khi thủ, m có thể đổi người lao vào giữa hai người gần nhất **[MỚI]**. Đổi thì vị trí người đó bỏ lại bị trống. (Chưa mô phỏng.)
- Người lao vào mà bên công vẫn giữ được bóng (sau rê, chuyền hoặc 1-2) thì **đứng ngoài pha kế tiếp**. Người kèm thì không.
- Mọi vai được xếp **lúc bắt đầu pha** và không đổi giữa pha. Vì vậy rê từ Z2 lên Z3 rồi sút ngay thì không gặp người chắn: hàng thủ chưa kịp lùi về.
- Mọi di chuyển đều dừng ở biên Z1 và Z4.

Màn hình luôn hiện trước khi chọn bài: ai lao vào, đường chuyền nào **Thoáng** hay **Bị kèm** và bởi ai, có mấy người chắn.

### 4.3. Vòng đời của deck

- **[CHỐT]** Mỗi cầu thủ có Draw Pile, Hand, Discard riêng. Tay tối đa 5 lá. Chọn tối đa 3 lá, lật đồng thời.
- **Rút bài:** pha đầu tiên của một người trong lượt cầm bóng, rút đủ **5 lá**. Các pha sau của chính người đó trong cùng lượt chỉ rút thêm **2 lá [ĐỔI]**. Một mình ôm bóng lâu thì cạn bài. Chuyền cho đồng đội là có một tay bài mới.
- **[CHỐT]** Lá đã chơi vào Discard. Lá chưa chơi giữ lại đến hết lượt cầm bóng, đổi bóng thì bỏ hết tay.
- **[CHỐT]** Draw Pile hết thì xáo Discard ngay. Cả hai đều hết thì thôi không rút.
- Hết hiệp: cả hai đội gom hết bài, xáo lại từ đầu.

### 4.4. Số lá bên thủ được ra **[ĐỔI]**

| Bóng ở | Z1 | Z2 | Z3 | Z4 |
|---|---|---|---|---|
| Lá thủ tối đa | 1 | 2 | 3 | 3 |

- Người giữ bóng vừa nhận từ đường **Thoáng**, hoặc vừa bật 1-2 thành công: bên thủ ra **ít hơn 1 lá** (tối thiểu 1), vì hậu vệ tới muộn.
- Bên công luôn được tối đa 3 lá.

**Lý do bóng đá:** càng gần khung thành hàng thủ càng dày. **Lý do gameplay:** tay 5 lá mà chỉ được ra 1 hoặc 2 thì phải đoán thật. Khi cho thủ 3 lá ở mọi nơi, 40% số pha là mất bóng và lượt cầm bóng chỉ còn 1,5 pha.

### 4.5. Trình tự một pha

```mermaid
flowchart TD
    A[Rút bài, hiện tình huống] --> B[Mỗi bên lộ ngẫu nhiên 1 lá trên tay]
    B --> C[Hai bên úp bài và xác nhận]
    C --> D[Lật cùng lúc]
    D --> E{Có lá Rê?}
    E -- Có --> F[Từng lá Rê đấu Tackle]
    F -- Thua một lá --> X[Mất bóng ngay]
    F -- Thắng hết --> G[Tiến 1 khu, có Đà +2]
    E -- Không --> H{Lá kết thúc?}
    G --> H
    H -- Không có --> K[Giữ bóng, sang pha sau]
    H -- Chuyền hoặc 1-2 --> I[Đấu Intercept, rồi người kèm]
    H -- Sút --> J[Đấu Block, rồi người chắn, rồi thủ môn]
```

- **[CHỐT]** Thứ tự: Rê, rồi Chuyền hoặc 1-2, rồi Sút.
- **[CHỐT]** Sút không đi chung với Chuyền hoặc 1-2. Rê đi chung được với tất cả.
- Mỗi pha chỉ có **một loại lá kết thúc**: hoặc Sút, hoặc Chuyền, hoặc 1-2.
- Lá Kỹ thuật thường có thể đi cùng lá 1-2 để làm phương án dự phòng cho pha 1-2 đó.

### 4.6. Một lần đọ bài

**Power = số trên lá + điểm cộng của cầu thủ** (mục 6) + thưởng tình huống.

**Tỉ lệ bên công thắng = 45% + 15% × (Power công − Power thủ)**, chặn ở 0% và 100%. **[ĐỔI]**

| Chênh lệch | −3 trở xuống | −2 | −1 | 0 | +1 | +2 | +3 | +4 trở lên |
|---|---|---|---|---|---|---|---|---|
| Công thắng | 0% | 15% | 30% | **45%** | 60% | 75% | 90% | 100% |

Hoà Power nghiêng nhẹ về bên thủ. Cách biệt 4 điểm là chắc chắn, nên xây deck tốt sẽ được thưởng bằng sự ổn định.

**Ba phương án đã so:**

| Phương án | Ưu | Nhược |
|---|---|---|
| So cứng, cao hơn là thắng | Dễ hiểu nhất, không may rủi | Mọi thứ dồn vào 1 điểm. Đội hơn +1 thắng 91%, hoà 9%, không thua |
| Tỉ lệ Power (như mode cũ) | Mượt | Không tính nhẩm được |
| **Mỗi điểm 15%** (chọn) | Tính nhẩm được, có vùng chắc chắn | Vẫn có may rủi khi hai bên sát nhau |

**Thứ tự:** trong cùng một loại, lá có Power cao hơn ra trước, ở cả hai bên. Người chơi không phải xếp bài.

**Nhiều lá thủ cùng loại:** lá mạnh nhất ra trước. Nếu bên công vẫn còn trên 50%, lá cùng loại kế tiếp tự vào hỗ trợ, **+2** cho Power thủ. Mọi lá đã vào đều bị tiêu.

### 4.7. Bảng khắc chế

| Đòn công | Khắc chế chính | Khắc chế phụ |
|---|---|---|
| Rê | Tackle | 2 Intercept: tính là một, Power lá cao hơn **trừ 2** **[ĐỔI]** |
| Chuyền | Intercept | Không |
| 1-2 | Intercept | Không |
| Sút | Block | Không **[ĐỔI: bỏ 3 Intercept]** |

- **[CHỐT]** Mỗi lá thủ chỉ dùng một lần.
- **Vì sao bỏ 3 Intercept chặn Sút:** trong khung luật gốc, ba lá Intercept thành tay thủ phổ biến thứ hai (30%), vì nó đỡ được mọi đòn mà không cần đoán. Với bản luật cuối, thêm lại nó (và bỏ mức phạt −2) không đổi số bàn, nhưng mất bóng tăng từ 22% lên 35%. Bỏ đi cũng **dễ nhớ** hơn: ba hệ, ba cặp, một ngoại lệ duy nhất.

### 4.8. Rê bóng

- Mỗi lá Rê là một người phải vượt qua. **Mọi lá Rê đều phải thành công.** Thua một lá là mất bóng ngay. Các lá sau chưa xảy ra nên không tốn Guts.
- Rê thành công: tiến 1 khu, tối đa **1 khu mỗi pha** dù rê bao nhiêu lần.
- Có **Đà**: **mọi** lá kết thúc trong pha này +2 Power. Rê nhiều lần không cộng dồn. Nếu trong số lá Rê có lá Skill thì +4.
- **Mỗi lá Rê thành công loại đúng một lá thủ [MỚI]:**
  - Có Tackle (hoặc cặp Intercept) cản: loại chính lá đó.
  - Không ai cản: **né qua một lá Block**, lá mạnh nhất chưa dùng. Hậu vệ đứng chờ chắn sút thì bị đi vòng qua.

**Giải quyết mâu thuẫn ở brief 5.4.** Block chỉ khắc Sút, không khắc Rê. Nhưng Rê mà không gặp Tackle sẽ né được một Block. Ví dụ gốc chạy ra đúng kết quả m muốn, không cần thêm ngoại lệ:

| Bước | Rê + Sút + Sút gặp Block + Block + Intercept |
|---|---|
| Rê | Không có Tackle, một Intercept lẻ không đủ. Né qua Block thứ nhất |
| Sút 1 | Gặp Block thứ hai |
| Sút 2 | Không còn Block. **Xuyên qua hậu vệ** |

Ví dụ ở brief 6.3 cũng đúng: Rê + Sút gặp Tackle + Block. Rê thắng Tackle thì Tackle bị loại, **Block vẫn còn** cho cú Sút.

### 4.9. Chuyền

1. Chọn người nhận **trước** khi xác nhận bài. Bên thủ không thấy lựa chọn này.
2. Mỗi lá Chuyền đấu với Intercept của người lao vào. Còn **ít nhất một lá** sống thì bóng đi.
   Lực chuyền = lá sống mạnh nhất, +1 cho mỗi lá sống khác. Nếu có lá sống nào đã phải vượt qua Intercept thì −2: bóng bị chạm nên chậm lại.
3. **[CHỐT]** Đường **Thoáng**: tới thẳng người nhận.
4. Đường **Bị kèm**: người kèm lật 1 lá. Đúng hệ Kỹ thuật thì Power = số trên lá + điểm Intercept, sai hệ thì 2 + điểm Intercept. Đọ một lần với lực chuyền theo bảng 4.6.
5. Người nhận mở pha mới với **5 lá mới**.

| Người nhận | Bóng tới |
|---|---|
| FW | Tiến 1 khu. Khi FW đang giữ bóng ở Z1 hoặc Z2 chuyền cho FW khác: ngang khu |
| MF | Ngang khu (từ Z1 thì tiến 1 khu) |
| DF | Lùi 1 khu, gần như luôn Thoáng: chuyền về để làm lại |

**Chuyền cho thứ mà Rê không cho:** tay bài mới, người chuyên môn phù hợp hơn, và hậu vệ tới muộn. **Rê cho thứ mà Chuyền không cho:** được sút ngay trong cùng pha.

**Các kiểu chuyền khác là từ khoá của lá Skill**, không phải nút bấm thêm:

| Từ khoá | Luật |
|---|---|
| **Chọc khe** (Through Pass) | Lá yếu hơn cùng hạng 2 điểm. Người nhận được +2 cho Sút ở pha kế tiếp |
| **Vượt tuyến** (Satellite Pass) | Tiến 2 khu, bỏ qua Intercept của người lao vào. Người nhận luôn tính là Bị kèm |
| **Bổng** (Rising Cross) | Từ Z3 vào Z4. Người giỏi bóng bổng được +2 cho Sút ở pha kế tiếp |

### 4.10. 1-2

| | Chuyền | 1-2 |
|---|---|---|
| Lá cần có | Mọi lá Kỹ thuật | Ít nhất một lá **1-2** |
| Ai giữ bóng sau đó | Người nhận, 5 lá mới | **Người cũ**, chỉ rút thêm 2 lá |
| Tiến khu | Tuỳ người nhận | Luôn +1 |
| Đồng đội góp gì | Không | Lật 1 lá: đúng Kỹ thuật thì **+2 Power** |
| Pha sau | Hậu vệ muộn nếu Thoáng | Hậu vệ luôn tới muộn (ít hơn 1 lá) |
| Rủi ro | Mất bóng ở chỗ chuyền | Như Chuyền, và người giữ bóng cạn bài dần |

- Đối tác phải là MF hoặc FW ở ngang hoặc trên bóng. Đối tác Bị kèm thì vẫn phải qua người kèm.
- Không nối thẳng vào Sút trong cùng pha **[CHỐT]**. Phần thưởng là pha sau rất tốt cho đúng người đó.
- **Cộng hưởng deck:** deck của đối tác càng nhiều lá Kỹ thuật thì +2 càng chắc.

### 4.11. Sút

**[CHỐT]** Không có màn chọn bài thứ hai. Mọi thứ sau đây tự chạy, hình ảnh như cảnh sút hiện nay.

1. **Qua người lao vào.** Mỗi lá Sút đấu với Block còn lại. Còn ít nhất một lá sống thì bóng bay. Nhiều lá Sút là **một cú sút duy nhất** với các nhịp nhá sút, không phải nhiều bàn thắng.
2. **Lực sút** = lá Sút sống mạnh nhất (đã gồm Đà và thưởng), **+1** cho mỗi lá Sút sống khác. Nếu bất kỳ lá sống nào đã phải xuyên qua Block thì **−2**, trừ một lần.
3. **Cự ly:** Z4 không mất gì, Z3 **−1**. Z2 chỉ lá có từ khoá **Tầm xa** mới sút được, −3. Z1 không sút được.
4. **Người chắn** (lần lượt): lật 1 lá. Đúng hệ Sức mạnh thì số trên lá + điểm Block, sai hệ thì 2 + điểm Block. Bóng qua được mà hơn không quá 2 điểm thì chệch hướng, **−2**.
5. **Thủ môn** lật 2 lá, mỗi lá cộng điểm Catch hoặc Punch tương ứng, lấy tổng cao hơn. Bằng nhau thì tính là Catch. Đọ lần cuối.
6. Lần đọ cuối này không bao giờ cho bên sút quá **92%**, giữ tinh thần "miracle save" hiện có **[MỚI]**.

| Kết quả | Khi nào | Bóng về đâu |
|---|---|---|
| Bàn thắng | Thắng lần đọ cuối | Đội kia giao bóng ở Z2 |
| Bị chặn | Thua người chắn | Người đó giữ bóng ở Z1 của họ |
| Chệch hướng | Qua sát nút | Lực −2, đi tiếp |
| Bắt dính | Lá thắng là Catch | Đội kia, Z1 |
| Đấm ra | Lá thắng là Punch | Nếu đội sút còn FW khác đang rảnh: FW đó giữ **bóng hai** ở Z3: một pha mới bình thường, 5 lá mới, tính một pha trên đồng hồ. Nếu không: đội kia, Z1 **[MỚI, chưa mô phỏng]** |
| Ra ngoài | Lực còn 2 trở xuống khi tới thủ môn | Đội kia, Z1 |

**Thủ môn và hậu vệ nên dùng cách nào?** T so ba hướng:

| Hướng | Nhận xét |
|---|---|
| Chọn bài riêng | Thêm một màn hình ở đúng lúc cao trào. Trái quyết định đã chốt |
| Chỉ số thụ động | Nhanh, nhưng xây deck cho thủ môn vô nghĩa |
| **Lai: tự lật bài** (chọn) | Không thêm thao tác, có hồi hộp, và nâng cấp deck thủ môn thấy ngay hiệu quả |

### 4.12. Đổi bóng

| Mất bóng ở | Z1 | Z2 | Z3 | Z4 |
|---|---|---|---|---|
| Đội kia bắt đầu ở (theo hướng của họ) | **Z3** | Z2 | Z1 | Z1 |

- Người đoạt được bóng là người giữ bóng mới, rút 5 lá từ deck của mình. Hậu vệ chuyền tốt vì vậy rất có giá.
- **Phản công [MỚI]:** đoạt bóng khi có lá **Skill** thủ đúng loại đã ra thì bắt đầu cao hơn 1 khu, tối đa Z3. Đây là phần thưởng để người ta muốn học skill thủ.
- Đổi bóng thì cả hai đội bỏ hết tay bài và mọi trạng thái (muộn, đứng ngoài, thưởng Chọc khe).

### 4.13. Thông tin và đoán bài

Chọn đồng thời mà không có dấu hiệu gì thì chỉ là oẳn tù tì. Người chơi có bốn nguồn để đoán:

1. **Lá lộ:** mỗi bên lộ ngẫu nhiên 1 lá trên tay. Lá đó **chắc chắn có thật**, nhưng chưa chắc được chọn. Vì vậy có thể dùng để lừa.
2. **Loại cầu thủ và deck:** xem được tỉ lệ ba hệ của đối phương. Elite giấu thông tin này.
3. **Discard:** lá đã ra thì chưa quay lại.
4. **Tình huống:** không ai sút ở Z1. Đường chuyền nào thoáng thì cả hai cùng thấy.

Đối thủ AI **không bao giờ nhìn bài úp**. Nó nhớ 5 lựa chọn gần nhất của m, như mode hiện nay.

**Vì sao cần giữ "học thói quen".** Kiểu chơi "sút được là sút, không thì chuyền lên" đạt 53 đến 55 điểm trước đối thủ không học. Khi đối thủ đoán được lối chơi đó, nó còn 46. Bỏ cơ chế này thì mode sẽ có một chiến thuật vô não.

---

## 5. Hệ thống lá bài

### 5.1. Lá hai mặt **[ĐỔI]**

Mỗi lá thuộc một hệ, có số cho mặt công và mặt thủ. Khi có bóng chỉ hiện mặt công to, khi thủ chỉ hiện mặt thủ to.

| Hệ | Mặt công | Mặt thủ | Hình dung |
|---|---|---|---|
| **Tốc độ** | Rê | Tackle | Đôi chân |
| **Sức mạnh** | Sút | Block | Thân người |
| **Kỹ thuật** | Chuyền hoặc 1-2 | Intercept | Đầu óc |

Luật khắc chế gọn lại thành một câu: **cùng hệ thì khắc nhau**.

**So ba cách giải quyết tay bài chết:**

| Cách | Ưu | Nhược |
|---|---|---|
| Lá một mặt như brief | Deck nhìn vào là biết vai trò | Cầu thủ trung hoà có 36% (công) đến 64% (thủ) khả năng cầm dưới 3 lá dùng được. "Chọn 3 trong 5" thành "có gì đánh nấy" |
| Hai deck công và thủ riêng | Sạch, không lá chết | Quản lý gấp đôi số deck. Gỡ một lá thủ khỏi tiền đạo là nước đi hiển nhiên |
| **Lá hai mặt** (chọn) | Không lá chết. Khớp 9 chỉ số có sẵn. Mỗi lần thêm lá là cân nhắc cả hai mặt | Deck hậu vệ và tiền đạo giống nhau hơn về hình thức. Bản sắc phải đến từ **số trên lá, tỉ lệ hệ và chỉ số** |

Nếu m vẫn muốn lá một mặt, phương án dự phòng tốt nhất là "hai deck riêng", không phải trộn chung.

### 5.2. Lá thường

Mỗi hệ có ba mẫu **[SỐ]**:

| Mẫu | Công \| Thủ | Vai trò |
|---|---|---|
| Thiên công | 5 \| 3 | Đáng nâng cấp ở tiền đạo |
| Cân bằng | 4 \| 5 | Xương sống |
| Yếu | 3 \| 4 | Ứng viên đầu tiên để gỡ bỏ |

Lá nâng cấp (**+**) được +1 cả hai mặt, mỗi lá một lần.

### 5.3. Lá Skill

202 skill hiện có chuyển thành lá bài. Skill công mạnh ở mặt công, skill thủ mạnh ở mặt thủ. **Mặt còn lại luôn là 4.**

| Hạng | C | B | A | S | SS | SSS | UR |
|---|---|---|---|---|---|---|---|
| Số trên mặt chính **[SỐ]** | 5 | 6 | 7 | 8 | 9 | 9 + hiệu ứng | 10 + hiệu ứng |
| Guts | 13 | 15 | 18 | 22 | 28 | 35 | 45 |

Guts ở bảng là của skill sút. Các loại khác dùng giá hiện có của chúng, thường rẻ hơn.

**Bốn phanh cho lá mạnh**, để "đánh lá to nhất" không luôn đúng:

1. **Guts:** mỗi người có 60 đến 120 cho cả trận. Hồi 40% giữa hiệp, không hồi theo pha. Thiếu Guts thì lá Skill chỉ tính như lá thường 4 (của thủ môn là 3).
2. **Bị đọc:** cùng một lá chơi lại thì −1, tối đa −3. Giữa hiệp hồi 1 nấc. Kế thừa luật hiện có.
3. **Từ khoá tốn điểm:** lá có hiệu ứng kéo theo (như Chọc khe) yếu hơn cùng hạng.
4. **Đúng hệ vẫn bị khắc:** hai Block thường vẫn làm một cú sút hạng A mất chắc chắn.

Trong mô hình, luôn chọn bài có tổng Power cao nhất chỉ đạt **43 điểm khi công, 41 khi thủ**.

**Ví dụ chuyển đổi:**

| Skill hiện có | Lá bài |
|---|---|
| Drive Shot (A) | Sức mạnh 7\|4 |
| Curve Shot (B) | Sức mạnh 6\|4. Mỗi người chắn −2 |
| Knuckle Shot (B) | Sức mạnh 6\|4. Thủ môn −1 |
| Long Shot (C) | Sức mạnh 5\|4. **Tầm xa** |
| Step Over (B) | Tốc độ 6\|4. Đà +4 thay vì +2 |
| Through Pass (A) | Kỹ thuật 5\|4. **Chọc khe** |
| Laser Pass (B) | Kỹ thuật 6\|4. Người nhận +1 cho Sút ở pha kế |
| One-Two (B) | 1-2, 6\|4 |
| Slide Tackle (A) | Tốc độ 4\|7. **Phản công** |
| Iron Wall (A) | Sức mạnh 4\|7. **Phản công** |
| Sixth Sense (A) | Kỹ thuật 4\|7. **Phản công** |

Luật chung: mọi skill Rê cho Đà +4, mọi skill Chuyền cho người nhận +1 Sút (Chọc khe +2), mọi skill thủ có Phản công.

### 5.4. Deck thủ môn

8 lá, chỉ có Catch và Punch: Catch 2, 2, 3, 4 và Punch 2, 3, 3, 4 **[SỐ]**. Lá Skill thủ môn theo cùng bảng hạng, chỉ tốn Guts khi được dùng làm lá cản. Khi bị kéo vào pha tranh bóng tay đôi, thủ môn lật 2 lá thay vì chọn bài.

---

## 6. Chỉ số cầu thủ và sơ đồ

### 6.1. Từ chỉ số ra điểm cộng

**Điểm cộng = chỉ số hiệu dụng ÷ 3, làm tròn.** Chỉ số hiệu dụng là số hiện nay, đã nhân Speed, Power hoặc Technique và đã tính phạt trái vị trí. **Không thêm chỉ số mới.**

| Bậc hiếm (giữa bảng) | FW: Shot | MF: Pass | DF: Tackle | Thủ môn: Catch |
|---|---|---|---|---|
| Common | +3 | +2 | +3 | +3 |
| Rare | +4 | +4 | +3 | +4 |
| Epic | +5 | +6 | +5 | +5 |
| Legendary | +6 | +7 | +5 | +6 |

**Các chỉ số brief gợi ý mà t không thêm:** Defense (đã có Tackle, Block, Intercept), Reflex (đã có Catch và Punch), Positioning (đã là việc của sơ đồ). Technique và Speed đã có, giữ vai trò hệ số.

### 6.2. Chỉ số nào đáng giá bao nhiêu

Cộng +1 cho cả đội ở đúng một chỉ số, đội ngang nhau được 48 điểm:

| +1 toàn đội | Điểm | +1 toàn đội | Điểm |
|---|---|---|---|
| Dribble | 57 | Tackle | 58 |
| Shot | 57 | Block | **52** |
| Pass | 57 | Intercept | 54 |
| Riêng thủ môn | 59 | **Tất cả** | **89** |

Sáu chỉ số khá đều, không cái nào bắt buộc. **Block yếu nhất** dù đã được tăng (sút xuyên Block mất 2 thay vì 1), cần theo dõi. **+1 toàn đội là một bước nhảy rất lớn**, nên không relic hay perk nào được cho "+1 mọi thứ".

### 6.3. Sáu sơ đồ 5 người

Sơ đồ quyết định số người kèm, số người chắn và số đường chuyền. Điểm trung bình khi đấu với cả sáu sơ đồ:

| Sơ đồ | Điểm | Mạnh | Yếu |
|---|---|---|---|
| 1-2-1 Diamond | 53 | Luôn có đường chuyền ngang | Chỉ một DF, sút xa không ai chắn |
| 3-0-1 The Bus | 52 | Hai người chắn trước khung thành | Không có MF: khó 1-2, chuyền ngang bằng không |
| 1-3-0 False Nine | 51 | Nhiều người kèm, 1-2 dễ | Không có FW: không ai kéo bóng lên nhanh |
| 2-1-1 Anchor | 48 | Có người chắn, có người kèm | Ít lựa chọn khi lên bóng |
| 1-1-2 Twin Strike | 47 | Hai FW: có bóng hai, khó kèm hết | Giữa sân mỏng |
| 2-0-2 Box | 46 | Thẳng và nhanh | Không MF để kèm và làm bóng |

Chênh lệch 7 điểm trong mô hình là chấp nhận được. Hai sơ đồ cuối sẽ được luật bóng hai giúp thêm, vì luật đó chưa có trong mô hình. Xu hướng cá nhân (Attack, Defend, Press…) chỉ dùng để đổi thứ tự ưu tiên ở bảng 4.2, chưa cần trong bản đầu.

---

## 7. Deckbuilding

### 7.1. Deck khởi đầu: 9 lá

| Vị trí | Tốc độ | Sức mạnh | Kỹ thuật | 1-2 |
|---|---|---|---|---|
| FW | 3 | 4 | 2 | 0 |
| MF | 3 | 2 | 3 | 1 |
| DF | 3 | 3 | 3 | 0 |

Lá cụ thể để in thử (công|thủ). Lá 1-2 là một lá Kỹ thuật có thêm quyền bật tường:

| Vị trí | Tốc độ | Sức mạnh | Kỹ thuật |
|---|---|---|---|
| FW | 4\|5, 5\|3, 3\|4 | 4\|5, 5\|3, 3\|4, 4\|5 | 4\|5, 5\|3 |
| MF | 4\|5, 5\|3, 3\|4 | 4\|5, 5\|3 | 4\|5, 5\|3, 3\|4, **1-2** 4\|5 |
| DF | 4\|5, 5\|3, 3\|4 | 4\|5, 5\|3, 3\|4 | 4\|5, 5\|3, 3\|4 |

Kiểu cầu thủ dịch 1 đến 2 lá: Dribbler 5/3/1, Poacher 2/6/1, Visionary 2/2/4 và một lá 1-2, Enforcer 4/4/1. Cầu thủ bậc cao thay lá thường bằng skill riêng họ mang theo.

### 7.2. Kích thước deck

| Thay đổi cho cả 4 cầu thủ | Điểm (gốc 48) |
|---|---|
| Thêm 1 lá yếu mỗi người | 44 |
| Thêm 3 lá yếu (12 lá) | 37 |
| Thêm 6 lá yếu (15 lá) | 34 |
| Gỡ 1 lá yếu nhất (8 lá) | 51 |
| Gỡ 2 lá yếu nhất (7 lá) | 55 |
| Nâng cấp 1 lá | 52 |
| Nâng cấp 3 lá | 65 |
| Thêm 1 skill hạng A | 56 |
| Thêm 2 skill hạng A | 67 |
| Tiền đạo chỉ toàn Sức mạnh | **43** |

- **Loãng deck có giá thật**, nên "bỏ qua phần thưởng" là lựa chọn nghiêm túc.
- **Deck một màu bị phạt** một cách tự nhiên, không cần luật cấm.
- **Giới hạn: tối thiểu 7, tối đa 14 lá [SỐ].** Dưới 7 lá thì mỗi pha thấy gần như cả deck, luôn có đúng lá mình cần.

### 7.3. Chu kỳ deck

Mỗi cầu thủ dự khoảng **5 pha mỗi trận**, tính cả công và thủ. Với 9 lá, pha đầu của một lượt bóng thấy 56% deck. Một lá cụ thể xuất hiện vài lần mỗi trận, đủ để thấy lá mới học và chưa đến mức nhàm. Với 14 lá, mỗi lần chỉ thấy 36%.

**Điều t chưa chứng minh được:** luật "pha sau chỉ rút 2 lá". Trong mô hình nó gần như không đổi gì so với rút đầy (1,33 so với 1,28 bàn mỗi đội), vì một lượt bóng chỉ dài khoảng 2 pha. T vẫn giữ vì nó dạy đúng ý "đừng ôm bóng" và cần cho lối rê dài. Nếu người chơi thấy rối thì bỏ được, không hại cân bằng.

---

## 8. Tích hợp roguelike

### 8.1. Node

| Node | Trong Card Mode |
|---|---|
| Match | Xu như hiện nay, cộng **chọn 1 trong 3 lá** (mỗi lá cho một cầu thủ khác nhau) hoặc bỏ qua lấy 10 xu |
| Elite | Giấu tỉ lệ deck. Xu, 1 trong 2 relic, và một lá tốt hơn một hạng |
| Boss | Pack boss (giữ 2) + perk như hiện nay. Không có lá thưởng |
| Skill Coach | Học skill, nâng cấp skill, học signature. Giữ màn đấu 3 vòng, đổi thành 3 lần đoán bài |
| Training | Chọn một: nâng cấp 1 lá, **gỡ 1 lá**, hoặc tăng chỉ số bằng mini game hiện có |
| Event | Giữ 6 event. Thêm loại đánh đổi: "đổi 2 lá thường lấy 1 lá B", "chép một lá sang người khác" |
| Wager, Black Market | Giữ. Kèo mới: "thắng mà không ra lá Skill" |

### 8.2. Bốn phòng shop, bốn câu hỏi khác nhau

| Phòng | Câu hỏi | Bán | Không bán |
|---|---|---|---|
| Transfer market | **Ai** ra sân? | Cầu thủ kèm deck khởi đầu, pack | Lá lẻ |
| Tactics room | **Đứng** ở đâu? | Bản Foil, Holo, Poly của sơ đồ, ghế dự bị | Sức mạnh trực tiếp |
| Club store | **Luật** nào bị bẻ? | Relic, perk | Lá bài |
| Skill Academy (Training centre cũ) | Người đó **chơi thế nào**? | 4 lá skill, 1 lần nâng cấp, 1 lần gỡ | Chỉ số |

Phòng Tactics mất hàng "sơ đồ to hơn" vì đội cố định 5 người. Thay bằng **bài tập chiến thuật**, mỗi sơ đồ một ưu đãi nhỏ, ví dụ Diamond: "người kèm đầu tiên mỗi hiệp lật 2 lá".

### 8.3. Relic và perk

Quy đổi: 1 điểm Power đáng 15% trong một lần đọ, nên **+10 đến +15% cũ thành +1 ở đúng một loại lá**.

| Hiện có | Trong Card Mode |
|---|---|
| Lucky Boots (sút +10%) | Lá Sút đầu tiên mỗi lượt bóng +1 |
| Metronome | Mỗi đường chuyền thành công liên tiếp: lá Rê hoặc Sút kế +1, tối đa +2 |
| Ghost Boots | Lá Rê đầu tiên mỗi hiệp luôn thành công |
| Second Wind | Đoạt bóng hồi 12 Guts |
| Scouting Report | Đối thủ lộ 2 lá thay vì 1 |
| Tiki-Taka | Chuyền +1, Rê −1 |
| Fortress | Lá thủ +1 ở Z3 và Z4, Sút −1 |

Ưu tiên relic **đổi luật** hơn relic cộng số. Cộng số dồn lại rất nhanh vượt ngưỡng +1 toàn đội (89 điểm).

### 8.4. Boss và sân

| Boss | Luật bài | Buộc người chơi phải |
|---|---|---|
| Iron Gloves Gus | Lá Sút thường −2 trước thủ môn | Để dành Guts cho skill sút |
| The Great Wall | Lá Rê −2 | Chuyền và 1-2 |
| Endless Ella | Cầu thủ của họ rút 4 thay vì 2 ở pha sau, không mất Guts | Đừng để họ giữ bóng lâu |
| Twin Snipers | Lá Sút +2, luôn chơi 1-1-2 | Giữ Block, dùng sơ đồ có người chắn |
| The Phantom | Sau khi hai bên úp bài, được đổi 1 lá của mình | Đánh lừa bằng lá lộ, tránh lặp |

Mỗi sân boss thành một luật nhỏ. Mưa: Chuyền −1 trừ lá Bổng và Vượt tuyến. Băng: Rê −1. Dung nham: skill tốn thêm 3 Guts. Sương: không hiện lá lộ. Trọng lực thấp: Chuyền bổng +1, Sút thường −1.

---

## 9. Khung cân bằng

### 9.1. Từng loại lá

Bảng dưới là trường hợp chuẩn: mọi lá 4, mọi điểm cộng +3, bóng ở Z3, thủ môn +3, không có người chắn. Ô là % ghi bàn ngay trong pha.

| Bên công ra | Gặp Tackle + Block | Tackle + Intercept | Block + Intercept | 2 Tackle | 2 Block | 2 Intercept | Mỗi loại 1 |
|---|---|---|---|---|---|---|---|
| Sút ×1 | 4 | **40** | 4 | 40 | 4 | 40 | 4 |
| Sút ×2 | 33 | **55** | 33 | 55 | 10 | 55 | 33 |
| Rê + Sút | 18 | 37 | **83** | 37 | 41 | 62 | 18 |
| Rê + Sút ×2 | 33 | 41 | **91** | 41 | 73 | 68 | 33 |
| Rê ×2 + Sút | 37 | 37 | **83** | 17 | 83 | 62 | 37 |

Không hàng nào tốt nhất ở mọi cột, và không cột nào chặn được mọi hàng.

| Lá | Mục đích | Mạnh | Yếu | Chi phí cơ hội | Cộng hưởng |
|---|---|---|---|---|---|
| Rê | Mở pha, đổi vị trí, tạo Đà | Né Block, được sút luôn | Thua là mất bóng ngay, thêm lá Rê là thêm rủi ro | Chiếm chỗ của lá dự phòng | Sút, 1-2 |
| Chuyền | Đổi người, làm mới tay bài | An toàn nhất, nhiều đích | Không ghi bàn trong pha đó | Trao nhịp cho đối thủ sắp xếp lại | Chọc khe, Metronome |
| 1-2 | Tiến khu mà giữ đúng người | Hậu vệ tới muộn | Cạn bài, cần đối tác | Lá 1-2 hiếm | Đối tác nhiều Kỹ thuật |
| Sút | Kết thúc | Thêm lá là thêm phương án | Bị khắc cứng bởi Block, giảm theo cự ly | Hỏng là mất bóng | Rê, Chọc khe |
| Tackle | Chặn Rê | Chặn trước cả cú Sút sau đó | Vô dụng nếu không ai rê | Bỏ trống Block | Phản công |
| Block | Chặn Sút, bào lực | Thua vẫn trừ 2 lực | Bị Rê né | Bỏ trống Tackle | Thủ môn tốt |
| Intercept | Chặn Chuyền và 1-2 | Hai lá chặn được Rê | Không cản nổi Sút | Dồn 2 lá mới có tác dụng phụ | MF kèm người |

**1-2 đang ít được dùng** (5% số pha trong mô hình). Nếu playtest cũng vậy, tăng thưởng lật bài từ +2 lên +3 trước khi đụng chỗ khác.

### 9.2. Kết quả của bộ số khởi đầu

Hai đội Common ngang nhau, sơ đồ 1-2-1, 1500 trận:

| Chỉ số | Mô hình | Vùng mục tiêu |
|---|---|---|
| Bàn mỗi đội mỗi trận | 1,3 | 1,0 đến 1,8 |
| Hoà sau 20 pha | 28% | dưới 30%, trước khi tính bàn thắng vàng |
| Cú sút mỗi trận (cả hai đội) | 6,8 | 6 đến 10 |
| Sút thành bàn | 38% | 30 đến 40% |
| Mất bóng mỗi pha (không tính sút hỏng) | 23% | 20 đến 30% |
| Độ dài một lượt bóng | 2,05 pha | 2,0 đến 2,5 |
| Lá công mỗi pha | 2,3 | 2 đến 2,5 |
| Lá thủ mỗi pha | 1,65 | 1,5 đến 2 |
| Rê thành công | 61% | 50 đến 65% |
| Chuyền thành công | 86% | 75 đến 85%, đang hơi cao |
| Loại pha: Chuyền / Sút / 1-2 / chỉ Rê | 55 / 34 / 5 / 5% | 1-2 nên lên 10% |
| Pha có ít nhất một lá Rê | 44% | 35 đến 50% |

### 9.3. Quyết định có giá trị không?

| Cách chơi | Điểm |
|---|---|
| Chơi tối ưu cả hai phía | 48 |
| Công: luôn chọn tổng Power cao nhất | 43 |
| Công: luôn rê trước | 45, còn **34** khi đối thủ học được |
| Công: chỉ chuyền đường thoáng, vào vòng cấm mới sút | 38 |
| Công: sút được là sút | 55, còn **46** khi đối thủ học được |
| Thủ: chọn ngẫu nhiên | 42 |
| Thủ: chọn tổng Power cao nhất | 41 |
| Thủ: toàn Intercept | 40 |
| Thủ: toàn Block | 34 |
| Thủ: mỗi loại một lá | 42 |

Đây là phần t yên tâm nhất về mặt số. Lưu ý dòng "sút được là sút": nó là ứng viên số một cho chiến thuật áp đảo, và **chỉ có cơ chế học thói quen giữ nó lại**.

### 9.4. Lý do cho từng con số

"Cao / thấp" lấy từ mô hình khi có số. Gốc: 1,33 bàn mỗi đội, 29% hoà, 22% mất bóng.

| Tham số | Giải quyết việc gì | Nếu quá cao | Nếu quá thấp | Đo bằng |
|---|---|---|---|---|
| Tay 5 lá | Đủ lựa chọn, còn thiếu thốn | 6 lá: gần như luôn có đúng lá cần, đọc chậm hơn | 4 lá: mất bóng 26%, ít chuỗi dài | Thời gian chọn bài |
| Công tối đa 3 lá | Đủ cho rê + sút + dự phòng | 4 lá: mất bóng 27%, đọc chậm | 2 lá: 1,03 bàn, mất chuỗi hay | Lá mỗi pha |
| Lá thủ 1-2-3-3 | Buộc thủ phải đoán | 3 ở mọi nơi: mất bóng 40% | Thủ không còn cảm giác kiểm soát | Mất bóng theo khu |
| 15% mỗi điểm | Độ nhạy của Power | 20% trở lên: giòn như so cứng | 10%: nâng cấp lá không thấy sướng | Điểm % theo chênh lệch đội |
| Hoà = 45% | Đường biên công thủ | Bàn thắng quá nhiều | Bế tắc | Bàn mỗi trận |
| Đà +2 | Cho Rê lý do tồn tại | +3: 1,64 bàn, rê ở 50% số pha | 0: còn 0,93 bàn | Tỉ lệ dùng Rê |
| Rê tối đa 1 khu | Chặn solo từ giữa sân | Không giới hạn: 1,67 bàn | Rê vô nghĩa | Bàn từ Z2 |
| Xuyên Block −2 | Cho Block giá trị khi thua | Block thành bắt buộc | −1: 1,60 bàn, Block vô dụng | Tỉ lệ chọn Block |
| Thủ môn lật 2 lá | Thủ môn ổn định, bớt may rủi | 3 lá: mọi cú sút giống nhau | 1 lá: 1,69 bàn | Sút thành bàn |
| Z3 −1 | Lý do để vào vòng cấm | −2: 1,15 bàn, mất bóng 30% | 0: Z4 vô nghĩa | Vị trí sút |
| 20 pha | Trận khoảng 5 phút | Run quá dài | 16: 1,11 bàn, 34% hoà | Phút mỗi trận |
| 9 lá khởi đầu | Có gì để gỡ, có chỗ để thêm | Lá mới bị chìm | Lá nào cũng thấy mỗi pha | Lần thấy lá mới mỗi trận |

### 9.5. Kinh tế và độ khó

**Giá trị thực của từng món:**

| Món | Giá trị ước tính | Giá đề xuất **[SỐ]** |
|---|---|---|
| Gỡ 1 lá yếu | 0,9 điểm % | 20 xu, +10 mỗi lần trong cùng stage |
| Nâng cấp 1 lá | 1 đến 1,5 | 25 xu |
| Lá skill hạng A | 2 | 40 xu như hiện nay |
| +1 mọi chỉ số cho một người (khoảng một bậc hiếm) | **8** | Đang chỉ chênh 30 xu giữa Common và Rare |

**Đây là vấn đề cân bằng lớn nhất.** Mua người đang đáng tiền gấp khoảng 5 lần mua bài. Ba cách, t đề xuất làm **cả hai cách đầu**:

1. **Người mới đến với deck khởi đầu**, không mang theo nâng cấp nào. Thay người cũ đã xây deck là mất công sức đó. Khi bán, được **chuyển 1 lá** đã học sang người khác, để không quá đau.
2. **Tăng giá cầu thủ trong mode này:** Common 30, Rare 80, Epic 160, Legendary 260 **[SỐ]**. Riêng việc này chỉ kéo khoảng cách xuống còn 3 lần, nên không bỏ được cách 1.
3. Giảm điểm cộng (chia 4 thay vì 3). Để dành, vì nó làm các bậc hiếm bớt khác nhau.

**Tốc độ nhận bài mỗi run:** khoảng 10 lá thưởng, 5 đến 8 lần nâng cấp hoặc gỡ, 3 đến 5 skill mua hoặc học. Cuối run, hai cầu thủ chính có deck được xây rõ rệt, những người còn lại thay đổi vài lá. Như vậy là đủ để mỗi run có một "ngôi sao" riêng.

**Độ khó.** Một run khoảng 16 trận, thua một trận là hết:

| Tỉ lệ thắng mỗi trận | Phá đảo sau 16 trận |
|---|---|
| 88% | 13% |
| 92% | 26% |
| 95% | 44% |

| Người chơi hơn đối thủ (điểm cộng) | Điểm % |
|---|---|
| Ngang nhau | 48 |
| +1 cho 1 người | 56 |
| +1 cho 2 người | 73 |
| +1 cho 4 người | 82 |
| +1 cho cả đội và thủ môn | 89 |
| +2 cả đội | 99 |

**Mục tiêu đề xuất [SỐ]** cho người chơi khá ở level 1: phá đảo khoảng **20%**. Muốn vậy cần thắng khoảng 93% trận thường và 84% trận boss (0,93^11 × 0,84^5 ≈ 19%).

**Quy tắc:** trận thường để người chơi hơn khoảng **+1**, elite và boss khoảng **+0,75**, boss có thêm luật riêng. Phần còn thiếu đến từ việc người chơi đoán bài giỏi hơn AI, và phần này chỉ playtest mới đo được. Mỗi stage đối thủ mạnh lên **không quá 0,5 đến 0,75 điểm cộng trung bình**. Bước 1 điểm trọn vẹn sẽ thành bức tường.

### 9.6. Khi hai bên cùng mạnh lên

Skill công vượt skill thủ nếu thủ môn đứng yên. Đội có 7 skill hạng A gặp thủ môn chỉ có lá thường ghi 2,9 đến 3,3 bàn mỗi trận. Vì vậy:

- Đối thủ từ stage 3 luôn có **ít nhất 2 lá Skill** trong deck thủ môn.
- Skill Academy luôn bày **ít nhất 1 lá thủ hoặc thủ môn** trong 4 lá.

---

## 10. Các build mẫu

Sáu đội có tổng điểm cộng gần bằng nhau (54 đến 59) và 7 lá skill mỗi đội (hạng A; build Combo có 5 lá Chọc khe yếu hơn), đấu vòng tròn. Cột cuối là điểm trung bình.

| Build | Sơ đồ | Cốt lõi | Mạnh khi | Thua khi | Điểm |
|---|---|---|---|---|---|
| **1. Power Striker** | 1-1-2 | Hai FW nhiều Sức mạnh, 3 skill sút mỗi người | Đối thủ ít DF, thủ môn thường | Gặp nhiều Block, cạn Guts hiệp hai, bị đọc bài | 58 |
| **2. Technical Dribbler** | 1-2-1 | MF và FW nhiều Tốc độ, skill Rê (Đà +4) | Đối thủ dồn Block và Intercept | Gặp nhiều Tackle: một lần hỏng là mất hết | 43 |
| **3. Passing Playmaker** | 1-3-0 | Ba MF Kỹ thuật, 1-2, Metronome | Đối thủ thiếu người kèm | Không ai dứt điểm, đối thủ nhiều MF | 40 |
| **4. Defensive Wall** | 2-1-1 | Skill thủ, thủ môn Epic, Phản công | Đối thủ solo hoặc sút xa | Bị dẫn trước, đối thủ chuyền kiên nhẫn | 39 |
| **5. Balanced** | 1-2-1 | Mỗi người giỏi một việc | Hầu hết mọi trận | Boss đòi hỏi một thứ cụ thể | 63 |
| **6. High-risk Combo** | 1-2-1 | Hai MF Chọc khe, một FW siêu sút | Combo ra sớm | FW bị kèm, Chọc khe bị cắt, không có phương án hai | 58 |

**Nhận xét thẳng:**

- **Balanced đang mạnh nhất.** Tốt cho người mới, nhưng với roguelike thì build có hướng phải nhỉnh hơn khi hoàn thiện. Relic và perk phải đẩy build lệch lên.
- **Wall và Playmaker còn yếu.** Mô hình chưa có relic, bóng hai, hay lối chơi câu giờ khi đang dẫn. Nếu playtest vẫn yếu: cho Wall "Phản công +1 Power lá đầu", cho Playmaker sẵn một nấc của Metronome.
- Bản đầu của Combo (Chọc khe đủ Power, thưởng +3) đạt **64 điểm** và thắng áp đảo hai build Playmaker và Wall (80). Vì vậy từ khoá này phải trả bằng Power.

**Sáu build khác nhau thật**, không chỉ khác con số: Striker sống bằng Guts, Dribbler bằng rủi ro từng lá, Playmaker bằng tay bài mới, Wall bằng vị trí đoạt bóng, Combo bằng thứ tự ra người.

---

## 11. Tình huống đặc biệt và chống khai thác

### 11.1. Mỗi tình huống một luật

| # | Tình huống | Luật |
|---|---|---|
| 1 | Không có lá công hợp lệ | Chỉ xảy ra khi tay toàn Sức mạnh ở Z1 hoặc Z2. Bỏ 1 lá để **Phá bóng**: tính như mất bóng ở đó |
| 2 | Không có lá thủ hợp lệ | Không thể xảy ra, vì mọi lá đều có mặt thủ. Lá Skill thiếu Guts được ra như lá thường 4 |
| 3 | Cả hai không có lá hữu ích | Vẫn phải chọn ít nhất 1 lá. Các lá không gặp nhau thì không tác dụng, công được lợi |
| 4 | Không rút đủ bài | Chơi với số lá đang có |
| 5 | Draw và Discard đều trống | Không rút. Tay rỗng thì bên công Phá bóng không mất lá, bên thủ đứng yên |
| 6 | Nhiều đòn công vào cùng một người | Giải từng lá theo thứ tự. Lá thủ đã dùng không quay lại |
| 7 | Nhiều người thủ cùng cản một đòn | Người lao vào trước, rồi từng người chắn từ xa đến gần, thủ môn cuối. Không cộng Power giữa các cầu thủ |
| 8 | Power bằng nhau | Công thắng 45% |
| 9 | Nhiều lá khắc chế một đòn | Lá mạnh nhất tính đủ, mỗi lá sau +2 và chỉ vào khi công còn trên 50% |
| 10 | Rê thành công, Sút hỏng | Mất bóng ở khu **mới**. Hậu vệ vẫn tính là bị qua mặt, nhưng đổi bóng xoá trạng thái đó |
| 11 | Chuyền thành công, người nhận bị kèm | Người nhận giữ bóng bình thường. Bên thủ không bị trừ lá |
| 12 | Đường chuyền qua nhiều người | Chỉ **một** người kèm được cản: người có điểm Intercept cao nhất. Vượt tuyến chỉ bị cản ở điểm rơi |
| 13 | Sút không ai chắn | Đi thẳng tới thủ môn |
| 14 | Thủ môn hết bài | Deck thủ môn xáo lại ngay khi còn dưới 2 lá. Lá Skill thiếu Guts tính là 3 |
| 15 | Hiệu ứng đổi luật khắc chế | Thứ tự: luật boss, luật sân, relic, từ khoá trên lá. Hai hiệu ứng trái nhau thì bên **thủ** được ưu tiên |
| 16 | Thay người | Chỉ giữa hiệp. Người vào có deck nguyên và Guts đầy. Người ra không quay lại |
| 17 | Chấn thương | Game hiện không có, **không thêm**. Nếu event sau này làm mất người: cầu thủ đó nghỉ trận kế, tự thay bằng dự bị cùng vị trí |
| 18 | Hết Guts | Vẫn ra được lá thường, không bị yếu đi. Lá Skill dùng mặt thường 4 |
| 19 | Hết hiệp giữa lượt bóng | Dừng ngay. Mất lượt bóng, xáo lại bài |

### 11.2. Khai thác đã nghĩ tới

| Cách lách | Chặn bằng |
|---|---|
| Sút bừa từ xa để đẩy bóng về Z1 đối thủ | Không sút được ở Z1, Z2 nếu thiếu Tầm xa. Mô hình đã dùng mẹo này ngay khi còn được phép |
| Deck 7 lá siêu mỏng | Tối thiểu 7 lá, giá gỡ tăng dần |
| Một siêu sao, bốn người lấp chỗ | Hậu vệ bên kia dồn kèm. Siêu sao +3 mọi chỉ số đạt 73 điểm: mạnh nhưng không vô địch |
| Chuyền về vô hạn để giữ tỉ số | Mỗi pha vẫn trừ đồng hồ. **[MỚI]** Chuyền về lần thứ hai liên tiếp thì bên thủ được ra thêm 1 lá |
| Xem trước bài bằng tải lại save | Seed và bài đã rút nằm trong save, như hiện nay |
| Gom toàn Intercept | Không còn cản được Sút, và chỉ được 40 điểm |
| Dồn +1 từ relic | Không relic nào cộng cho mọi loại lá |

---

## 12. Mười ví dụ

Mọi % dưới đây tính bằng đúng luật ở mục 4. Ký hiệu: Tốc = Tốc độ, Lực = Sức mạnh, Kỹ = Kỹ thuật. "Lực 5 (+4) = 9" là lá 5 cộng điểm cộng 4. Thủ môn dùng deck khởi đầu trừ khi ghi khác.

### 1. Rê rồi Sút trước hàng thủ đoán đúng

FW Rare (Rê +3, Sút +4) ở Z3 gặp DF Rare (Tackle +3, Block +4, Intercept +3). Thủ môn +4.

| | Tay bài | Chọn |
|---|---|---|
| Công | Tốc 5, Tốc 3, **Lực 5**, Lực 4, Kỹ 4 | Tốc 5, Lực 5 |
| Thủ | Tốc 4, Lực 4, Lực 3, Kỹ 4, Kỹ 3 | Tackle 4, Block 4 |

1. Rê 5+3 = **8** gặp Tackle 4+3 = **7**. Hơn 1: **60%**. Thua thì mất bóng ngay.
2. Vào Z4, có Đà. Sút 5+4+2 = **11** gặp Block 4+4 = **8**. Hơn 3: **90%**.
3. Xuyên Block, lực còn 9. Thủ môn thường ra 6 đến 8. Vào khoảng 70%.
4. **Kết quả: 38% bàn, 46% mất bóng, 16% bị cản phá.**

Hợp lý: đoán đúng cả hai đòn mà vẫn thua 38% là vì một tiền đạo Rare vừa qua người ở cự ly gần. Nếu hậu vệ đoán sai và ra Block 4, Intercept 4, Intercept 3 thì tỉ lệ bàn lên **56%**.

### 2. Sút mạnh gặp Block yếu

FW Rare ở Z3, DF Common (Block +2) chọn Tackle 4, Block 3, Intercept 4. Thủ môn +3.

- **Lá thường Lực 5:** 9 gặp 5, hơn 4, chắc chắn qua. Trừ 2 vì xuyên Block, trừ 1 cự ly, còn **6**. Bàn **40%**.
- **Skill A Lực 7 (18 Guts):** 11 gặp 5. Còn **8**. Bàn **70%**.

Hợp lý: Block yếu không cản được bóng nhưng vẫn làm chậm. 18 Guts mua thêm 30%.

### 3. Sút yếu gặp Block mạnh

FW Common (Sút +3) chọn Lực 3 = **6**. DF Rare chọn Block 5 (+4) = **9**. Kém 3: **0%**. Mất bóng, đội kia bắt đầu ở Z1.

Hợp lý: đây là pha không nên sút. Màn hình đã lộ một lá Lực của hậu vệ, nên người chơi có dấu hiệu để chọn khác.

### 4. Chuyền, đường thoáng

MF Rare (Chuyền +4) ở Z2, FW đang Thoáng. MF Common đối phương được ra 2 lá.

- Hậu vệ chọn Tackle và Block: không gì cản đường chuyền. **100%** tới FW ở Z3.
- Hậu vệ chọn Tackle và Intercept 4 (+2) = 6, gặp Kỹ 4 (+4) = 8: **75%**.

FW mở pha mới với 5 lá, và bên thủ chỉ được ra **2 lá thay vì 3**.

### 5. Chuyền qua một người kèm

Như ví dụ 4 nhưng FW bị một MF Rare (Intercept +3) kèm. Người lao vào không có Intercept.

- Kỹ 4 (+4) = **8**. Người kèm lật 1 lá. Deck MF có 4 lá Kỹ trong 9 (kể cả lá 1-2).
- Đúng hệ (44%): khoảng 4+3 = 7, qua 60%. Sai hệ (56%): 2+3 = 5, qua 90%.
- **Kết quả: 77% tới, 23% bị cắt ở Z2.**

Hợp lý: người chơi thấy trước con số 77% và chọn giữa nó với đường chuyền ngang 100%.

### 6. Bật 1-2

MF Rare ở Z2 chơi lá 1-2 giá trị 4. Đối tác là một MF Rare không bị kèm, deck có 5 lá Kỹ trong 9. Hậu vệ chọn Tackle 4, Intercept 3 (+2) = 5.

- 4+4 = **8**. Đối tác lật đúng Kỹ (56%) thì thành **10**.
- **96% thành công.** Người giữ bóng lên Z3, rút thêm 2 lá, hậu vệ kế tới muộn.

Hợp lý: hậu vệ dồn cho Tackle nên 1-2 đi qua. Cái giá là ở Z3 người này chỉ có thêm 1 lá mới cho đầy tay, thay vì 5 lá mới của một FW.

### 7. Siêu sút xuyên nhiều người

FW Epic (Sút +5) ở Z3. DF Rare lao vào với Block 4 (+4) = 8. Hai người chắn: DF Rare và DF Common. Thủ môn +4, deck có hai lá Skill 7 và 8.

| | Skill SS Lực 9 (28 Guts) + Lực 4 | Chỉ lá thường Lực 5 + Lực 4 |
|---|---|---|
| Qua Block | 14 gặp 8: chắc chắn | 10 gặp 8: 75%, nếu không thì lá dự phòng 9 |
| Lực còn lại | 14 +1 dự phòng −2 xuyên Block −1 cự ly = **12** | Khoảng 8 |
| Hai người chắn | Hơn từ 4 điểm, không chệch | Thường chệch hoặc bị chặn |
| **Kết quả** | **73% bàn** | **0% bàn**, 58% bị chặn |

Hợp lý: đây đúng là lúc phải dùng siêu kỹ năng, và là lý do sơ đồ 2 hoặc 3 DF tồn tại.

### 8. Thủ môn mạnh

Thủ môn Epic (+5), deck 3, 3, 4, 4, 5, 5 và hai lá Skill 8, 9.

- FW Rare đã ở Z4, không bị Block, Lực 5 = **9**: chỉ **20%** bàn.
- FW Rare từ Z3, Tốc 4 rồi skill A Lực 7. DF Common ra hai Intercept và Block 3.
  1. Rê 7 gặp cặp Intercept 4+3−2 = 5: **75%**. Cặp Intercept bị loại, Block vẫn còn.
  2. Sút 7+4+2 = 13 xuyên Block 3+2 = 5, còn **11** ở Z4.
  3. Tổng cả pha: **29%** bàn, 25% mất bóng, 46% bị cản phá.

Hợp lý: gặp thủ môn này phải kiên nhẫn tạo Chọc khe, dùng hiệu ứng lên thủ môn, hoặc chờ bóng hai.

### 9. Hàng thủ dày gặp đội combo

**Pha A, Z2.** MF Epic (Chuyền +6) dùng Chọc khe 5 = **11** cho FW. DF Rare có Intercept 4+3 = 7: không cản nổi, nhưng bóng bị chạm nên lực còn 9. FW bị một DF Rare kèm. **92% tới.**

**Pha B, Z3.** FW Epic (Sút +5) có thưởng +2, chọn Lực B 6 và Lực 4. DF Epic chọn Block Skill 7 (+5) = 12, Block 4, Tackle 4. Người chắn là một DF Rare (Block +4). Thủ môn +5, deck 2, 3, 3, 4, 4, 4 và hai lá Skill 7, 8.

| | Có Chọc khe | Không có |
|---|---|---|
| Bàn | **35%** | **3%** |
| Bị Block cướp bóng, Phản công | 0% | 39% |
| Bị người chắn cản | 7% | 29% |
| Thủ môn cản | 58% | 30% |

Hợp lý: combo biến một pha vô vọng thành một phần ba cơ hội. Hàng thủ vẫn thắng phần lớn. Cách phá combo là cắt Chọc khe ở pha A, hoặc đổi người kèm FW.

### 10. Đội cần bàn gấp

FW Rare ở Z2, còn một pha. Chọn **Tốc 5, Tốc 4, Lực 5**. Sút từ Z3 sau khi rê: 5+4+2−1 = **10**. MF Rare đối phương (Tackle +2) được ra 2 lá. Thủ môn +4. Pha bắt đầu ở Z2 nên không có người chắn.

| Hậu vệ ra | Bàn | Mất bóng khi rê |
|---|---|---|
| Block 5 + Intercept 4 | **83%** | 0% |
| Tackle 5 + Intercept 4 | 50% | 40% |
| Tackle 5 + Tackle 4 | **25%** | 70% |

So với hai lá Chuyền vào FW Thoáng: gần như chắc tới, nhưng không thể có bàn trong pha đó.

Hợp lý: đây là canh bạc thật. Đối thủ biết m cần bàn nên sẽ nghiêng về 2 Tackle, và chính lúc đó Chuyền lại đúng, nếu còn thời gian.

---

## 13. Kế hoạch playtest và cân bằng

### 13.1. Phân tầng

**Luật nên giữ ổn định:** lá hai mặt theo ba hệ, cùng hệ khắc nhau, chọn đồng thời một lần mỗi pha, thứ tự Rê → Kết thúc, Rê phải thắng hết còn Kết thúc chỉ cần một lá sống, mỗi lá Rê loại một lá thủ, người ngoài pha lật bài, không ai nhìn bài úp.

**Tham số chỉnh theo thứ tự ưu tiên:**

1. Chỉ số so với giá cầu thủ (9.5)
2. Deck thủ môn khởi đầu, vì đây là núm chỉnh số bàn thắng sạch nhất
3. Lá thủ theo khu
4. Đà, và mức trừ khi xuyên Block
5. Số trên lá Skill theo hạng
6. Thưởng của 1-2 và Chọc khe
7. Số pha mỗi hiệp

Mỗi vòng chỉ đổi **một** nhóm.

### 13.2. Đo gì, báo động khi nào

| Chỉ số | Mục tiêu | Báo động |
|---|---|---|
| Thời gian mỗi pha | 15 giây | Trên 22 giây sau trận thứ ba |
| Lá công / lá thủ mỗi pha | 2 đến 2,5 / 1,5 đến 2 | Luôn ra tối đa |
| Bên công giữ được bóng hoặc ghi bàn | 60 đến 70% số pha | Dưới 50% |
| Lá thủ đúng loại gặp đòn | 40 đến 55% | Trên 65%: đoán quá dễ |
| Mất bóng | 20 đến 30% | Trên 35% |
| Sút thành bàn | 30 đến 40% | Trên 50% |
| Bàn mỗi trận (hai đội) | 2 đến 3,6 | Dưới 1,5 |
| Độ dài lượt bóng | 2 đến 2,5 pha | Dưới 1,6 |
| Tỉ lệ chọn một lá khi được mời | 15 đến 60% | Ngoài khoảng đó |
| Tỉ lệ bỏ qua phần thưởng lá | 15 đến 30% | Dưới 5%: loãng deck không đau |
| Tỉ lệ dùng: rút được thì có ra không | Trên 40% | Dưới 20%: lá chết |
| Tỉ lệ thắng theo build | Lệch không quá 8 điểm | Trên 12 |
| Tỉ lệ thắng theo kiểu cầu thủ | Lệch không quá 6 điểm | Trên 10 |
| Xu cho người so với cho bài | 50 / 50 | Trên 75% cho người |

### 13.3. Các bước thử

1. **Thử trên giấy**, 2 buổi. In 4 deck mỗi đội, chơi 5 trận. Chỉ hỏi: có đọc được pha bóng không, có biết vì sao mình thua pha đó không?
2. **Bản xám chơi được một trận**, chưa có run. 5 người, mỗi người 5 trận. Đo thời gian mỗi pha và hỏi "pha vừa rồi m đoán hay m biết?".
3. **Bot đấu vòng tròn** giữa các build và các chiến thuật ngây thơ như bảng 9.3. Chiến thuật một câu nào đạt trên 52 điểm trước đối thủ biết học là phải sửa luật.
4. **Run đầy đủ**, mỗi người 3 run. Đo xu tiêu vào đâu, lá nào bị bỏ, chết ở stage nào.
5. **Thử phá game:** giao cho một người chơi giỏi mục tiêu duy nhất là thắng bằng một build ngu nhất có thể.

---

## 14. Câu hỏi mở và khuyến nghị

### 14.1. Đã chốt (2026-12-31)

| # | Câu hỏi | Quyết định của m |
|---|---|---|
| 1 | Lá hai mặt hay một mặt? | **Hai mặt** (mục 5.1) |
| 2 | Chênh lệch ra % hay so cứng? | **Ra %**, mỗi điểm 15% (mục 4.6) |
| 3 | Cố định 5 người? | **Có, trước mắt** (mục 2.4). Có thể mở lại sau |
| 4 | Bỏ chạy thời gian thực? | **Bỏ** trong mode này |

### 14.2. Chỉ playtest mới trả lời được

- Lật một lá của đối phương có đủ để thấy mình "đoán có cơ sở" không?
- Người chơi có hiểu ngay chuyện Rê né Block không?
- Tự lật bài thủ môn có đủ hồi hộp khi m là người thủ? Mode cũ cho chọn Catch hay Punch.
- 1-2 có đủ hấp dẫn không? Mô hình nói là chưa.
- Chuyền 86% thành công có nhàm không?

### 14.3. Mô hình chưa tính

Bóng hai, bàn thắng vàng, đổi người lao vào, sút yếu bay ra ngoài, hạn chế chuyền về liên tiếp, relic và perk, sân boss, trạng thái "đang dẫn thì chơi chậm", thay người, hồi Guts giữa hiệp, Vượt tuyến và Bổng. Các luật này là đề xuất chưa có số đỡ phía sau. Giá trị của tay bài mới sau khi chuyền cũng chỉ được ước lượng gần đúng, nên đừng đọc con số của build Passing Playmaker như kết luận.

### 14.4. Làm theo thứ tự nào

1. ~~Chốt bốn câu ở 14.1.~~ Xong.
2. Một trận xám: 24 lá thường, 6 skill, 2 sơ đồ, một thủ môn. Chưa relic, chưa run.
3. Thêm lật bài của người ngoài pha và Phản công, rồi mới tới từ khoá Chọc khe.
4. Nối vào bản đồ và shop hiện có. Boss và sân làm cuối cùng.

**Bản chơi thử một trận** (bước 2 và 3): mở `docs/concept/card-demo.html`. Nguồn ở `docs/concept/card/`: `rules.js` là luật, `node docs/concept/card/check.mjs` kiểm tra luật và ví dụ ở mục 12, `node docs/concept/card/build.mjs` dựng lại trang. Chưa có trong demo: luân lưu, thay người, đổi người lao vào, relic, Bổng và Vượt tuyến.
