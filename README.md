# WordDrill 背單字

用來背單字的網頁，有四種練習模式，並會記錄每個單字答對 / 答錯的次數。

| 模式 | 玩法 | 練的是 |
|---|---|---|
| **配對** | 自訂多宮格（預設 4×4），把單字和中文意思配成一對 | 認得 |
| **戰鬥機** | ← → 移動，空白鍵發射，擊落與下方意思對應的單字隕石。P 暫停 | 認得 |
| **閃卡** | 看中文和圖片先想出單字，空白鍵翻牌，→ 記得 / ← 忘了 | 回想 |
| **打字防衛** | 隕石寫著中文意思，打出單字把它擊落 | 回想 |

- **學習統計**頁：每個單字的答對、答錯次數、正確率與出題權重，可排序、搜尋、重設。
- **背景主題**：森林、沙漠、宇宙、海洋、櫻花、雪地，所有頁面共用。
- **速度**：戰鬥機和打字防衛開始前可選 1～5 星，1 星最快、5 星最慢；每答對 5 題還會再加速一級。
- **打字防衛的答案**：單字是「あお (ao)」這種格式時，打 `あお (ao)`、`あお` 或 `ao` 都算對，英文大小寫不拘。

### 越不熟的字越常出現

每個模式都會記錄答對 / 答錯，出題時依權重抽：
權重 = `(1 + 2 × 答錯) / (1 + 答對)`，限制在 0.1 ~ 10 之間。
新單字權重是 1；錯 3 次對 0 次是 7；對 10 次錯 0 次只剩約 0.1。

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

圖片會顯示在配對模式的中文卡、戰鬥機模式的題目列，以及閃卡的正面（都放在中文那一側，免得看圖就能找到單字）。
- CSV 第三欄的網址會在匯入時下載到本機；單字已經有圖片時不會被覆蓋。
- 在單字庫的「圖片」欄可以點選或拖曳上傳、替換、移除。支援 PNG / JPG / GIF / WebP，上限 5 MB。
- 圖片存在 docker volume `images`。

## 專案結構

```
docker-compose.yml     MariaDB + app 兩個容器
app/main.py            FastAPI：匯入 CSV、單字 / 圖片 / 統計 API、加權抽題
app/db.py              MariaDB 連線與建表
app/static/            前端（純 HTML / CSS / JS，不需建置）
  index.html           單字庫（匯入、列表、圖片）
  match.html           配對模式
  shooter.html         戰鬥機模式；?mode=type 為打字防衛
  flash.html           閃卡
  stats.html           學習統計
sample/words.csv       範例單字
```

修改 `app/` 底下的檔案後，要重新建置才會生效：

```powershell
docker compose up --build -d app
```
