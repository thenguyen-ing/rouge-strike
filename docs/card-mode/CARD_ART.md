# Hệ thống thẻ bài: Basic / Special, tranh generic

Đã có trong game. Quy tắc chung của cả bộ hình: `docs/ART_STYLE.md`; file này giữ chi tiết bộ tranh và prompt.

## 1. Hướng hình ảnh

- **Lá bài thuộc về hành động, không thuộc về cầu thủ.** Người trong tranh không lộ mặt, áo trơn, không số, không logo.
- **Basic = ban ngày:** nền sáng, áo trắng, nét cọ màu. Đọc nhanh, không tranh chỗ với lá Special.
- **Special = trận đêm:** sân vận động tối, áo sẫm, viền sáng và năng lượng cùng màu hành động.
- Cùng hành động thì cùng màu, cùng dáng chính. Vì vậy Special Shoot vẫn là Shoot khi chỉ liếc qua.

Lý do hợp game: 80 cầu thủ dùng chung một bộ tranh, thêm cầu thủ không cần thêm tranh. Nhận diện cầu thủ nằm ở sân, góc avatar và cut-in.

## 2. Màu theo hành động

| Hành động | Sáng | Chính | Tối |
|---|---|---|---|
| Shoot | `#ffc0a8` | `#e8412a` | `#4a0d10` |
| Dribble | `#ffe0a8` | `#f28a1a` | `#4d2203` |
| 1-2 (Pass) | `#bdf7c9` | `#27a557` | `#06371c` |
| Block | `#bfe1ff` | `#2f86ea` | `#0a2350` |
| Tackle | `#b4c4ff` | `#2b49b8` | `#0b1440` |
| Intercept | `#bdf8ff` | `#10b0d2` | `#04343f` |
| Chiến thuật | `#fff0b8` | `#d79a14` | `#452c02` |

Màu này dùng ở mọi nơi nhắc tới hành động: lá bài, icon trên đầu người cản, đường bóng xem trước, lịch sử trận.

## 3. Khung bài (100 × 140)

```
┌────┬──────────┐
│ 11 │        ✦ │  trái trên: số + chất     phải trên: ✦ chỉ có ở Special
│ ✊ │          │
│  ▼    TRANH   │  tranh 100 × 106 (76%)
│               │
│⬡──────────────│  icon hành động, ở mép trái nên vẫn thấy khi bài chồng nhau
│   Tên lá      │
│   +1 Block    │  chỉ ở Special
└───────────────┘
```

| | Basic | Special |
|---|---|---|
| Khung | thép mảnh 1,9 | kim loại 3,6 pha màu hành động, góc cắt |
| Bảng tên | màu chính, phẳng | màu tối, sọc chéo, viền sáng |
| Hiệu ứng | không | lớp foil; vệt sáng chạy qua khi xem lá |
| Dòng phụ | không | lợi thế, tối đa vài chữ |
| Gồm | lá thường | lá vàng (`rare`) và lá có tên riêng (`sig`) |

- **Không có ô "cost":** mode này không có năng lượng. Chỗ đó dành cho số và chất, vì hai thứ này quyết định phán xét và duel.
- **Lá có tên riêng** mang mặt cầu thủ dưới ô số, nên bài xếp chồng vẫn thấy. Viền vàng bình thường, **viền xanh** khi chính cầu thủ đó đang được đánh và có thêm hiệu ứng.
- **Mô tả** chỉ mở khi xem lá.
- **Trạng thái:** đang xem · dùng được · tối (không dùng được) · gạch đỏ (bị chặn).

## 4. Bộ tranh

| Lá | Bố cục | Basic | Special |
|---|---|---|---|
| Shoot | chân vung, bóng lớn phía trước | vệt đỏ | lửa và tia điện |
| Dribble | gầm giày lướt trên bóng | vệt cam ngang | bóng mờ, viền cam |
| 1-2 | bóng rời chân theo đường cong, đồng đội ở xa | vệt xanh lá | đường sáng xanh lá |
| Block | đứng rộng chân, bóng đập vào người | nổ trắng xanh | khiên pha lê |
| Tackle | xoạc sát cỏ, mũi giày chạm bóng | vệt xanh, cỏ bắn | vệt sáng xanh đậm |
| Intercept | bay người, mũi giày cắt đường bóng | vệt cyan | vệt sáng cyan |
| Coach | chỉ lên bảng chiến thuật | vệt vàng | viền vàng, đêm |
| Fast | bứt tốc, bóng mờ phía sau | vệt ngang | vệt sáng |
| Restrict | bốn người vây kín người giữ bóng (ảnh của user, 2027-01-02) | áo trắng, ban ngày | áo sẫm, điện vàng |
| Injure (curse) | quỳ ôm gối, vết nứt đỏ (ảnh của user) | chỉ một ảnh | |
| Confuse (curse) | bóng mờ hai bên, khí tím quanh đầu (ảnh của user) | chỉ một ảnh | |
| Foreseer | cận mặt, một mắt sáng, lá bài mờ | nét đứt | nét sáng |
| Exhausted | gập người, mồ hôi | nền nhạt màu | viền vàng |
| Poach | vươn tay giật lá bài | vệt vàng | vệt sáng |

