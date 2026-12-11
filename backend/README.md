# CARE NOTE 後端串接規格

W14 公開站使用 Firebase Authentication 的 Google 提供者及 Cloud Firestore Standard。CARE NOTE 專案採 Spark 方案，資料庫在 `asia-east1`，GitHub Pages 網域已加入 Authentication 的授權網域。

| 功能 | 實作 |
| --- | --- |
| Google 登入 | `docs/cloud.js` 以 Firebase Web SDK 開啟登入視窗，使用瀏覽器工作階段保存登入狀態。 |
| 查閱、寫入、刪除紀錄 | `users/{uid}/summaries/{id}`，權限規則對照登入 UID。交易重試或覆寫同一筆摘要時保留原建立時間。 |
| 欄位 | `schemaVersion`、`fields`、`sourceIds`、`createdAt`。摘要原始描述及自由文字備註保留在目前瀏覽器。 |
| 衛教 | 目前提供固定衛教摘要及官方來源入口。Cloud Functions、Gemini 與動態檢索留在後續規格。 |

## 本機測試

以專案根目錄執行 `firebase emulators:start --project demo-care-note --config backend/firebase.json --only auth,firestore`。另啟動前端靜態伺服器，在本機網址後加上 `?emulator`，即可操作 Firebase 的測試登入介面。

執行 `node backend/verify-rules.mjs` 可核對兩個虛構帳號、匿名存取、欄位限制、建立時間及測試資料清理。正式規則與專案檔 `backend/firestore.rules` 一致。
