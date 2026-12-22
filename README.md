# 平成フォトマップ

撮った写真が、撮った場所の都道府県・市区町村に自動でたまっていく、ふたり用の写真帳です。
写真は平成のコンデジ／写ルンです風に仕上がり、右下にオレンジの日付が入ります。

- Next.js 16（App Router）/ PostgreSQL 16 + PostGIS / D3（d3-geo）
- 設計: `docs/superpowers/specs/2026-12-22-heisei-photo-map-design.md`

## はじめて動かす

```bash
cp .env.example .env.local      # SESSION_SECRET と APP_USERS を書きかえる
docker compose up -d            # PostGIS（ポート 5433）
npm install
npm run db:migrate
npm run db:migrate:test
npm run seed:users              # APP_USERS の2人を作成（パスワード変更時も再実行）
```

### 地図データの準備（最初に1回）

1. [国土数値情報 行政区域データ（N03）](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2025.html) から最新年度の **全国** データ（GeoJSON か Shapefile）をダウンロードして展開
2. 取り込みと地図ファイルの生成

```bash
npm run import:n03 -- path/to/N03-xxxx.geojson     # Shapefile で文字化けしたら --encoding=shiftjis
npm run build:topo                                  # public/topo/*.json を生成
```

再取り込みしても写真は消えません（合併で消えた市区町村も、写真があれば残ります）。

### 起動

```bash
npm run dev           # http://localhost:3000
```

## iPhone で試す

カメラと位置情報は HTTPS でしか動きません。どちらかの方法で開いてください。

- **かんたん:** `cloudflared tunnel --url http://localhost:3000` を実行し、表示された `https://…trycloudflare.com` を iPhone の Safari で開く
- **LAN 内:** `npm run dev:https` → `https://<PCのIPアドレス>:3000`。mkcert のルート証明書を iPhone に入れて信頼する必要があります

開いたら Safari の共有ボタン →「ホーム画面に追加」で、アプリのように使えます。

## 写真の保存先

- 開発中: `./data/uploads`（`STORAGE=local`）
- 本番: Cloudflare R2（`STORAGE=r2` と `R2_*` を設定）。バケットは非公開のままで、画像はアプリのログイン付きルートから配信します

## テスト

```bash
npm test
```

DB を使うテストは `photomap_test` に対して実行します（`docker compose up -d` が必要）。

## 出典

行政区域の境界は「国土数値情報（行政区域データ）」（国土交通省）を加工して作成しています。
