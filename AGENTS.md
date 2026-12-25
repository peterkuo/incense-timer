# incense-timer 專案規則

此為獨立的 GitHub Pages 靜態 Web App「一炷香靜心計時」（`Incense Timer`）。先讀 `../webapp-kit/AGENTS.md`、`../webapp-kit/docs/TASTE.md`、`README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`、`docs/RIGHTS.md`。無法存取共用庫時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。用繁體中文（台灣）溝通。

## 本專案特有需求與例外

- **發表標記**：首版為 `v001 · Beta`（`version.js` 維持嚴格 `const RELEASE = 'v001';`，`· Beta` 僅於 UI 顯示層與公開目錄呈現）。
- **視覺美學**：極簡暗色東方留白（炭墨底 `#13110f`、朱紅火星 `#d8643a`、無 emoji 圖示、統一細線 SVG）。
- **效能與省電底線**：嚴禁重度流體模擬（Navier-Stokes 等），採預烘焙 offscreen radial puff + 上限 128 粒子＋層流貝茲細絲；切背景立即 `cancelAnimationFrame` 停繪並釋放 Wake Lock；回前景依真實時間戳補齊燃燒進度。
- **無聲音訊禁令**：嚴禁任何無聲循環音訊防休眠；收尾音採純 Web Audio 合成銅缽泛音，播畢自動 `suspend()`。
- **分享按鈕歸類（R053）**：純個人靜心即時工具，分享按鈕收進「？」說明頁頂端顯眼處。
- **離線單檔 R042**：`offline.html` 僅保留使用者主動點擊才會另開分頁的公開目錄參考連結 `https://peterkuo.github.io/webApps/`，其餘外部資源／CDN／統計皆嚴格排除。
- **預設隱私**：無帳號、無上傳、無外部執行期依賴；所有偏好與當日炷數只存 `localStorage`（含 `schemaVersion: 1` 與 `try/catch` 安全防護）。

## 指令速查

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
node tools/publish.mjs
```
