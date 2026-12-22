# 平成フォトマップ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 夫婦2人用のPWA。平成風フィルターをかけて撮った写真を、撮影地点の都道府県・市区町村に自動で振り分けて日本地図に記録する。

**Architecture:** Next.js（App Router）で、Route Handler を API にする。PostgreSQL + PostGIS が行政区域ポリゴンを持ち、`ST_Contains` で逆ジオコーディングする。フロントは D3（d3-geo）で SVG 地図を描く。県単位に分割した TopoJSON を遅延読み込みする。フィルターは `Uint8ClampedArray` を受け取る純粋関数で、撮影時（フル解像度）とプレビュー（縮小フレーム）の両方で同じ関数を使う。

**Tech Stack:** Next.js（create-next-app@latest, TypeScript, Tailwind）、PostgreSQL 16 + PostGIS 3（docker compose）、Drizzle ORM + `postgres`、Auth.js v5（Credentials）、d3-geo / topojson-client、mapshaper（ビルド時のみ）、Vitest + Testing Library、@aws-sdk/client-s3（R2）

**Spec:** `docs/superpowers/specs/2026-12-22-heisei-photo-map-design.md`

## Global Constraints

- Next.js + PostgreSQL（ユーザー指定）。PostGIS 拡張を使う
- カメラと位置情報は HTTPS 前提。開発中は `next dev --experimental-https` で、スマホ実機から確認できるようにする
- 主な対象は iPhone Safari。`getUserMedia` には `playsInline` と `muted` の video を使う
- 利用者は2人で、アカウントも2つ。地図は2人で共有の1枚。写真ごとに `userId`（撮った人）を記録する
- 行政区域データは国土数値情報 N03（最新年度の GeoJSON）
- 政令指定都市は区を統合して「市」単位にする。東京23区は区のまま（Claude の判断。市ごとに見たいという要望に合わせた）
- 画像はDBに入れない。DB にはストレージのキー・緯度経度・県/市コードだけを保存する。元画像とフィルター後の画像の両方を保存する
- 保存する画像は長辺 1600px までに縮小し、JPEG 品質 0.85 にする
- 日付の写し込みは端末のローカル時刻で、書式は `'YY MM DD`（例: `'26 12 22`）。色はオレンジ（`#ff8a1f` 前後）
- 写真ファイルは認証済みのルート経由でだけ配信する。公開URLにしない

## Review Focus

1. **位置情報が拒否された・タイムアウトした** → 撮影は保存し、`prefCode/cityCode = null`（場所未設定）にする。あとで場所を指定できる。テストは Task 6 にある
2. **海沿いや境界付近で、どのポリゴンにも入らない点** → 半径 2km 以内で最も近い市区町村に割り当てる。それでもなければ null。テストは Task 3 にある
3. **ログインしていない人が画像URLを直接開く** → 401 を返す。テストは Task 6 にある
4. **UTCの深夜帯（日本時間の朝）に撮った写真の日付スタンプ** → ローカル日付になる。テストは Task 7 にある
5. **写真が0枚の県・市、写真が1枚しかない最大値** → 色のスケールが 0 で割り算して壊れない。テストは Task 9 にある

---

## File Structure

```
docker-compose.yml               PostGIS（dev と test の2つのDB）
drizzle.config.ts
src/db/schema.ts                 users / municipalities / photos
src/db/client.ts                 db インスタンス
scripts/import-n03.ts            N03 GeoJSON → municipalities（政令市は統合）
scripts/build-topo.ts            N03 → public/topo/japan.json, public/topo/{pref}.json
scripts/seed-users.ts            環境変数から2ユーザーを作る
src/lib/geo/locate.ts            緯度経度 → 県/市
src/lib/storage/index.ts         Storage インターフェースと実装の選択
src/lib/storage/local.ts / r2.ts
src/lib/photos/repo.ts           photos テーブルの CRUD と集計
src/auth.ts                      Auth.js 設定
src/middleware.ts                未ログインを /login へリダイレクト
src/app/api/photos/route.ts      POST（アップロード）/ GET（一覧）
src/app/api/photos/[id]/route.ts PATCH（場所を後から設定）
src/app/api/photos/[id]/image/route.ts  GET（認証付きの画像配信）
src/app/api/stats/route.ts       県別・市別の枚数
src/lib/filter/heisei.ts         フィルターの純粋関数とプリセット
src/lib/filter/stamp.ts          日付スタンプの文字列と描画
src/app/camera/page.tsx + src/components/camera/*
src/lib/map/scale.ts / zoom.ts   色スケールとズーム変換の純粋関数
src/components/map/JapanMap.tsx  全国表示・県の拡大・市区町村レイヤー
src/app/page.tsx                 トップ（地図）
src/app/city/[code]/page.tsx     市のアルバム
src/app/unlocated/page.tsx       場所未設定の写真
src/app/login/page.tsx
public/manifest.webmanifest, public/icons/*
tests/**                         Vitest（DB テストは photomap_test を使う）
```