**Nguồn hiện tại**
- Ảnh gốc của m: Shoot Basic, Shoot Special, Tackle Basic, Block. Ảnh Block có nền đêm và khiên nên t xếp vào **Special**.
- T ghép từ nhân vật, bóng và nền trong 4 ảnh đó: 8 lá còn lại của 6 hành động. **Nên coi là bản tạm:** Dribble và 1-2 dùng chung dáng với Shoot, Intercept dùng chung dáng với Tackle.
- Sáu lá chiến thuật cũng ghép từ các nhân vật đó, cộng thêm vật vẽ tay (bảng, xích, lá bài). Dáng khác nhau, nhưng vẫn nên thay bằng ảnh tạo mới khi có.
- Icon của sáu lá này là nét trắng, cùng kiểu với sáu hành động.

## 5. Thay tranh

1. Tạo ảnh bằng prompt ở mục 6.
2. Cắt tỉ lệ 0,943 : 1 (ví dụ 448 × 475), lưu WebP.
3. Đặt vào `assets/cards/` với tên `<loại>_<hạng>.webp`, đè lên file cũ, rồi tải lại trang.

Loại: `shoot dribble onetwo block tackle intercept coach fast restrict foresee exhaust poach`. Hạng: `basic special`. Thiếu Special thì dùng tạm ảnh Basic.

**Vùng phải chừa:** góc trái trên 30% × 42% bị ô số che, góc phải trên 25% × 25% có ngôi sao. Mặt, bóng và điểm va chạm không nằm ở đó.

## 6. Prompt

Ghép: **[phần chung] + [hạng] + [hành động]**. Dùng ảnh gốc của m làm ảnh tham chiếu phong cách để nét đồng đều.

**Phần chung**
```
Premium anime sports manga illustration of one anonymous football player, full body, dynamic action pose, dramatic low camera angle, confident ink outlines with fine hatching, painterly cel shading, realistic athletic proportions, highly detailed classic black and white football. His eyes are hidden in the shadow of messy dark hair, no recognizable identity. Plain unbranded kit without number or crest. Clear silhouette that reads at thumbnail size. Keep the upper left corner and the upper right corner empty of face and ball. Portrait 3:4, subject fills the middle. No text, no letters, no logo, no watermark, no signature, no card frame, no border, no UI.
```

**Basic**
```
Plain light grey kit, bright airy background fading to white, sparse [COLOR] brush-stroke swooshes, a few small particles, soft daylight, minimal effects.
```

**Special**
```
Plain dark charcoal kit, night stadium with floodlights and blurred crowd, intense glowing [COLOR] energy around body and ball, strong rim light in [COLOR], sparks, dust and grass debris, cinematic contrast.
```

**Hành động**

| Loại | [COLOR] | Câu mô tả |
|---|---|---|
| Shoot | red and orange | `Striker at the moment of a full-power instep shot, kicking leg extended, oversized ball exploding off the boot toward the viewer.` |
| Dribble | orange | `Player sprinting and leaning into a sharp turn, ball glued to the outside of his boot, body low, arms out for balance, horizontal motion trails behind him.` |
| 1-2 | green | `Player passing with the inside of his foot and already starting to run, the ball leaves along a curved trail toward a small distant teammate silhouette.` |
| Block | blue | `Defender in a wide low stance throwing his body in front of a shot, the ball crashing into his chest and forearm, shock wave at the impact.` |
| Block Special | blue | `Same defender, a large translucent crystal shield forms in front of him and stops the ball, shards flying.` |
| Tackle | deep royal blue | `Defender in a long sliding tackle on the grass, lead leg stretched, toe just touching the ball, turf and water spraying up.` |
| Intercept | cyan | `Player lunging sideways in the air with one leg fully stretched, his toe cuts the glowing straight path of a pass, the trail breaks at the contact point.` |
| Coach | gold | `Anonymous coach seen from behind, pointing at a tactics board with arrows and circles, no letters.` |
| Fast | gold | `Player bursting out of a sprint start, water bottle dropping behind him, speed trails.` |
| Restrict | gold | `Player with the ball completely surrounded by four defenders, two of them seen from behind in the foreground.` |
| Foreseer | gold | `Close view of a player in shadow, one faint glowing eye, ghost lines of future passes in the air.` |
| Exhausted | gold | `Player bent over with hands on his knees, breathing hard, sweat drops, heavy air around him.` |
| Poach | gold | `A gloved hand snatching a blank glowing card out of the dark, fingers in the foreground.` |

**Negative (nếu công cụ có ô riêng)**
```
text, letters, numbers, logo, brand, crest, watermark, signature, card frame, border, UI, visible eyes, portrait, celebrity, famous character, photo, 3d render, chibi, flat vector, extra limbs, two balls
```

## 7. Trong game

Đã áp dụng ngày 2027-01-02 cho mọi màn của Card mode. Luật, dữ liệu và bản lưu không đổi: Basic / Special suy ra từ `rare` và `sig` có sẵn.

- Tranh: `assets/cards/`, tải bằng `src/ui/cardmode/pictures.js` khi mở mode; thiếu ảnh thì vẽ icon.
- Khung: `src/ui/cardmode/art.js`.
- **Còn mở:** ảnh tạo mới cho các lá đang chung dáng (Dribble, 1-2, Intercept, Fast, Poach).
