# Scoring rules — decisions and overlaps

Source: 台灣麻將計算表 2022 (house rules). Counted in fan (番).

## Confirmed (2026-12-26)

- 小雞胡 = 10 fan, 大雞胡 = 15 fan (no flowers): the hand scores nothing else from combinations.
- 大平胡: all sequences, no honours, no flowers, not self-drawn. The sheet's 一飛 condition is ignored (2026-12-27): any wait counts, and 獨獨 still adds on top. 小平胡: all sequences, breaks exactly one of those three.
- Red flower = red number on the tile, blue flower = blue number.
- 一台花 = flowers 1–4 of one colour; 一台草 = flowers 1–4 in mixed colours.
- A winning hand is 17 tiles, flowers not counted.
- 門清 / 門清一摸五: only 上 and 碰 break it; a kong (明 or 暗) does not (2026-12-28). Same for 間間胡.
- 缺一門 also counts 門清 (the sheet's 不計門清 is a mistake).
- 缺一門 does not count when the hand has any 番字 (a wind or dragon pung/kong); an honour pair alone is fine (house rule, 2026-12-31).
- 雞胡 applies only when nothing scores apart from flower items; any seat-wind (字類) fan disqualifies both. The only difference is flowers: 小雞胡 may hold flowers (flower fan still adds — assumed, unconfirmed); 大雞胡 has none.
- Rule 9: when two items always come together, only the larger counts. Overlap list below — accepted 2026-12-26.

## Overlaps — stated on the sheet

- 天胡, 人胡: no 門清一摸五, no 七隻內/十隻內.
- 地胡: no 門清, no 七隻內/十隻內.
- 門清一摸五 replaces 門清 (and 自摸).
- 大平胡 replaces 無字花.
- 嚦咕嚦咕, 十六不搭, 十三么: no 門清.
- 字一色: no 對對胡.
- 斷么: no 無字.
- 明龍/暗龍: no 老少.
- 四般高: no 四歸四.
- 四絕: not on 搶槓.

## Overlaps — implied by rule 9 (larger replaces smaller)

Honours and flowers
- 無字花 replaces 無字 + 無花.
- 大三元/小三元 replace the 2 fan per dragon set (三元牌).
- 小三風/大三風/小四喜/大四喜 replace the per-set wind fan (正字/不正字/雙番字) for those winds.
- 一台花/一台草 replace the per-flower fan (正花/不正花) for those four flowers.
- 八仙過海, 一搶七, 七搶一: win regardless of hand, so only that item (+ 莊/拉莊) counts.

Suits and colour
- 清一色 replaces 混一色, 缺一門, 無字.
- 混一色 replaces 缺一門.
- 綠一色/藍一色 replace 混一色/清一色 and 缺一門.
- 字一色 replaces 混一色 and per-set honour fan; 大三元/四喜 still add.
- 大五門齊 replaces 小五門齊; 七門齊 replaces 五門齊; 大七門齊 replaces 小七門齊.

Sets
- 對對胡 and 對碰 both count (house rule, 2026-12-29).
- 全么 replaces 對對胡 and 全帶么; 花么 replaces 對對胡 and 混帶么. 全帶么 and 混帶么 never both.
- 間間胡 replaces 對對胡, 門清/門清一摸五, 自摸 and the 暗間 items.
- Kongs: only the highest 槓類 item counts (e.g. 陰陽槓 replaces 明槓 + 暗槓). 槓類 and 暗間類 both count (sheet says kongs count as 暗間).
- 八飛嚦咕 adds 10 on top of 嚦咕嚦咕.
- 兄弟/姊妹, 般高, 相逢, 老少, 四歸, 龍: within each family only the highest item counts; 暗 replaces 明.
- 四同順/五同順 replace 二般高/三般高 and 兩相逢/三相逢 made from the same sequences.

Waits and ways of winning
- Only one of 獨獨, 假獨, 對碰.
- 全求 replaces 獨獨; 半求 replaces 獨獨 and 自摸.
- 海底撈月 replaces 海底撈魚 replaces 河底撈魚.
- 海底/河底, 槓上摸, 花上摸 replace 自摸.
- 四絕 and 八絕 never both (八絕 wins).

## How the engine reads unclear items (my assumptions — check)

- A pung completed by a discarded winning tile counts as 明 (not 暗間). A chow is 明 only if it was declared (上).
- 獨獨 = only one tile could have won.
- 八飛嚦咕: before winning the hand was eight pairs, and the winning tile turned one pair into the triplet.
- 三不搭: the three suits use 147, 258 and 369, one pattern each. 不搭三相逢: all three suits use the same numbers.
- 十三么: the 13 terminals/honours + a pair of one of them + one more concealed set.
- 五門齊: 大 = sets in all five groups (萬, 筒, 索, a dragon, a wind); 小 = sets in four, the fifth only as the pair.
- 四絕/八絕 use the 見光 counts entered for the waiting tiles.
- 莊/拉莊 are not in the fan total yet (they depend on who pays); 現金獎 and 罰則 are paid in 底 and are left out.
