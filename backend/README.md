# CARE NOTE 後端串接規格

W13 使用瀏覽器內的模擬服務。登入、紀錄及衛教介面實作位於 docs/services.js。W14 以 Firebase Authentication、Cloud Firestore、Cloud Functions 與 Gemini 替換服務實作，保留畫面與本機追問規則。

| 介面 | W13 | W14 |
|---|---|---|
| currentAccount、signIn、signOut | 選擇兩組示範身分 | Firebase Authentication Google 登入與狀態監聽 |
| listRecords、saveRecord、deleteRecord | 依示範身分分開的瀏覽器儲存 | Cloud Firestore；登入 UID 與路徑 UID 必須相同 |
| getEducation | 延時回傳附來源 ID 的既定衛教摘要 | 由 Cloud Functions 驗證身分、欄位與警訊，檢索來源後呼叫 Gemini |

Firestore 路徑 users/{uid}/summaries/{id}。欄位為 schemaVersion、fields、notes、sourceIds、createdAt。fields 包含 symptom、site、duration、associated。每個伴隨項目的 status 為 present、absent 或 uncertain。相同摘要 ID 的重試保留原建立時間。Firebase 版採伺服器時間與欄位型別、大小驗證。

Callable getEducation 接收 schemaVersion 與列舉化欄位 fields。後端回傳 status、points 與 sourceIds；狀態包含 ok、no-sources、urgent、unavailable。使用帶來源 ID 的結果比對已審閱資料，沒有相符來源時提供既定來源入口。原始輸入和自由文字備註不送入這支 API。Gemini 金鑰存於 Secret Manager。

以兩個測試帳號及匿名狀態檢查存取規則，使用 Emulator Suite 驗證後再串接公開站。衛教入庫與規則開放使用須完成授權確認與專業內容審閱。
