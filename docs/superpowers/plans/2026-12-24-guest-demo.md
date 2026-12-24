# ゲスト用デモ版 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ビルド時に `NEXT_PUBLIC_DEMO=1` を指定すると、ログインも DB も使わず、写真をブラウザ内（IndexedDB）にだけ保存するゲスト用デモ版になるようにする。

**Architecture:** クライアント側に `PhotoStore` という窓口を1つ作る。家族用は今の `/api/photos` を呼ぶ実装、デモ版は IndexedDB とブラウザ内の市区町村判定を使う実装にする。サーバーで DB を読んでいる3画面（`/`、`/city/[code]`、`/unlocated`）は、デモ版のときだけクライアント部品に差し替える。`proxy.ts` はデモ版では認証せず、`/login` と `/api/*` を 404 にする。

**Tech Stack:** Next.js 16.5（App Router、Cache Components）、React 19.3、d3-geo（`geoContains`）、topojson-client、IndexedDB（ライブラリなしの薄いラッパー）、Vitest 5 + jsdom + `fake-indexeddb`（devDependency として追加）

**Spec:** `docs/superpowers/specs/2026-12-24-guest-demo-design.md`

## Global Constraints

- フラグは `process.env.NEXT_PUBLIC_DEMO === "1"` だけ。未設定なら家族用の動作・認証・API を一切変えない。
- デモ版はゲストの写真や位置情報をサーバーに送らない。`fetch("/api/...")` は家族用の実装の中だけに置く。
- 最初の画面の文言は「デモ版です。写真はこの端末の中にだけ保存されます」、ボタンは「試してみる」。
- 地図上部のリセットボタンの文言は「デモをリセット」。押すとサンプルだけの状態に戻る。
- 市区町村判定は「含む市区町村 → なければ境界から約2km以内の最寄り → それもなければ場所未設定（null）」。
- サンプルは6枚前後、3〜4県、主要都市。お二人の実際の写真は使わない。画像のダウンロードはユーザーの許可を取ってから行う。
- 撮影者名は、デモの撮影分が「ゲスト」、サンプルが「サンプル」。
- 既存の文言、配色、`.dot` / `.shutter` などのクラスはそのまま使う。

## Review Focus

1. **デモ版のビルドで `/api` への通信や DB 接続が1回でも起きないこと。** Task 7 で、通信の記録を見て確認する。
2. **地図の簡略化された海岸線のすぐ外（港や砂浜）で撮った場合:** 判定が場所未設定にならず、最寄りの市区町村に入ること。Task 1 のテスト「境界の少し外は最寄りに寄せる」で確かめる。
3. **IndexedDB が使えないブラウザ（古い iOS のプライベートブラウズなど）:** 画面が真っ白にならず、「この端末では保存できません」と表示されること。Task 2 のテストで確かめる。
4. **ページを開き直すたびにサンプルが重複して増えないこと。** リセットするとサンプルだけに戻ること。Task 5 のテストで確かめる。
5. **フラグなしでは、今までどおりログインを求めること。** Task 4 の proxy テスト「フラグなしなら従来どおり」で確かめる。

---

### Task 1: ブラウザ内の市区町村判定

**Files:**
- Create: `src/lib/geo/locateClient.ts`
- Test: `tests/geo/locateClient.test.ts`

**Interfaces:**
- Consumes: `loadTopo<P>(name, object)`（`src/components/map/useTopo.ts`）。`Place` 型（`src/lib/geo/locate.ts` から `import type`）。
- Produces:
  - `findFeature<P>(lng: number, lat: number, fc: FeatureCollection<Geometry, P>, maxKm: number): Feature<Geometry, P> | null`
    - 含む地物を返す。なければ、境界までの距離が `maxKm` 以内で一番近い地物を返す。
  - `locateFrom(lat, lng, prefs: FeatureCollection<Geometry, {prefCode; prefName}>, loadCities: (prefCode) => Promise<FeatureCollection<Geometry, {code; cityName}>>): Promise<Place | null>`
  - `locateClient(lat: number, lng: number): Promise<Place | null>`
    - `loadTopo` で `japan` / `prefs` と `{prefCode}` / `cities` を使う。

