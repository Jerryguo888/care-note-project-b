# CARE NOTE

成人頭痛的看診資訊整理 Web App。W13 以 HTML、CSS、JavaScript 實作症狀擷取、動態追問、就醫摘要、警訊畫面及模擬登入與紀錄。

- docs 目錄是可直接部署至 GitHub Pages 的前端。
- backend 目錄記錄 Firebase 與 Gemini 的服務介面。
- submission 目錄存放本機繳交文件，排除於公開版本庫。

本機預覽可執行 `python -m http.server 8000 --directory docs`，再開啟 `http://localhost:8000`。靜態檔以 HTTP 載入模組，不需要建置流程。GitHub Pages 使用 main 分支的 /docs 目錄。

本週驗收請使用頁面內的虛構案例。可用兩個示範帳號測試帳號分隔。紀錄存於目前瀏覽器，透過我的紀錄確認及刪除。課堂原型提供資訊整理，醫療判斷應由醫療專業人員評估。
