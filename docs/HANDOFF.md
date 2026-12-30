# incense-timer 接手紀錄

## 目標與使用情境
- 極簡暗色東方留白「電子燒香／一炷香」靜心計時（`Incense Timer`，`v002 · Beta`）。
- 支援全裝置（手機直握單手操作優先，電腦滑鼠與鍵盤皆可完整操作）。
- 滑動點火（或滑過香頭）後香頭微紅呼吸明滅，輕量 Canvas 粒子＋層流貝茲細絲渲染嬝嬝細煙，支援手機微傾改變飄煙方向（含觸控／滑鼠撥煙保底），香灰隨時間變長緩落；自訂 5 / 15 / 25 / 30 / 45 分鐘並附純 Web Audio 合成頌缽收尾音，預設隱藏倒數數字以消除焦慮。

## 使用者已確認的偏好、專案例外及原因
- 使用者已於 2026-12-25 一次性完整授權實作、`v001 · Beta`、`git & gh` 建立公開儲存庫（`peterkuo/incense-timer`）與啟用 GitHub Pages、公開目錄走投遞箱（`--queue`）與標準收尾。
- 分享按鈕歸類（R053）：純個人即時靜心工具，收進「？」說明頁頂端顯眼處。
- 版號與署名（R042）：`version.js` 嚴格保持 `const RELEASE = 'v001';`，頂列顯示純文字不可點擊的 `v001 · Beta by TaiOne`；說明底部及離線單檔保留指向 `https://peterkuo.github.io/webApps/` 的另開分頁連結（`offline.html` 不預載）。
- 無聲音訊防休眠：嚴格禁止，改以選用 Screen Wake Lock 搭配「？」內「試聽頌缽」提醒靜音鍵／鎖屏限制。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、暗色東方留白 Design Tokens、輕量 Canvas 粒子渲染引擎、純 Web Audio 頌缽合成與狀態機。
- `locales.js` / `tools/directory-names.json`：完整 18 語系（含 `zh-TW`、`zh-CN`、`de`、`ar` RTL 等）與公開清單在地短名。
- `version.js`：`const RELEASE = 'v002';`（`· Beta` 僅於 UI 顯示層呈現）。
- `site.js` / `sw.js` / `download.js` / `versions.js`：自動／手動更新快取隔離（`webapp:<scope>:manual` / `:browser`）、GoatCounter（僅正式站 `/incense-timer/`）、離線下載與歷史版本。
- `localStorage` 鍵：`incense-timer.state.v1`（`schemaVersion: 1`，`try/catch` 安全包裝）、`incense-timer.language`。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs`（或 `node tools/prepare-preview.mjs`）產生自給自足 `offline.html`，內含完整 CSS/JS/MIT LICENSE，零外部資源載入，僅保留 R042 使用者主動點擊之公開目錄參考連結。
- 全部程式、SVG 圖示、程序化 PNG 主畫面圖示（`tools/icons.mjs`）與 Web Audio 合成音皆為 TaiOne 原創自製（MIT License），詳見 `docs/RIGHTS.md`。

## 本機預覽、測試、建置及發布指令
```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/incense-timer`（公開，預設分支 `main`）
- Pages 來源：`main` 分支根目錄 `/`
- 正式網址：`https://peterkuo.github.io/incense-timer/`

