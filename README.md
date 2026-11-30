# 背單字

用來背單字的網頁，有兩種練習模式，並會記錄每個單字答對 / 答錯的次數：

- **配對模式**：自訂多宮格（預設 4×4），把單字和意思配成一對。可切換森林、沙漠、宇宙、海洋、櫻花、雪地等背景。
- **戰鬥機模式**：← → 移動，空白鍵發射飛彈，擊落與下方意思對應的單字隕石。P 暫停。
- **學習統計**：每個單字的答對、答錯次數、正確率與出題權重。

答錯的單字權重會提高、常答對的會降低，所以越不熟的字越常出現。
權重 = `(1 + 2 × 答錯) / (1 + 答對)`，限制在 0.1 ~ 10 之間。

## 啟動

需要 [Docker Desktop](https://www.docker.com/products/docker-desktop/)。

```powershell
docker compose up --build -d
```

打開 http://localhost:8080 ，在首頁匯入 CSV（可先試 `sample/words.csv`）。
要換 port，在 `.env` 設定 `APP_PORT`。

資料存在 MariaDB 的 docker volume `db_data`，`docker compose down` 不會刪掉；要整個清空用 `docker compose down -v`。
要改資料庫密碼，把 `.env.example` 複製成 `.env` 再修改。

## CSV 格式

| 第 1 欄 | 第 2 欄 | 第 3 欄（可不填） |
|---|---|---|
| 單字 | 中文意思 | 圖片網址 |

- 用 Excel 編輯後，「另存新檔 → **CSV UTF-8（逗號分隔）**」，否則中文會變亂碼。
- 第一列放標題或直接放單字都可以。
- 中文意思和已有單字重複的會略過，同一個檔案裡重複的只取第一個。

```csv
term,meaning,image
猫,貓,https://example.com/cat.jpg
食べる,吃
```

## 圖片

圖片會顯示在配對模式的中文卡，以及戰鬥機模式的題目列（日文那一側不放圖，免得看圖就能配對）。
- CSV 第三欄的網址會在匯入時下載到本機；單字已經有圖片時不會被覆蓋。
- 在單字庫的「圖片」欄可以點選或拖曳上傳、替換、移除。支援 PNG / JPG / GIF / WebP，上限 5 MB。
- 圖片存在 docker volume `images`。
