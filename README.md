# WordDrill 背單字

自己架在電腦上的背單字網站。匯入自己的單字表，用五種小遊戲練習；系統會記住每個字答對、答錯幾次，**越不熟的字出現得越頻繁**。

適合任何「單字 ↔ 中文意思」的學習，例如日文、英文、韓文。

## 功能一覽

| 練習模式 | 玩法 | 練的是 |
|---|---|---|
| 🧩 **配對** | 自訂格數（預設 4×4），把單字卡和中文卡配成一對 | 認得 |
| 🚀 **戰鬥機** | 下方顯示中文，← → 移動、空白鍵發射，擊落寫著對應單字的隕石 | 認得 |
| 🃏 **閃卡** | 看中文和圖片先在心裡想出單字，空白鍵翻牌，→ 記得 / ← 忘了 | 回想 |
| ⌨️ **打字防衛** | 隕石寫著單字，輸入它的中文意思把它擊落 | 回想 |
| 🍉 **水果店** | 看中文，游標變成刀子，從桌上兩顆水果裡切開寫著正確日文的那顆；兩個選項長得很像 | 分辨 |

其他：

- **單字庫**：匯入 / 匯出 CSV，可排序、搜尋、選取複製文字，有單字、發音、意思三欄，每個字可以附一張圖片；上方「開始練習」區塊可收折（會記住）。
- **學習統計**：每個字的答對、答錯次數、正確率與出題權重，可排序、搜尋、歸零。
- **背景主題**：森林、沙漠、宇宙、海洋、櫻花、雪地，全站共用並會記住選擇。
- **音效**：擊落隕石、切水果、答對、答錯都有音效。切水果用錄音檔（`web/public/sounds/slice.mp3`，來源：freesound_community「slashkut」），其他由瀏覽器即時合成。

## 畫面

| 單字庫（森林） | 配對（櫻花） |
|---|---|
| ![單字庫](docs/screenshots/library.jpg) | ![配對模式](docs/screenshots/match.jpg) |
| **戰鬥機（宇宙）** | **打字防衛（沙漠）** |
| ![戰鬥機模式](docs/screenshots/shooter.jpg) | ![打字防衛](docs/screenshots/typing.jpg) |
| **閃卡（海洋）** | **水果店** |
| ![閃卡](docs/screenshots/flash.jpg) | ![水果店](docs/screenshots/fruit.jpg) |
| **學習統計（雪地）** | |
| ![學習統計](docs/screenshots/stats.jpg) | |

## 快速開始

