# AnimalCrossingGuide

あつ森（あつまれ どうぶつの森）のアプリ「あつ森 コンプ手帳」。GitHub Pages で公開している。

https://arata-a3.github.io/AnimalCrossingGuide/

## ファイル

- `index.html` 今日（毎日やることの印〈朝5時に戻る。図鑑・チェックと同じ保存先に「毎日 日付 項目」の名前で置き、同期でそろう。前の日の印は外す〉、今月のイベントの開催状況、今いてまだ寄贈していない生き物と、出ている時間の残り。分が変わると出し直す）と、その下の読みもの（3つの決まり、毎日やること、一年の流れ、お金の稼ぎ方、裏技・小技、よくある疑問、用語の説明。押した項目だけ開く）
- `months.html` 月ごとのイベントと、その月に取れる生き物（図鑑と同じ印、今月なら今の時間に取れるものの絞り込み）
- `zukan.html` 図鑑（サカナ80・虫80・海の幸40。図鑑順。`data.js` の生き物も図鑑順に並べてある）。「つかまえた」「寄贈」の印（`名前（つかまえた）`・`名前（寄贈）` としてチェックリストと同じ所に保存・同期）、サカナ・虫の「模型」の印（チェックリストの家具の模型と同じ `名前のもけい`。大きくてめずらしい虫6種は `おおいなる〜のもけい`）と、今の月・時間に取れるものの絞り込み
- `hana.html` 花の交配（8種類の花の、店の種から作れる色の作り方と、青いバラを25%で咲かせる7回の交配の手順。確率は Satogu の遺伝子の表から計算して確かめた）、`hana.js` 花の種類のタブ
- `checklist.html` 壁紙・床・ラグ・柵・マイル交換の品・家具・服（色違いごと）・曲・化石・美術品・ハニワ・写真・ポスター・生き物（図鑑と同じ「つかまえた」「寄贈」の印）のチェックリスト（印は localStorage に名前ごとに保存。書き出し・読み込みでほかの端末へ移せる）。データは `checklist-data.js`（`名前|分類|入手方法`、家具などは後ろに `|種類|色1;色2`、偽物のある美術品は `|種類|本物;偽物`。Norviah/animal-crossing のデータ（Ver2.0まで）に、Ver3.0 の追加分（壁紙・床・ラグ・家具・服）を攻略大百科から足して作った）、表示は `checklist.js`。データは `tools/make_checklist_data.py` で作り直せる（Norviah/animal-crossing の `json/data` の JSON を置いたフォルダと、出力先を渡す）。入手方法の文は、作るときに `tools/noparen.py` で括弧を外して普通の文にする（画面の文に括弧を使わない決まりのため。`python tools/noparen.py` で今の `checklist-data.js` にもかけられる）
- `data.js` 生き物・月ごとのイベント・月ごとのポイントのデータ（`名前|売値|場所|時間|出る月` の形）。北半球で書き、南半球（`animalCrossingGuide.hemi` が `s`）のときは出る月を6か月ずらし、イベント・ポイントは南半球用（`EVENTS_S`・`SUMMARY_S`）を使う。カーニバルとイースターは年ごとに日が変わるので、`easterDay` で計算して各月の一覧に足す。切り替えは `[data-hemi]` の所に出る
- `lists.js` 月ごと・図鑑・今日の「今いる生き物」の表示、`guide.js` 今日の毎日やること・イベントと、読みもの（一年の流れ・おすすめ度の星・項目の切り替え）
- `marks.js` 印の保存と同期（チェックリストと図鑑で共通。同じ端末のほかの窓の変更も storage の知らせで受け取る）
- `sw.js` 電波のない所でも開けるようにする（ネットワーク優先。同期の Worker との通信は通さない）。保存の名前は `animalcrossingguide-` で始め、ファイルを足したら `CACHE` の数を上げる
- `update.js` 開いたページの版が `version.json` より古ければ、`?v=新しい版` を付けて開き直す（ページごとの再読み込みを不要にする。しばらく閉じていたページに戻ったときも確かめる）。上のタブの列の読み直すボタン、サービスワーカーの登録と、ページ下の明るさの切り替え（端末に合わせる・ライト・ダーク）もここで出す。明るさは描く前に各 HTML の head のスクリプトで当てる
- `style.css` 共通の見た目、`version.json` バージョンと変更の記録（`version-history.js` で一覧を開く）

GranblueGuide（同じ形の読みもの）にならって作っている。直したら `version.json` と、各 HTML の `?v=` と画面の `v2.8` の表示を上げる。

## チェックリストの同期

印を端末どうしでそろえるために、Cloudflare Worker（`worker/`）と D1 を使う。合言葉は `worker/.secrets/app-key.txt`（リポジトリには入れない）と Worker の secret `APP_KEY` にだけ置く。

- 表の作成: `cd worker && npx wrangler d1 execute acg-checklist --remote --file schema.sql`
- 置き直し: `cd worker && npm install && npx wrangler deploy`
- 合言葉を変える: `tr -d '\r\n' < .secrets/app-key.txt | npx wrangler secret put APP_KEY`