---

### Task 1: プロジェクト雛形・DB・スキーマ

**Files:**
- Create: `docker-compose.yml`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `vitest.config.ts`, `tests/setup-db.ts`, `.env.example`
- Test: `tests/db/schema.test.ts`

**Interfaces:**
- Produces:
  - `db`（`src/db/client.ts`。`DATABASE_URL` を見る）
  - `users { id: uuid, name: text, email: text unique, passwordHash: text }`
  - `municipalities { code: text pk (5桁), prefCode: text (2桁), prefName: text, cityName: text, geom: geometry(MultiPolygon,4326) }`。geom に GIST インデックスを張る
  - `photos { id: uuid, userId: uuid, originalKey: text, filteredKey: text, filter: text, lat: double|null, lng: double|null, prefCode: text|null, cityCode: text|null, takenAt: timestamptz, createdAt: timestamptz }`
  - `resetDb()`（`tests/setup-db.ts`。test DB の photos と users を truncate する）

- [ ] **Step 1:** `npx create-next-app@latest . --ts --tailwind --app --src-dir --eslint` を実行し、続けて `git init` する。drizzle-orm、postgres、drizzle-kit、vitest、@testing-library/react、jsdom を入れる
- [ ] **Step 2:** `docker-compose.yml` に `postgis/postgis:16-3.4` を書く。init SQL で `photomap` と `photomap_test` の2つのDBを作り、両方で `CREATE EXTENSION postgis` を実行する
- [ ] **Step 3:** 失敗するテストを書く: `schema.test.ts` の「municipalities に MultiPolygon を挿入し、ST_Contains で取得できる」。正方形ポリゴン（139.0〜139.1, 35.0〜35.1）を入れて、点 (139.05, 35.05) で1件返ることを確認する
- [ ] **Step 4:** `npx vitest run tests/db` を実行する → FAIL（テーブルがない）
- [ ] **Step 5:** スキーマを実装し、`drizzle-kit push` を dev と test の両方に流す（`npm run db:push` と `db:push:test`）。geometry 型は Drizzle の `customType` で定義する
- [ ] **Step 6:** `npx vitest run tests/db` を実行する → PASS
- [ ] **Step 7:** コミット `chore: scaffold Next.js, PostGIS and schema`

### Task 2: 行政区域データの取り込みと TopoJSON の生成

**Files:**
- Create: `scripts/import-n03.ts`, `scripts/build-topo.ts`, `scripts/n03-normalize.ts`, `tests/fixtures/n03-mini.geojson`
- Test: `tests/scripts/n03-normalize.test.ts`

**Interfaces:**
- Produces:
  - `normalizeN03(feature): { code, prefCode, prefName, cityName } | null`。N03_007 が code。政令市の区は親の市コードに寄せ、cityName は N03_004 を捨てて N03_003 にする。所属未定地（code が空）は null
  - `public/topo/japan.json`: objects.prefs。properties は `{ prefCode, prefName }`
  - `public/topo/{prefCode}.json`: objects.cities。properties は `{ code, cityName }`
- 政令市の親コードは総務省の団体コード表の対応（例: 横浜市の各区 141xx → 14100）を `scripts/designated-cities.ts` に定数で持つ

