# Kế hoạch nhạc Rogue Strikers

Trạng thái: đã gắn vào game (`src/music/`, `src/ui/match_music.js`). Trang nghe thử: `nghe_thu.html`.

## Bản sắc âm nhạc

- **Tiếng:** kiểu máy NES gồm sóng vuông (giai điệu, bè, rải hợp âm), sóng tam giác (bass) và noise (trống). Có nhiều kênh hơn NES thật một chút để tiếng dày hơn. Vì chọn chất 8-bit nên không dùng guitar, dàn dây hay kèn thật; vai trò của chúng do sóng vuông và bass đảm nhận.
- **Motif chung, "Tiếng Gọi":** La nhảy lên Mi rồi đi xuống dần (A E D C D). Mở đầu bản menu, xuất hiện lại trong bản trận đấu, thành giọng trưởng khi thắng và chậm lại khi thua. Boss cố tình không dùng motif này.
- **Giọng:** La thứ là gốc. Bốn bản trong trận cùng 150 BPM và cùng giọng để ghép được với nhau.

## Danh sách bản nhạc

| Bản | Khi nào | BPM | Giọng | Dài | Cảm xúc | Lặp | Chuyển sang |
|---|---|---|---|---|---|---|---|
| Tiếng Gọi Sân Cỏ (`menu`) | Menu chính | 136 | La thứ, giữa bài sang Đô trưởng | 24 ô, 42 giây | Hào hứng, phiêu lưu | Cả bài | Trận, boss |
| Trung Tuyến (`match`) | Trận thường | 150 | La thứ | 32 ô, 51 giây | Có nhịp, thoáng | Cả bài | Mọi trạng thái trong trận |
| Đường Chuyền Xé Gió (`attack`) | Mình tấn công | 150 | La thứ | 16 ô, 26 giây | Dồn dập, sắp ghi bàn | Cả bài | `match`, `defense`, `goal` |
| Chốt Chặn Cuối Cùng (`defense`) | Bị tấn công | 150 | La thứ, có Si giáng | 16 ô, 26 giây | Căng, bị ép | Cả bài | `match`, `attack` |
| Lớp Áp Lực (`pressure`) | Sắp hết giờ | 150 | Chỉ có trống | 4 ô, 6 giây | Gấp | Cả bài | Chồng lên 3 bản trên |
| Kẻ Mang Số 10 (`boss`) | Trận boss | 168 | Mi thứ hòa âm | 24 ô, 34 giây | Nặng, đe dọa | Cả bài | `victory`, `defeat` |
| Kỳ Phùng Địch Thủ (`elite`) | Trận elite | 158 | Rê thứ | 32 ô, 49 giây | Đối đầu ngang sức | Cả bài | `victory`, `defeat` |
| Bước Ra Sân Lớn (`map1`) | Bản đồ stage 1 | 116 | Đô trưởng | 24 ô, 50 giây | Hy vọng, lên đường | Cả bài | Shop, trận |
| Sóng Vỗ Bến Cảng (`map2`) | Bản đồ stage 2 | 120 | Rê thứ | 24 ô, 48 giây | Cuộn sóng, gai góc hơn | Cả bài | Shop, trận |
| Lò Luyện Thép (`map3`) | Bản đồ stage 3 | 126 | Mi thứ | 24 ô, 46 giây | Nặng, dồn dập | Cả bài | Shop, trận |
| Đường Đến Chung Kết (`map4`) | Bản đồ stage 4 | 130 | La thứ | 32 ô, 59 giây | Hào hùng, thử thách lớn | Cả bài | Shop, trận |
| Trước Ngai Vàng (`map5`) | Bản đồ stage 5 | 140 | Mi thứ | 32 ô, 55 giây | Căng, boss đang chờ | Cả bài | Shop, `boss` |
| Phiên Chợ Cầu Thủ (`shop`) | Shop, chợ | 124 | Đô trưởng | 24 ô, 46 giây | Vui, nhún nhảy | Cả bài | Bản đồ |
| Nâng Cúp (`victory`) | Thắng | 150 | Đô trưởng | 8 ô, 14 giây | Hân hoan | Không | Menu, bản đồ |
| Ngày Mai Đá Tiếp (`defeat`) | Thua | 92 | La thứ, kết ở Đô trưởng | 7 ô, 20 giây | Tiếc nuối, còn hy vọng | Không | Menu |
| VÀO!!! (`goal`) | Ghi bàn | 150 | Kết ở La trưởng | 4 ô, 8 giây | Bùng nổ | Không | `match` |
| Tung Tuyệt Kỹ (`skill`) | Dùng chiêu | 150 | Mi sang La | 2 ô, 5 giây | Lấy đà rồi nổ | Không | Trả lại bản đang phát |

Các bản lặp không có khoảng lặng ở điểm nối: đuôi âm của nhịp cuối được cộng vào đầu bài.

## Cách nhạc chuyển trạng thái

| Sự kiện | Chuyển lúc nào | Cách chuyển |
|---|---|---|
| Bình thường, tấn công, phòng thủ | Đầu ô nhịp kế tiếp, chờ tối đa 1,6 giây | Bản cũ tắt trong 0,06 giây. `match` phát tiếp từ chỗ đã dừng |
| Sắp hết giờ | Đầu ô nhịp kế tiếp | Thêm lớp `pressure`, không đổi bản đang phát |
| Tung chiêu | Đầu ô nhịp kế tiếp | Nhạc nền nhỏ còn 12% trong 2 ô nhịp rồi trở lại |
| Ghi bàn | Phách kế tiếp, tối đa 0,4 giây | Thay nhạc nền, sau 4 ô nhịp về `match` |
| Thắng, thua | Phách kế tiếp | Thay nhạc nền, phát một lần |

## Trong game

- Bài nhạc nằm ở `src/music/songs.js`. Mỗi bài được dựng một lần ở luồng phụ rồi phát lặp, không cần file nhạc.
- Tấn công và phòng thủ bật khi bóng qua 60% sân về phía khung thành, tắt khi lùi dưới 48%. Mỗi bản phát ít nhất 2 ô nhịp.
- Lớp áp lực: 3 lượt cuối hiệp 2, khi hòa hoặc cách nhau 1 bàn. Trận elite và boss không có lớp này, và giữ nhạc riêng suốt trận.
- Tiếng tung chiêu chỉ dành cho chiêu của người chơi, cách nhau ít nhất 20 giây.
- Nhạc đi qua kênh `music`, tách khỏi hiệu ứng, và theo thanh chỉnh nhạc trong Settings.

## Dựng lại

```
node render.js wav      # xuất WAV và kiểm tra bằng số
node build_page.js      # dựng lại nghe_thu.html
```