- [ ] **Step 1: テストを書く**

  四角い地物で作った2県・3市の FeatureCollection を使う。
  - `findFeature` の内側の点は、その地物を返す。
  - 境界の外0.5kmの点は、`maxKm=2` で最寄りの地物を返す。
  - 外5kmの点は null。
  - `locateFrom`:
    - 県の簡略化境界の外1kmの点（海岸のすぐ外を想定）は、県の候補を10km以内まで広げ、市は2km以内で決まる。結果は `{prefCode, prefName, cityCode, cityName}`。
    - 海の真ん中（どこからも50km）は null。

- [ ] **Step 2: 実行して失敗を確認する**

  Run: `npx vitest run tests/geo/locateClient.test.ts`
  Expected: FAIL（モジュールがない）

- [ ] **Step 3: 実装する**
  - 含むかどうかは d3-geo の `geoContains`。
  - 境界までの距離は、全リングの線分への点からの距離にする。緯度補正つきの正距円筒近似（1度≒111.32km、経度は `cos(lat)` 倍）で km を出す。
  - 県の候補は、含む県、なければ10km以内の近い順に最大2県。その県の市区町村ファイルで、`findFeature(…, 2)` が最初に見つかったものを返す。
  - 定数は `PREF_SEARCH_KM = 10`、`CITY_NEAREST_KM = 2`。

- [ ] **Step 4: 実行して成功を確認する**

  Run: `npx vitest run tests/geo/locateClient.test.ts`
  Expected: PASS

- [ ] **Step 5: コミットする**

  `git add src/lib/geo/locateClient.ts tests/geo/locateClient.test.ts && git commit -m "feat(demo): client-side municipality lookup"`

### Task 2: IndexedDB の写真保存

**Files:**
- Create: `src/lib/demo/flag.ts`, `src/lib/demo/localDb.ts`
- Modify: `package.json`（devDependency `fake-indexeddb`）
- Test: `tests/demo/localDb.test.ts`

**Interfaces:**
- Produces:
  - `IS_DEMO: boolean`（`flag.ts`、値は `process.env.NEXT_PUBLIC_DEMO === "1"`）
  - `type LocalPhoto = { id: string; userName: string; filter: string; takenAt: string; lat: number | null; lng: number | null; place: Place | null; original: Blob; filtered: Blob; sample: boolean }`
  - `openLocalDb(idb?: IDBFactory): Promise<LocalDb>`。IndexedDB がない、または開けないときは `LocalDbUnavailable` エラーを投げる。
  - `interface LocalDb { all(): Promise<LocalPhoto[]>; put(p: LocalPhoto): Promise<void>; get(id: string): Promise<LocalPhoto | undefined>; clear(): Promise<void> }`
  - DB 名は `heisei-photo-map-demo`、ストア名は `photos`、keyPath は `id`、バージョンは 1。

- [ ] **Step 1: 依存を追加する**

  `npm install -D fake-indexeddb`

- [ ] **Step 2: テストを書く**

  `import "fake-indexeddb/auto"` を使う。
  - put した写真が all と get で返る。Blob の中身が `await blob.text()` で一致する。
  - clear で空になる。
  - `openLocalDb(undefined as unknown as IDBFactory)` は、IndexedDB がない状態として `LocalDbUnavailable` を投げる。
  - テストごとに `indexedDB.deleteDatabase` で初期化する。

- [ ] **Step 3: 実行して失敗を確認する**

  Run: `npx vitest run tests/demo/localDb.test.ts`
  Expected: FAIL

- [ ] **Step 4: 実装する**

  引数 `idb` の既定は `globalThis.indexedDB`。

- [ ] **Step 5: 実行して成功を確認し、コミットする**

  Run: `npx vitest run tests/demo/localDb.test.ts`
  Expected: PASS

  `git add package.json package-lock.json src/lib/demo tests/demo && git commit -m "feat(demo): IndexedDB photo storage"`

### Task 3: PhotoStore 窓口と、既存3か所の置き換え

