# 平成フォトマップ

撮った写真が、撮った場所の都道府県・市区町村に自動でたまっていく写真帳です。
写真は平成のコンデジ／写ルンです風に仕上がり、右下にオレンジの日付が入ります。
もともと夫婦ふたりで使うために作り、その使用感をログインなしで試せるデモ版も用意しました。

## デモ

- **URL:** https://photo-map-rho.vercel.app/
- ログインは不要です。撮った写真は、開いたブラウザの中（IndexedDB）にだけ保存され、サーバーには送られません。
- 最初からサンプル写真が入っています。県をタップすると拡大し、市区町村ごとのアルバムを見られます。
- カメラのない PC では「写真を選ぶ」で試せます。右上の「デモをリセット」で、サンプルだけの状態に戻ります。

<p>
  <img src="docs/screenshots/map.jpg" width="200" alt="日本地図。撮った都道府県が塗られる">
  <img src="docs/screenshots/pref.jpg" width="200" alt="東京都を拡大。撮った区にピン">
  <img src="docs/screenshots/album.jpg" width="200" alt="渋谷区のアルバム">
  <img src="docs/screenshots/photo.jpg" width="200" alt="夜フラッシュ風に仕上がった写真と日付スタンプ">
  <img src="docs/screenshots/camera.jpg" width="200" alt="カメラ画面。コンデジ風のプレビューと写真／動画の切り替え">
</p>

## できること

- アプリからカメラを起動し、3種類の平成フィルター（コンデジ／写ルンです／夜フラッシュ）で撮影する。プレビューと保存される写真は同じ粗さで計算するので、見たままの写りで残る。
- フィルターなしで日付だけ入る「きれい」モードもある。
- どのモードでも30秒までの動画を撮れる（音つき）。平成フィルターの動画は、昔のケータイ動画のような写りになる。
- 撮影地点の位置情報から市区町村を自動判定し、日本地図を都道府県、市区町村の2段階で塗っていく。地図は指で拡大でき、別の県へもタップで移れる。
- 位置が取れなかった写真は「場所未設定」に入り、あとから地図をタップして場所を決められる。
- 市区町村ごとのアルバムを、月ごとにまとめて表示する。横にスライドして前後の写真へ移れ、元の写真とフィルター後の写真を切り替えられる。
- 写真や動画を選んで、まとめて端末に保存（iPhone では共有メニューから写真アプリへ）したり、削除したりできる。

## 使った技術と工夫

| | |
|---|---|
| フレームワーク | Next.js 16（App Router、Cache Components、`proxy.ts`）、React 19、Tailwind CSS v4、TypeScript |
| DB | PostgreSQL 16 + PostGIS。`ST_Contains` で判定し、境界の外なら `ST_DWithin` で2km以内の最寄りに寄せる |
| 地図データ | 国土数値情報 N03（約630MB）を mapshaper で取り込み、政令市の区を `ST_Union` で市にまとめ、県別の TopoJSON（合計約5MB）を生成 |
| 地図描画 | D3（d3-geo）で SVG を描画。小笠原・沖ノ鳥島などの遠い離島を除いて拡大範囲を決め、23区が豆粒にならないようにしている |
| 平成フィルター | Canvas の画素を直接加工する純粋関数（トーン、色かぶり、にじみ、周辺減光、粒子）と、7セグメントの日付スタンプ |
| 動画 | フィルターを描いたキャンバスを `captureStream` と `MediaRecorder` で録画。iPhone の Safari が再生できるよう、配信は HTTP Range（206）に対応 |
| テスト | Vitest（約150件）。DB、API、動画の配信、フィルター、地図の範囲計算、デモ版の保存と判定 |

### デモ版の仕組み

同じコードから、ビルド時の設定ひとつで家族用とデモ版を作り分けています。

- `NEXT_PUBLIC_DEMO=1` でビルドするとデモ版になります。ログイン画面と API は 404 になり、DB には接続しません。
- 写真の保存先は `PhotoStore` という窓口に揃えています。
  - 家族用はサーバー（API → PostgreSQL ＋ ストレージ）、デモ版はブラウザ内（IndexedDB）に保存します（`src/lib/photos/store.ts`）。
  - 画面のコードは、どちらに保存しているかを知りません。
- デモ版の市区町村判定は、公開済みの TopoJSON を使ってブラウザで行います（`src/lib/geo/locateClient.ts`）。
  - 地図は表示用に簡略化しているため、海岸のすぐ外の点は、近くの県まで探す範囲を広げてから、2km以内の最寄りの市区町村に寄せます。

### Vercel への公開（デモ版）

1. Vercel でこのリポジトリを読み込む
2. 環境変数 `NEXT_PUBLIC_DEMO` に `1` を設定する
3. デプロイする（DB とストレージの設定は不要）

## 家族用として動かす

```bash
cp .env.example .env.local      # SESSION_SECRET と APP_USERS を書きかえる
docker compose up -d            # PostGIS（ポート 5433）
npm install
npm run db:migrate
npm run db:migrate:test
npm run seed:users              # APP_USERS の2人を作成（パスワード変更時も再実行）
```

### 地図データ

地図ファイル（`public/topo/`）はリポジトリに含まれています。市区町村の判定に使う DB 側の境界データは、最初に1回だけ取り込みます。

1. [国土数値情報 行政区域データ（N03）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html) から最新年度の **全国** データ（GeoJSON か Shapefile）をダウンロードして展開する
2. 取り込む（地図ファイルを作り直すときは `npm run build:topo`）

```bash
npm run import:n03 -- path/to/N03-xxxx.shp     # Shapefile で文字化けしたら --encoding=shiftjis
```

再取り込みしても写真は消えません。合併で消えた市区町村も、写真があれば残ります。

### 起動

```bash
npm run build && npm run start     # http://localhost:3000
```

### PC の起動時に自動で立ち上げる（Windows）

```powershell
powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1
```

サインインすると、Docker Desktop と DB を起動してから 3000 番でアプリを立ち上げます（ログは `data/logs/family.log`）。コードを更新したら、次のコマンドでビルドし直して再起動します（タスクを止めるだけでは動いているサーバーが残るため、それも止めます）。

```powershell
powershell -ExecutionPolicy Bypass -File scripts\update-family.ps1
```

### iPhone で使う

カメラと位置情報は HTTPS でしか動きません。

- **おすすめは Tailscale です。** PC と iPhone に Tailscale を入れて `tailscale serve --bg 3000` を実行すると、`https://<PC名>.<tailnet>.ts.net` を自分たちの端末だけで開けます。
- **LAN 内だけで使う場合:** `npm run dev:https` → `https://<PCのIPアドレス>:3000`。mkcert のルート証明書を iPhone に入れて信頼する必要があります。

開いたら、Safari の共有ボタンから「ホーム画面に追加」を選ぶと、アプリのように使えます。

### 写真の保存先

- ローカル: `./data/uploads`（`STORAGE=local`）
- Cloudflare R2: `STORAGE=r2` と `R2_*` を設定する。バケットは非公開のままで、画像はアプリのログイン付きルートから配信します。

## テスト

```bash
npm test
```

DB を使うテストは `photomap_test` に対して実行します（`docker compose up -d` が必要）。

## 出典

- 行政区域の境界は「国土数値情報（行政区域データ）」（国土交通省）を加工して作成しています。
- デモ版のサンプル写真は Wikimedia Commons の CC0 の写真です（[一覧](public/demo/CREDITS.md)）。
