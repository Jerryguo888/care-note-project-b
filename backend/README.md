# CARE NOTE 後端串接規格

W14 公開站使用 Firebase Authentication 的 Google 提供者及 Cloud Firestore Standard。CARE NOTE 專案採 Spark 方案，資料庫在 `asia-east1`，GitHub Pages 網域已加入 Authentication 的授權網域。

| 功能 | 實作 |
| --- | --- |
| Google 登入 | `docs/cloud.js` 以 Firebase Web SDK 開啟登入視窗，使用瀏覽器工作階段保存登入狀態。正式專案只開啟 Google 提供者，保留擁有者帳號並停用自行註冊。 |
| 查閱、寫入、刪除紀錄 | `users/{uid}/summaries/{id}`，權限規則對照登入 UID。交易重試或覆寫同一筆摘要時保留原建立時間。 |
| 欄位 | `schemaVersion`、`fields`、`sourceIds`、`createdAt`。摘要原始描述及自由文字備註保留在目前瀏覽器。 |
| 衛教檢索 | `docs/education.js` 依辨識到的症狀或手動選取的主題，檢索頭痛、咳嗽和喉嚨痛的公開衛教片段。其他描述仍可在瀏覽器編輯與複製摘要。 |
| Gemini 整理 | Firebase AI Logic 強制使用 App Check 和已驗證的 Firebase 帳號，模型為 `gemini-3.5-flash-lite`。Gemini 依「衛教重點」或「看診準備」挑選兩個公開片段，網頁驗證回傳的片段 ID 後顯示文字和來源。 |

症狀輸入、備註和帳號資料不送入 Gemini。緊急警訊由本機規則先處理。Gemini 失敗時，衛教檢索、就醫摘要與院所入口仍可使用。

正式專案的 Gemini 存取由 Firebase AI Logic 的登入限制及 Firebase Authentication 的註冊設定共同控制。維護時需保留唯一的擁有者帳號。`docs/firebase-settings.js` 的擁有者 UID 用於顯示介面選項，網站金鑰供 App Check 驗證。

## 本機測試

以專案根目錄執行 `firebase emulators:start --project demo-care-note --config backend/firebase.json --only auth,firestore`。另啟動前端靜態伺服器，在本機網址後加上 `?emulator`，即可操作 Firebase 的測試登入介面。

執行 `node backend/verify-rules.mjs` 可核對兩個虛構帳號、匿名存取、欄位限制、建立時間及測試資料清理。正式規則與專案檔 `backend/firestore.rules` 一致。