**Files:**
- Create: `src/lib/photos/store.ts`（型と `getPhotoStore`）、`src/lib/photos/apiStore.ts`、`src/lib/demo/demoStore.ts`
- Modify:
  - `src/components/camera/CameraView.tsx`（保存）
  - `src/components/map/JapanMap.tsx`（ピン取得。`Stats` 型の置き場を `store.ts` に移す）
  - `src/components/photo/UnlocatedList.tsx`（場所の設定）
- Test: `tests/photos/demoStore.test.ts`, `tests/photos/apiStore.test.ts`

**Interfaces:**
- Consumes:
  - Task 1 の `locateClient`
  - Task 2 の `openLocalDb` / `LocalPhoto` / `IS_DEMO`
  - 既存の `PhotoDTO`（`import type`）
- Produces（`store.ts`）:
  ```ts
  export type Stats = { prefs: Record<string, number>; cities: Record<string, number>; unlocated: number };
  export type NewPhoto = { original: Blob; filtered: Blob; filter: string; takenAt: Date; coords: { lat: number; lng: number } | null };
  export interface PhotoStore {
    stats(): Promise<Stats>;
    listByPref(prefCode: string): Promise<PhotoDTO[]>;
    listByCity(cityCode: string): Promise<PhotoDTO[]>;
    listUnlocated(): Promise<PhotoDTO[]>;
    add(p: NewPhoto): Promise<{ place: Place | null }>;
    setLocation(id: string, lat: number, lng: number): Promise<{ place: Place | null } | null>; // null = 保存失敗
  }
  export function getPhotoStore(): PhotoStore; // IS_DEMO ? demoStore : apiStore（1回だけ作って使い回す）
  ```
- `createDemoStore(deps: { db: () => Promise<LocalDb>; locate: (lat, lng) => Promise<Place | null>; objectUrl: (b: Blob) => string }): PhotoStore`
  - DTO の `imageUrl` / `originalUrl` は `objectUrl` で作る。同じ写真には同じ URL を返すようにキャッシュする。
  - `userName` は保存されている値を使う。
- `apiStore` は、今の3か所の fetch をそのまま移したもの。401 のときは「ログインが切れました。もう一度ログインしてください。」のエラーを投げる。

- [ ] **Step 1: テストを書く**

  `tests/photos/demoStore.test.ts`。`fake-indexeddb` を使い、`locate` はスタブにする。
  - add: 座標ありで `locate` の結果が `place` になる。座標なしは `place: null`。
  - stats が県別・市別・未設定の件数を返す。
  - listByCity / listByPref / listUnlocated の絞り込みと、撮影日の新しい順。
  - setLocation で未設定から市区町村つきになる。
  - 存在しない id の setLocation は null。

  `tests/photos/apiStore.test.ts`。`vi.stubGlobal("fetch", …)` を使う。
  - add が POST `/api/photos` に FormData を送り、`{place}` を返す。
  - 401 でエラーメッセージになる。
  - setLocation が PATCH を送る。

- [ ] **Step 2: 実行して失敗を確認する**

  Run: `npx vitest run tests/photos`
  Expected: FAIL

- [ ] **Step 3: 実装する**

  `store.ts`、`apiStore.ts`、`demoStore.ts` を作り、CameraView、JapanMap、UnlocatedList の fetch を `getPhotoStore()` の呼び出しに置き換える。画面の文言と動作は変えない。

- [ ] **Step 4: テスト、型チェック、lint を通す**

  Run: `npx vitest run && npx tsc --noEmit && npx eslint .`
  Expected: 全テスト PASS（既存59件＋新規）、エラー0

- [ ] **Step 5: コミットする**

  `git commit -am "refactor: PhotoStore with API and demo implementations"`（新規ファイルは `git add` してから）

### Task 4: デモ版の proxy と画面

**Files:**
- Modify: `src/proxy.ts`, `src/app/page.tsx`, `src/app/city/[code]/page.tsx`, `src/app/unlocated/page.tsx`, `src/components/map/JapanMap.tsx`（`onReset?: () => void` を受け取り、あれば「デモをリセット」を表示）
- Create:
  - `src/components/demo/DemoIntro.tsx`（最初の画面）
  - `src/components/demo/DemoHome.tsx`
  - `src/components/demo/DemoCity.tsx`
  - `src/components/demo/DemoUnlocated.tsx`
