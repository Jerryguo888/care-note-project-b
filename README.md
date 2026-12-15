# CARE NOTE

成人看診資訊整理 Web App。以規則辨識頭痛、咳嗽和喉嚨痛，依缺少的欄位追問。其他症狀可整理成可編輯摘要。頭痛摘要支援 Google 登入後的 Firestore 雲端紀錄。

- docs 目錄是可直接部署至 GitHub Pages 的前端。
- backend 目錄包含 Firestore 權限規則、測試工具及後端規格。
- submission 目錄存放本機繳交文件，排除於公開版本庫。

本機預覽可執行 `python -m http.server 8000 --directory docs`，再開啟 `http://localhost:8000`。靜態檔以 HTTP 載入模組，不需要建置流程。GitHub Pages 使用 main 分支的 /docs 目錄。

驗收請使用虛構案例。衛教區顯示本機檢索到的公開來源。啟用網站驗證後，可用 Gemini 協助整理這些公開片段。課堂原型提供資訊整理，醫療判斷應由醫療專業人員評估。
