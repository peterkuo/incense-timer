# incense-timer 接手紀錄

## 目標與使用情境
- 極簡暗色東方留白「電子燒香／一炷香」靜心計時（`Incense Timer`，`v001 · Beta`）。
- 支援全裝置（手機直握單手操作優先，電腦滑鼠與鍵盤皆可完整操作）。
- 滑動點火（或滑過香頭）後香頭微紅呼吸明滅，輕量 Canvas 粒子＋層流貝茲細絲渲染嬝嬝細煙，支援手機微傾改變飄煙方向（含觸控／滑鼠撥煙保底），香灰隨時間變長緩落；自訂 5 / 15 / 30 / 45 分鐘並附純 Web Audio 合成頌缽收尾音，預設隱藏倒數數字以消除焦慮。

## 使用者已確認的偏好、專案例外及原因
- 使用者已於 2026-12-25 一次性完整授權實作、`v001 · Beta`、`git & gh` 建立公開儲存庫（`peterkuo/incense-timer`）與啟用 GitHub Pages、公開目錄走投遞箱（`--queue`）與標準收尾。
- 分享按鈕歸類（R053）：純個人即時靜心工具，收進「？」說明頁頂端顯眼處。
- 版號與署名（R042）：`version.js` 嚴格保持 `const RELEASE = 'v001';`，頂列顯示純文字不可點擊的 `v001 · Beta by TaiOne`；說明底部及離線單檔保留指向 `https://peterkuo.github.io/webApps/` 的另開分頁連結（`offline.html` 不預載）。
- 無聲音訊防休眠：嚴格禁止，改以選用 Screen Wake Lock 搭配「？」內「試聽頌缽」提醒靜音鍵／鎖屏限制。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主介面、暗色東方留白 Design Tokens、輕量 Canvas 粒子渲染引擎、純 Web Audio 頌缽合成與狀態機。
- `locales.js` / `tools/directory-names.json`：完整 18 語系（含 `zh-TW`、`zh-CN`、`de`、`ar` RTL 等）與公開清單在地短名。
- `version.js`：`const RELEASE = 'v001';`（`· Beta` 僅於 UI 顯示層呈現）。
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
- 自動化單元與規範測試 `node --test tools/verify.mjs`：20 / 20 PASS（含模擬不變量、18 語系、離線單檔、SW 快取隔離、GoatCounter 隱私隔離、歷史封存、零死控件）。
- 靜態檢查 `node ../webapp-kit/tools/stability-lint.mjs incense-timer --strict`：PASS（0 error, 0 warn）。
- 混沌煙霧測試 `node ../webapp-kit/tools/stability-smoke.mjs incense-timer`：PASS（5 / 5 gates）。
- 無頭瀏覽器深度互動驗證（Edge Headless CDP）：PASS（0 `console.error`、0 `pageerror`、0 404；桌面 `1280×800`、手機直 `390×844`、`de` 長字、`ar` RTL、`file://` 實開 `offline.html` 皆無水平溢位；`#language` 寬 161px 不截字；滑動點火、時長持久化、輕觸窺看時間、兩段防誤觸熄香、幫助視窗分享／試聽頌缽皆正常）。
- 截圖複驗：修正初期 `.stage` Grid 列錯位、頌缽靜音 SVG `[hidden]` 與圖示輪廓，複驗桌面與手機排版均達東方極簡美學。
- 待實機驗收：iPhone / Android 實機 Safari / Chrome 之 `DeviceOrientationEvent` 微傾手感、iOS 靜音鍵與鎖屏頌缽行為、主畫面安裝後頂端安全區清晰度與多份安裝。

## 公開目錄與 Local 清單狀態
- Local 清單與 GitHub 公開目錄：依授權走投遞箱 `directory-queue.mjs` 排隊同步（由 `webApps` 專屬窗口統一批次合併）。

## 已知限制與下一步
- iOS 靜音開關、背景分頁與鎖屏可能阻擋瀏覽器頌缽音；已於「？」明確說明並提供「試聽頌缽」。
- 下一步：依使用者實機體驗回饋微調煙霧流速、灰長比例與頌缽音色，成熟後移除 `Beta` 標記升版 `v002`。