- Test: `tests/demo/proxy.test.ts`

**Interfaces:**
- Consumes: `getPhotoStore`、`Stats`（Task 3）、`seedSamples` / `resetDemo`（Task 5。このタスクでは空の仮実装を置き、Task 5 で中身を入れる）、`loadTopo`
- Produces:
  - `DemoHome`: 初回は `DemoIntro` を出す（`localStorage` の `demo-intro-seen`）。「試してみる」を押したら `seedSamples()` → `stats()` → `<JapanMap stats onReset />`。
  - `DemoCity({ code })`: 市名と県名は `loadTopo(code.slice(0,2), "cities")` と `japan` から引く。写真は `listByCity`。表示は今の市のアルバムと同じ見た目。
  - `DemoUnlocated`: `listUnlocated` を読んで `<UnlocatedList initial />`。
  - IndexedDB が使えないとき（`LocalDbUnavailable`）は、どの画面も「この端末ではデモの写真を保存できません。別のブラウザでお試しください。」と表示する。

- [ ] **Step 1: proxy のテストを書く**

  `vi.stubEnv("NEXT_PUBLIC_DEMO", …)` と `vi.resetModules()` のあと、動的 import する。
  - デモ版:
    - `/` は素通し（`x-middleware-next`）
    - `/login` は 404
    - `/api/photos` は 404
  - フラグなし: クッキーなしの `/` は `/login?next=%2F` に 307。`/api/stats` は 401。

- [ ] **Step 2: 実行して失敗を確認する**

  Run: `npx vitest run tests/demo/proxy.test.ts`
  Expected: デモ側のケースが FAIL

- [ ] **Step 3: 実装する**
  - `proxy.ts` の冒頭で `IS_DEMO` のときに分岐する。
  - 各 page は、`IS_DEMO` ならデモ部品を返す。`city/[code]` は `params` を Suspense の中で await し、5桁でなければ `notFound()`。
  - 家族用の分岐は今のコードのまま残す。

- [ ] **Step 4: テスト、型チェック、lint、両方のビルドを通す**

  Run: `npx vitest run && npx tsc --noEmit && npx eslint . && npx next build && NEXT_PUBLIC_DEMO=1 npx next build`
  Expected: すべて成功。デモ版のビルドで DB 接続エラーが出ない。

- [ ] **Step 5: コミットする**

  `git add -A src tests && git commit -m "feat(demo): guest mode pages and proxy"`

### Task 5: サンプル写真

**Files:**
- Create:
  - `public/demo/*.jpg`（6枚前後）
  - `public/demo/CREDITS.md`（出典とライセンス）
  - `src/lib/demo/samples.ts`
  - `src/lib/demo/seed.ts`
- Test: `tests/demo/seed.test.ts`

**Interfaces:**
- Produces:
  - `SAMPLES: { file: string; filter: PresetId; takenAt: string; lat: number; lng: number; place: Place }[]`（`samples.ts`）
    - `place` は家族用の DB（`locate`）で事前に引いた値を直接書く。
  - `seedSamples(deps?): Promise<void>`
    - DB が空、かつ `localStorage` の `demo-seeded` がないときだけ入れる。
  - `resetDemo(deps?): Promise<void>`
    - `clear` してから seed し直す。
  - 画像は `fetch("/demo/…")` で取り、`renderFiltered`（`capture.ts`）で平成フィルターと日付スタンプを付けて `filtered` にする。
  - `deps` でフィルター処理と fetch を差し替えられるようにして、テストではスタブにする。

- [ ] **Step 1: サンプル写真の入手元をユーザーに確認する（ここで止まる）**
  - 候補を提示して許可を取る。候補は、Wikimedia Commons のパブリックドメインまたは CC0 の、東京・大阪・京都・札幌・福岡・那覇あたりの風景写真。各候補について、ファイル名、URL、ライセンス、サイズを示す。
  - 許可が出たら、新しい空のフォルダにダウンロードする。長辺1600pxに縮めて `public/demo/` に置き、`CREDITS.md` に出典を書く。