- [ ] **Step 1:** fixture を作る: 横浜市西区・中区（14103, 14104）、千代田区（13101）、コードが空の所属未定地の4件
- [ ] **Step 2:** 失敗するテストを書く: 西区と中区は `{code:'14100', cityName:'横浜市'}`、千代田区は `{code:'13101', cityName:'千代田区'}`、所属未定地は `null`
- [ ] **Step 3:** `npx vitest run tests/scripts` を実行する → FAIL
- [ ] **Step 4:** `normalizeN03` を実装する
- [ ] **Step 5:** `npx vitest run tests/scripts` を実行する → PASS
- [ ] **Step 6:** `import-n03.ts` を実装する。GeoJSON をストリームで読み、一時テーブルに入れたあと、`INSERT ... SELECT code, ..., ST_Multi(ST_Union(geom)) GROUP BY code` で統合する。`build-topo.ts` は mapshaper で `-simplify 3% keep-shapes` にかけ、全国（県で dissolve）と県別に出力する
- [ ] **Step 7:** 実データで確認する: `npm run import:n03 -- <path>` を実行したあと、`SELECT count(*) FROM municipalities` が 1,700〜1,800 程度になる。`public/topo/japan.json` は 500KB 以下、各県のファイルは 300KB 以下
- [ ] **Step 8:** コミット `feat: import N03 boundaries and build topojson`

### Task 3: 逆ジオコーディング

**Files:**
- Create: `src/lib/geo/locate.ts`
- Test: `tests/geo/locate.test.ts`

**Interfaces:**
- Produces: `locate(lat: number, lng: number): Promise<Place | null>`、`type Place = { prefCode: string; prefName: string; cityCode: string; cityName: string }`

- [ ] **Step 1:** 失敗するテストを書く（Task 1 と同じ正方形ポリゴンを code `99001` で入れる）
  - `locate(35.05, 139.05)` → `cityCode: '99001'`
  - ポリゴンの外 1km（`locate(35.05, 139.11)`）→ `'99001'`（2km 以内なので最寄りに寄せる）
  - ポリゴンの外 10km → `null`
- [ ] **Step 2:** `npx vitest run tests/geo` を実行する → FAIL
- [ ] **Step 3:** 実装する。まず `ST_Contains`。なければ `ST_DWithin(geom::geography, point::geography, 2000)` を `ST_Distance` 順に並べて1件取る
- [ ] **Step 4:** `npx vitest run tests/geo` を実行する → PASS
- [ ] **Step 5:** コミット `feat: reverse geocode with PostGIS`

### Task 4: 認証（2ユーザー）

**Files:**
- Create: `src/auth.ts`, `src/middleware.ts`, `src/app/login/page.tsx`, `scripts/seed-users.ts`
- Test: `tests/auth/verify.test.ts`

**Interfaces:**
- Produces: `verifyCredentials(email: string, password: string): Promise<{ id: string; name: string } | null>`（`src/auth.ts` から export）、`auth()`（Auth.js）。セッションの `user.id` は users.id
- seed は `APP_USERS="名前:email:password,名前:email:password"` から bcryptjs でハッシュを作り、upsert する

- [ ] **Step 1:** 失敗するテストを書く: 正しいパスワードなら `{id, name}`、間違ったパスワードなら null、存在しない email なら null
- [ ] **Step 2:** `npx vitest run tests/auth` を実行する → FAIL
- [ ] **Step 3:** `verifyCredentials` と Auth.js の Credentials provider（JWT セッション）、seed スクリプトを実装する。middleware は `/login`、`/api/auth`、`/manifest.webmanifest`、`/icons` 以外を保護する
- [ ] **Step 4:** `npx vitest run tests/auth` を実行する → PASS
- [ ] **Step 5:** 手動で確認する: `npm run dev` で `/` を開くと `/login` に飛ぶ。ログインすると `/` に戻る
- [ ] **Step 6:** コミット `feat: credentials auth for two users`

### Task 5: ストレージ

**Files:**
- Create: `src/lib/storage/index.ts`, `local.ts`, `r2.ts`
- Test: `tests/storage/local.test.ts`

**Interfaces:**
- Produces: `interface Storage { put(key: string, body: Buffer, contentType: string): Promise<void>; get(key: string): Promise<{ body: Buffer; contentType: string } | null> }`、`getStorage(): Storage`（`STORAGE=local|r2`。local の置き場所は `./data/uploads`、`.gitignore` に入れる）
- キーの形式: `photos/{photoId}/original.jpg`、`photos/{photoId}/filtered.jpg`