## 已測項目與結果、實機待測項目
- **v002（2026-12-26）依 `docs/REVIEW.md` 完成 Top 3 與關鍵 Bug 修繕**：
  - 核心狀態與音訊修補：移除 `#igniteTrack` 輕點誤觸自動點火捷徑（未拖過 65% 一律回彈並溫和提示，保留鍵盤即時點燃）；限制畫布橫滑點火起點於香頭周邊防誤觸；`#soundToggle` 與 `#prefSound` 開聲時立刻於使用者手勢內解鎖 `AudioContext` 並排程休眠，修正靜音點火中途開聲無銅缽漏洞；新增 `computeAshBaseProgress()` 校正重整／回前景之 `ashBaseProgress`，修正開頁瞬間突兀掉長灰；iOS 重開若需重新授權動作感應則誠實同步 `prefTilt` 為未勾選。
  - 首屏美學淨化與 R098 Top Layer Toast：將 `#language` 收進 `#helpDialog` 偏好列、移除 `ready` 香頭虛線弧與重複提示文字、`.ignite-thumb` 改為純霧面素燒質感、橫屏 `geometry()` 釋放垂直留白；`#statusToast` 升級為 `popover="manual"` Top Layer 確保開啟彈窗時不遭遮蔽。
  - 微引導與完結閉環：點火後前兩次延遲淡入 3 秒一次性微提示（`hintBurningOnce`）；時長列納入 `25` 分鐘（`5 / 15 / 25 / 30 / 45`）並同步更新 18 語系；`#donePanel` 活化 `totalCount` 呈現今日／累計炷數（`doneCountSummary`）並加入低調次要分享鍵 `#doneShareBtn`（`shareMoment`，44px 熱區）。
  - 驗證結果：`node tools/prepare-preview.mjs`（重建 `offline.html`、`v002`）PASS；`node --test tools/verify.mjs` 20 / 20 PASS；`stability-lint.mjs incense-timer --strict` PASS（0 error, 0 warn）；`stability-smoke.mjs incense-timer` PASS（5 / 5 gates）。
- 待實機驗收：iPhone / Android 實機 Safari / Chrome 之 `DeviceOrientationEvent` 微傾手感、iOS 靜音鍵與鎖屏頌缽行為、主畫面安裝後頂端安全區清晰度與多份安裝。

## 公開目錄與 Local 清單狀態
- Local 清單與 GitHub 公開目錄：依授權走投遞箱 `directory-queue.mjs` 排隊同步（由 `webApps` 專屬窗口統一批次合併）。

## 已知限制與下一步
- iOS 靜音開關、背景分頁與鎖屏可能阻擋瀏覽器頌缽音；已於「？」明確說明並提供「試聽頌缽」。
- 下一步：依使用者實機體驗回饋微調煙霧流速、灰長比例與頌缽音色，成熟後移除 `Beta` 標記升版 `v002`。

## v003 wave4 INCENSE-TIMER-P3-001

橫向縮短爐底和控制列的重疊區，增加間隔。 Chrome 本機模擬，未驗實機或獨立複驗。 證據見 _codex-review/lifecycle-20261229/phase6/wave4/T2/incense-timer.json。未提交或發布。

## v003 靜態覆核

縮減手機安全區外留白、缺字時不顯示內部鍵名、安全來源檢查與裝置降級說明。Chrome 桌機與手機模擬、網頁與離線回測，未用真實硬體。見 _codex-review/lifecycle-20261229/phase9/T2/incense-timer.json，待獨立複驗，未提交或發布。

## v003 實景書桌背景與構圖鎖定升級（已通過評審團 2.1 `94 / 100`）
- 原封接入 `R230` 核准母版 `./real-backdrop.js`（`mode: 'dom', anchor: 'desk', domContactShadow: false`，背景設定面板錨定於 `#helpDialog` 首屏頂端），以緊貼香爐底座與香枝的 `#censerStage` 為 `stageEl` 並統一 `ready`/`burning` 底部保留高度，確保單一爐足柔和承影精準接地、點火前後零跳位，移動與縮放香爐時青煙不裁切且不牽動頂列、底部控制面板、`#statusToast` 與 `#helpDialog`。
- `html.rb-dom-active` 啟用時，`drawScene()` 自動改為透明清屏（`clearRect`）讓實景書桌照片完整透出，細煙與火星微光直接飄浮於真書桌景深上，並為頂列與控制列補上炭墨毛玻璃襯底確保高對比易讀。
- `tools/history.mjs` 與 `tools/verify.mjs` 補齊 `indexedDB.open(` 封存前綴隔離驗證；`locales.js` 全 18 語系（對齊 `real-backdrop.js` 實際按鈕名稱）、`index.html` 預設英文與 `sw.js` 離線快取清單同步更新。
- 驗證與評審紀錄：`node --test tools/verify.mjs` **20/20 PASS**、`stability-lint --strict` **0 error / 0 warn**、`stability-smoke` **8/8 PASS**、獨立唯讀評審團 2.1（`R227 r2`）總體質 **`94 / 100`**、實景環境融合 **`94 / 100`**（**0 P0 / 0 P1**）。