只需要安裝 [Docker Desktop](https://www.docker.com/products/docker-desktop/)，不用另外裝 Python 或 Node.js。

```powershell
docker compose up --build -d
```

開啟 http://localhost:8080 ，在單字庫按「匯入 CSV」，可以先用 `sample/words.csv`（30 個日文單字）試玩。

停止：

```powershell
docker compose down
```

> Windows 常把 8000 等 port 保留給系統，所以預設用 8080。要換 port，把 `.env.example` 複製成 `.env`，修改 `APP_PORT`。

## 準備單字（CSV）

| 第 1 欄 | 第 2 欄 | 第 3 欄（可不填） | 第 4 欄（可不填） |
|---|---|---|---|
| 單字 | 中文意思 | 發音 | 圖片網址 |

```csv
term,meaning,reading,image
猫,貓,neko,https://example.com/cat.jpg
食べる,吃,taberu
高い,高的；貴的
```

- **發音**：有填的話，遊戲裡會顯示成「猫 (neko)」；沒填就只顯示「猫」。沒有發音欄時，舊格式「こえ (koe),聲音」會自動拆成單字「こえ」和發音「koe」。
- **舊檔案照樣能匯入**：第 3、4 欄是看內容判斷的，以 `http://` 或 `https://` 開頭的就是圖片網址，另一欄是發音。所以舊順序（圖片在第 3 欄）的檔案也不用改。
- 用 Excel 編輯後，請「另存新檔 → **CSV UTF-8（逗號分隔）**」，否則中文會變亂碼。
- 第一列放標題或直接放單字都可以。
- **中文意思重複的會略過**：和資料庫已有的單字相同，或同一個檔案裡出現第二次，都不會再匯入。
- 「匯出 CSV」會用同樣的格式匯出目前列表（套用搜尋和排序），Excel 可直接開啟，也能再匯入。

### 圖片

圖片只出現在中文那一側：配對的中文卡、戰鬥機的題目列、閃卡正面。日文那側不放圖，免得看圖就能找到答案。

- CSV 第 4 欄的網址會在匯入時下載存到本機；單字已經有圖片時不會被覆蓋。
- 也可以在單字庫的「圖片」欄點選或拖曳上傳、替換、移除。支援 PNG / JPG / GIF / WebP，上限 5 MB。

## 遊戲細節

- **速度**：戰鬥機和打字防衛開始前可選 1～5 星（1 星最快、5 星最慢）；每答對 5 題還會再加速一級。打字防衛的隕石本來就比較慢，留時間打字。
- **生命**：3 條命。打錯隕石、或該打的隕石落地，都會少一條命，並把那個字記為答錯。結束時會列出需要複習的字。
- **打字防衛的答案**：中文意思有好幾個時（像「高的；貴的」、「切、剪」），打其中一個就算對。用輸入法打中文時，會等選字確認後才比對。
- **配對**：選的第一張卡配錯，那個字記為答錯。
- **水果店**：干擾選項是從單字庫裡挑「長得最像」的字（逐字比對的編輯距離最小，例如 ここ / そこ），從最像的前 3 個隨機選一個，水果每題隨機。切錯時正確答案會亮起；← → 鍵也能作答。20 題一輪。

## 越不熟的字越常出現

每次作答都會記錄，出題時依權重抽籤：

```
權重 = (1 + 2 × 答錯次數) / (1 + 答對次數)，限制在 0.1 ~ 10
```

| 狀況 | 權重 | 出現機會 |
|---|---|---|
| 新單字 | 1 | 一般 |
| 錯 3 次、對 0 次 | 7 | 約新單字的 4 倍 |
| 錯 0 次、對 10 次 | 約 0.1 | 很少，但不會完全消失 |

統計頁可以看到每個字目前的權重，也可以一鍵歸零重來。

## 資料保存

| 資料 | 存放位置（Docker volume） |
|---|---|
| 單字、發音與答題統計 | `db_data`（MariaDB） |
| 上傳的圖片 | `images` |

`docker compose down` 不會刪除資料；要整個清空用 `docker compose down -v`。資料庫密碼等設定見 `.env.example`。

**從舊版升級**：直接 `docker compose up --build -d` 即可。啟動時會自動補上新欄位（圖片、發音），並把舊資料裡「こえ (koe)」這種單字拆成單字「こえ」和發音「koe」；統計次數和圖片不受影響。建議升級前先備份：

```powershell
docker compose exec db sh -c 'mariadb-dump -u"$MARIADB_USER" -p"$MARIADB_PASSWORD" "$MARIADB_DATABASE" > /tmp/backup.sql'
```

```powershell
docker compose cp db:/tmp/backup.sql backup.sql
```

## 技術架構

| 部分 | 使用 |
|---|---|
| 前端 | React 19、TypeScript、Vite、Tailwind CSS 4、shadcn/ui（Base UI）、AG Grid（單字表格） |
| 後端 | Python 3.13、FastAPI |
| 資料庫 | MariaDB 11 |
| 部署 | Docker Compose；前端在 Docker 的 Node 階段建置，再由 FastAPI 提供 |

```
docker-compose.yml       MariaDB + app 兩個容器
app/
  Dockerfile             兩階段建置：Node 建置前端 → Python 映像提供 API 與網頁
  main.py                FastAPI：匯入 CSV、單字 / 圖片 / 統計 API、加權抽題、發音拆分
  db.py                  MariaDB 連線、建表與欄位升級
web/
  src/App.tsx            版面、主題、路由
  src/pages/             Library、Match、Shooter（含打字防衛）、Flash、Fruit、Stats
  src/game/shooter.ts    戰鬥機 / 打字防衛的遊戲迴圈（canvas）
  src/lib/               API 呼叫、音效、相似字比對
  src/components/ui/     shadcn 元件
  public/sounds/         音效檔（切水果）
sample/words.csv         範例單字
docs/screenshots/        README 用的畫面截圖
```

各頁網址：`#/`（單字庫）、`#/match`、`#/shooter`、`#/type`、`#/flash`、`#/fruit`、`#/stats`。

### API

| 方法 | 路徑 | 用途 |
|---|---|---|
| `GET` | `/api/words` | 全部單字（含發音、統計、權重、圖片網址） |
| `GET` | `/api/words/pick?n=8` | 依權重抽 n 個不重複的字 |
| `POST` | `/api/import` | 上傳 CSV（multipart `file`，欄位：單字, 意思, 發音, 圖片網址） |
| `POST` | `/api/words/{id}/result` | 記錄作答 `{"correct": true}` |
| `POST` / `DELETE` | `/api/words/{id}/image` | 上傳 / 移除圖片 |
| `DELETE` | `/api/words/{id}`、`/api/words` | 刪除一個 / 全部單字 |
| `POST` | `/api/stats/reset` | 統計歸零 |

### 修改程式

改了 `app/` 或 `web/` 底下的檔案後，重新建置 app 容器才會生效（資料不受影響）：

```powershell
docker compose up --build -d app
```