- [ ] **Step 1:** 失敗するテストを書く: 一時ディレクトリで put したものを get すると同じバイト列と contentType が返る。存在しないキーなら null
- [ ] **Step 2:** `npx vitest run tests/storage` を実行する → FAIL
- [ ] **Step 3:** local を実装する（contentType は `.meta.json` に隣置きする）。r2 は S3 互換クライアントで実装する（テスト対象外）
- [ ] **Step 4:** `npx vitest run tests/storage` を実行する → PASS
- [ ] **Step 5:** コミット `feat: local and R2 storage`

### Task 6: 写真 API

**Files:**
- Create: `src/lib/photos/repo.ts`, `src/app/api/photos/route.ts`, `src/app/api/photos/[id]/route.ts`, `src/app/api/photos/[id]/image/route.ts`, `src/app/api/stats/route.ts`
- Test: `tests/api/photos.test.ts`, `tests/photos/repo.test.ts`

**Interfaces:**
- Consumes: `locate`（Task 3）、`getStorage`（Task 5）、`auth`（Task 4）
- Produces:
  - `POST /api/photos`（multipart）: `original: File, filtered: File, filter: string, takenAt: ISO文字列, lat?: string, lng?: string` → `201 { id, place: Place | null }`
  - `GET /api/photos?city={code}` / `?unlocated=1` → `PhotoDTO[]`、`PhotoDTO = { id, userName, filter, takenAt, lat, lng, prefCode, cityCode, cityName, imageUrl: '/api/photos/{id}/image', originalUrl: '...?v=original' }`。新しい順
  - `PATCH /api/photos/[id]` `{ lat, lng }` → locate を再実行して更新し、`{ place }` を返す
  - `GET /api/photos/[id]/image[?v=original]` → JPEG。`Cache-Control: private, max-age=31536000, immutable`
  - `GET /api/stats` → `{ prefs: Record<prefCode, number>, cities: Record<cityCode, number> }`
  - repo: `insertPhoto`、`listByCity`、`listUnlocated`、`updateLocation`、`countByPref`、`countByCity`
- テスト内では `auth` を vi.mock で差し替える

- [ ] **Step 1:** 失敗するテストを書く
  - lat/lng ありで POST すると 201 が返り、`place.cityCode === '99001'`。ストレージにキーが2つできる
  - lat/lng なしで POST すると 201 が返り、`place === null`。`GET ?unlocated=1` に出てくる
  - PATCH で場所を設定すると、unlocated から消えて `?city=99001` に出てくる
  - 未ログインのとき POST / GET image → 401
  - `filtered` が欠けている POST → 400
  - stats が `{ prefs: {'99': 1}, cities: {'99001': 1} }` を返す
- [ ] **Step 2:** `npx vitest run tests/api tests/photos` を実行する → FAIL
- [ ] **Step 3:** repo と Route Handler を実装する。ファイルは 10MB を超えたら 413 を返す
- [ ] **Step 4:** `npx vitest run tests/api tests/photos` を実行する → PASS
- [ ] **Step 5:** コミット `feat: photo upload, listing and stats API`

### Task 7: 平成フィルター

**Files:**
- Create: `src/lib/filter/heisei.ts`, `src/lib/filter/stamp.ts`
- Test: `tests/filter/heisei.test.ts`, `tests/filter/stamp.test.ts`

**Interfaces:**
- Produces:
  - `type FilterParams = { warmth: number; greenShadow: number; contrast: number; fade: number; grain: number; vignette: number; bloom: number; scale: number }`
  - `PRESETS: Record<'compact' | 'utsurun' | 'night', { label: string; params: FilterParams }>`。ラベルは「コンデジ」「写ルンです」「夜フラッシュ」
  - `applyHeisei(data: Uint8ClampedArray, width: number, height: number, params: FilterParams, seed?: number): void`（その場で書き換える。seed で粒子を決定的にする）
  - `formatDateStamp(date: Date): string` → `'26 12 22`
  - `drawDateStamp(ctx: CanvasRenderingContext2D, date: Date, width: number, height: number): void`（右下、7セグ風の等幅フォント、オレンジ、薄いにじみ）
- 処理の順番: トーンカーブ（contrast と fade で黒を持ち上げる）→ 色かぶり（warmth で R を上げて B を下げる。greenShadow で暗部の G を上げる）→ bloom（明部のぼかしを加算）→ 周辺減光 → 粒子（輝度ノイズ）。`scale` は撮影時の縮小率で、呼び出し側が使う

