# CARE NOTE

成人看診資訊整理 Web App。以規則辨識頭痛、咳嗽和喉嚨痛，依缺少的欄位追問。其他症狀可整理成可編輯摘要。專案擁有者可用 Google 登入，將頭痛摘要儲存至 Firestore。

- docs 目錄是可直接部署至 GitHub Pages 的前端。
- backend 目錄包含 Firestore 權限規則、測試工具及後端規格。
- submission 目錄存放本機繳交文件，排除於公開版本庫。

本機預覽可執行 `python -m http.server 8000 --directory docs`，再開啟 `http://localhost:8000`。靜態檔以 HTTP 載入模組，不需要建置流程。GitHub Pages 使用 main 分支的 /docs 目錄。

驗收請使用虛構案例。衛教區可依主題查閱公開片段和原始來源。專案擁有者登入後，可請 Gemini 依「衛教重點」或「看診準備」挑選片段。課堂原型提供資訊整理，醫療判斷應由醫療專業人員評估。
