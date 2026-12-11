# CARE NOTE

成人頭痛的看診資訊整理 Web App。支援症狀擷取、動態追問、就醫摘要、警訊畫面，以及 Google 登入後的 Firestore 雲端紀錄。示範帳號可練習同一瀏覽器內的紀錄流程。

- docs 目錄是可直接部署至 GitHub Pages 的前端。
- backend 目錄包含 Firestore 權限規則、測試工具及後端規格。
- submission 目錄存放本機繳交文件，排除於公開版本庫。

本機預覽可執行 `python -m http.server 8000 --directory docs`，再開啟 `http://localhost:8000`。靜態檔以 HTTP 載入模組，不需要建置流程。GitHub Pages 使用 main 分支的 /docs 目錄。

驗收請使用頁面內的虛構案例。摘要頁可選「存到雲端」，也可從「我的紀錄」進入「Google 雲端紀錄」。雲端資料只保留結構化欄位與來源識別碼，可由登入者查閱及刪除。衛教畫面提供院方原始連結及固定示範摘要。課堂原型提供資訊整理，醫療判斷應由醫療專業人員評估。