- [ ] **Step 1:** 失敗するテストを書く
  - `formatDateStamp(new Date(2026, 11, 22))` → `"'26 12 22"`
  - ローカル時刻を基準にする: `TZ=Asia/Tokyo` で `new Date('2026-12-21T23:30:00Z')` → `"'26 12 22"`（vitest の env で TZ を設定する）
  - `applyHeisei` に全画素グレー(128) を入れ、`warmth > 0` のとき中央画素が R > B になる
  - `vignette > 0` のとき、角の輝度が中央より低い
  - 同じ seed なら出力が完全に一致する
  - 全画素黒(0) で `fade > 0` のとき、黒が持ち上がる（R > 0）
- [ ] **Step 2:** `npx vitest run tests/filter` を実行する → FAIL
- [ ] **Step 3:** 実装する。bloom は輝度 > 200 の画素を 1/4 に縮小してボックスブラーをかけ、加算する
- [ ] **Step 4:** `npx vitest run tests/filter` を実行する → PASS
- [ ] **Step 5:** コミット `feat: heisei film filter and date stamp`

### Task 8: カメラ画面

**Files:**
- Create: `src/app/camera/page.tsx`, `src/components/camera/CameraView.tsx`, `src/components/camera/useGeolocation.ts`, `src/components/camera/capture.ts`
- Test: `tests/camera/capture.test.ts`, `tests/camera/useGeolocation.test.ts`

**Interfaces:**
- Consumes: `PRESETS`、`applyHeisei`、`drawDateStamp`（Task 7）、`POST /api/photos`（Task 6）
- Produces:
  - `fitSize(w: number, h: number, maxEdge = 1600): { width: number; height: number }`
  - `buildUploadForm(input: { original: Blob; filtered: Blob; filter: string; takenAt: Date; coords: { lat: number; lng: number } | null }): FormData`
  - `useGeolocation(): { coords: {lat,lng} | null; status: 'pending' | 'ok' | 'denied' | 'unavailable' }`（画面を開いたら watchPosition を始める。timeout は 10s、maximumAge は 60s）
- 画面: プレビュー用 canvas は長辺 480px 程度に縮めた video フレームに `applyHeisei` をかけ、requestAnimationFrame で描く（粒子の seed はフレームごとに変える）。下部にプリセット切替とシャッター。撮影するとフル解像度で処理し、2枚の Blob を送る。成功したら「〇〇市に記録しました」を出し、地図へ戻るか撮り続けるかを選べる。位置が取れていないときはシャッターの横に「場所未設定で保存されます」と出す

- [ ] **Step 1:** 失敗するテストを書く
  - `fitSize(4032, 3024)` → `{1600, 1200}`。`fitSize(800, 600)` → そのまま
  - `buildUploadForm` で coords が null なら、FormData に lat/lng が含まれない。takenAt は ISO 文字列になる
  - `useGeolocation`: navigator.geolocation をモックし、PERMISSION_DENIED を返すと `status: 'denied'`、coords は null
- [ ] **Step 2:** `npx vitest run tests/camera` を実行する → FAIL
- [ ] **Step 3:** 実装する。`facingMode: 'environment'`、video は `playsInline muted autoPlay`
- [ ] **Step 4:** `npx vitest run tests/camera` を実行する → PASS
- [ ] **Step 5:** 実機で確認する: `npm run dev -- --experimental-https --hostname 0.0.0.0` を起動し、iPhone で `https://<PCのIP>:3000/camera` を開く。プレビューにフィルターがかかり、撮影すると市名が表示され、DB に1行増える
- [ ] **Step 6:** コミット `feat: camera screen with live heisei preview`

### Task 9: 日本地図（全国 → 県の拡大 → 市区町村）

**Files:**
- Create: `src/lib/map/scale.ts`, `src/lib/map/zoom.ts`, `src/components/map/JapanMap.tsx`, `src/app/page.tsx`
- Test: `tests/map/scale.test.ts`, `tests/map/zoom.test.ts`

**Interfaces:**
- Consumes: `GET /api/stats`、`GET /api/photos?city=`（Task 6）、`public/topo/*.json`（Task 2）
- Produces:
  - `fillFor(count: number, max: number): string`。0 なら未訪問色（`#e8e1d4`）、1 以上なら 5 段階の暖色ランプ。max が 0 か 1 でも壊れない
  - `zoomTo(bounds: [[x0,y0],[x1,y1]], width: number, height: number, padding = 0.9): { k: number; x: number; y: number }`
  - `<JapanMap stats={...} />`: 投影は `geoMercator().fitSize`。沖縄は位置を移さない（Claude の判断。実際の地理を優先する）