- [ ] **Step 2: テストを書く**

  `fake-indexeddb` と、スタブの描画・fetch を使う。
  - 1回目の `seedSamples` で `SAMPLES.length` 件が入り、`userName` が「サンプル」、`sample: true`。
  - 2回目は増えない。
  - ゲストの写真を1枚足してから `resetDemo` すると、件数が `SAMPLES.length` に戻る。

- [ ] **Step 3: 失敗を確認し、実装し、成功を確認する**

  Run: `npx vitest run tests/demo/seed.test.ts`
  Expected: 最初は FAIL、実装後は PASS

- [ ] **Step 4: コミットする**

  `git add public/demo src/lib/demo tests/demo && git commit -m "feat(demo): sample photos"`

### Task 6: 地図ファイルの同梱、設定例、README

**Files:**
- Modify: `.gitignore`（`public/topo/` の行を削除）、`.env.example`（`# NEXT_PUBLIC_DEMO=1  # ゲスト用デモ版としてビルドする` を追加）、`README.md`
- Add: `public/topo/*.json`（今のファイルをそのままコミット）

- [ ] **Step 1: 地図ファイルを確認してコミットする**

  `public/topo` が48ファイル、約5MBであることを確認する。ホスティング先には N03 と DB がないので、生成物を git に入れる。

- [ ] **Step 2: README を書き換える**

  先頭に次を置く。
  - 「デモ」節: URL の欄（デプロイ後に記入）、画面写真の欄（Task 7 で撮影）、「ログイン不要・写真はブラウザ内にだけ保存」の一言
  - 「使った技術」節: Next.js 16（App Router / Cache Components / proxy）、PostgreSQL + PostGIS（市区町村判定、政令市の区の統合）、N03 から TopoJSON の生成、D3 による地図描画、Canvas の平成フィルター（純粋関数とテスト）、Vitest
  - 「デモ版の仕組み」節: `NEXT_PUBLIC_DEMO=1`、PhotoStore、IndexedDB、ブラウザでの判定
  - 「Vercel への公開」節: リポジトリを接続し、環境変数 `NEXT_PUBLIC_DEMO=1` を設定する
  - 家族用のセットアップ手順は、その下に残す。

- [ ] **Step 3: コミットする**

  `git add .gitignore .env.example README.md public/topo && git commit -m "docs: demo README and bundled map files"`

### Task 7: デモ版を通しで確認する

- [ ] **Step 1: デモ版を本番モードで起動する**

  `NEXT_PUBLIC_DEMO=1 npx next build && NEXT_PUBLIC_DEMO=1 npx next start -p 3200`
  - 家族用の3000番とは別のポートにする。

- [ ] **Step 2: ブラウザで一連の操作を確かめる**
  1. 最初の画面の文言と「試してみる」
  2. サンプルの入った地図。県をタップして拡大し、ピンが立つ
  3. 市のアルバム
  4. 「写真を選ぶ」で座標なしの写真を保存し、場所未設定になる
  5. 場所未設定の画面で地点をタップし、「〇〇に記録しました」が出る
  6. 「デモをリセット」でサンプルだけに戻る
  7. 開き直してもサンプルが増えない
  8. 通信の記録に `/api/` と `/login` が1件もない
  9. 地図表示中にリロードして、ログイン画面に飛ばない

- [ ] **Step 3: README 用の画面写真を撮る**

  スマホ幅（375×812）で、地図、県の拡大、撮影結果、アルバムの4枚を `docs/screenshots/` に保存し、README に貼る。

- [ ] **Step 4: 家族用が変わっていないことを確かめる**

  フラグなしで `npx next build`。3000番の家族用を再起動し、ログイン画面に飛ぶこと、ログイン後に地図が出ることを確かめる。

- [ ] **Step 5: コミットする**

  `git add docs/screenshots README.md && git commit -m "docs: demo screenshots"`