- 操作: 県をタップすると `{pref}.json` を fetch し、d3-transition（600ms）でズームして市区町村の境界を描く。写真のある市を塗り、写真の lat/lng にピンを立てる。市をタップすると `/city/{code}` へ移動する。左上の「← 全国」で戻る。URL に `?pref=13` を反映し、戻るボタンでも戻れるようにする。右下にカメラへの FAB を置く。上部に「〇県 / 〇市町村 制覇」を出す

- [ ] **Step 1:** 失敗するテストを書く
  - `fillFor(0, 10)` → `'#e8e1d4'`。`fillFor(1, 1)` は最も濃い色で、例外にならない。`fillFor(0, 0)` → 未訪問色。`fillFor(10, 10) !== fillFor(1, 10)`
  - `zoomTo([[0,0],[100,100]], 400, 400)` → `k = 3.6`、ズームの中心が (50,50) に来る
- [ ] **Step 2:** `npx vitest run tests/map` を実行する → FAIL
- [ ] **Step 3:** 純粋関数と JapanMap を実装する。見た目は紙っぽい背景、県境は細い焦げ茶の線にする
- [ ] **Step 4:** `npx vitest run tests/map` を実行する → PASS
- [ ] **Step 5:** 手動で確認する: Task 8 で撮った写真の県が塗られている。タップで拡大し、該当の市が塗られてピンが立つ。iPhone で拡大がカクつかない
- [ ] **Step 6:** コミット `feat: drill-down japan map`

### Task 10: 市のアルバムと場所未設定の写真

**Files:**
- Create: `src/app/city/[code]/page.tsx`, `src/app/unlocated/page.tsx`, `src/components/photo/PhotoGrid.tsx`, `src/components/photo/PhotoViewer.tsx`, `src/components/map/LocationPicker.tsx`
- Test: `tests/photo/PhotoGrid.test.tsx`

**Interfaces:**
- Consumes: `GET /api/photos?city=` / `?unlocated=1`、`PATCH /api/photos/[id]`（Task 6）、`zoomTo`（Task 9）
- Produces: `<PhotoGrid photos={PhotoDTO[]} onSelect={(p) => void} />`。月ごとに見出しを付ける（`2026年12月`）
- 市のページ: 見出しは「横浜市（神奈川県）・12枚」。グリッドの写真をタップすると全画面ビューアが開き、撮った人・日付・元画像の表示切替がある
- 場所未設定のページ: 写真を選ぶと LocationPicker が開く。全国→県とタップして地点を選び、PATCH する。トップ画面に件数のバッジを出す

- [ ] **Step 1:** 失敗するテストを書く: 11月と12月の写真が混ざった配列を渡すと、見出しが「2026年12月」「2026年11月」の順に並ぶ。写真をクリックすると onSelect に該当の写真が渡る
- [ ] **Step 2:** `npx vitest run tests/photo` を実行する → FAIL
- [ ] **Step 3:** 実装する
- [ ] **Step 4:** `npx vitest run tests/photo` を実行する → PASS
- [ ] **Step 5:** 手動で確認する: 位置情報を拒否して撮影すると /unlocated に出る。場所を指定すると地図に反映される
- [ ] **Step 6:** コミット `feat: city album and unlocated photos`

### Task 11: PWA 化と仕上げ

**Files:**
- Create: `public/manifest.webmanifest`, `public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `README.md`
- Modify: `src/app/layout.tsx`（manifest、`apple-mobile-web-app-capable`、theme-color）

- [ ] **Step 1:** manifest を書く（`display: standalone`、`start_url: /`、名前「平成フォトマップ」）。アイコンを置き、layout にメタタグを入れる
- [ ] **Step 2:** README に、セットアップ（docker compose、N03 のダウンロード先、import/topo/seed コマンド、HTTPS での実機確認、R2 の環境変数）を書く
- [ ] **Step 3:** 確認する: `npm run build` が成功し、`npx vitest run` が全部 PASS する。iPhone でホーム画面に追加し、スタンドアロンで起動してカメラが使える
- [ ] **Step 4:** コミット `feat: PWA manifest and README`
