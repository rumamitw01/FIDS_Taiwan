# 這是什麼專案
這是一個關於作者[琉見 Rumami](https://github.com/rumamitw01)以純 HTML / CSS / JavaScript 撰寫的台灣各機場航班資訊顯示系統（FIDS）看板專案，涵蓋全台 17 座民航機場（包含國際、本島國內與離島各航空站）。<br>
無須建置步驟，直接以瀏覽器開啟 `index.html` 即可透過台灣實景地圖互動入口或卡片列表選擇機場，或開啟 `board.html` 檢視依各機場實景照片還原的專屬 FIDS 看板；支援內建模擬航班，亦可搭配選配的 PHP 後端快取或 Cloudflare Worker 串接 TDX 即時航班資料。

## 專案結構

| 路徑 | 用途 |
| --- | --- |
| `index.html` | 台灣實景地圖互動入口（依真實經緯度拉出選擇全台 17 座機場，並可切換卡片列表模式） |
| `js/taiwan-map.js` | 台灣本島與金門、馬祖、澎湖、綠島、蘭嶼高精度向量底圖與 17 條無交叉導引線座標 |
| `js/hub.js` | 首頁地圖繪製、機場分類篩選、卡片列表與看板快速啟動面板 |
| `board.html` | 看板頁（依實景照片還原全台 17 座機場專屬 FIDS 看板樣式） |
| `js/engine.js` | 核心引擎：桃機雙螢幕渲染、16 座機場專屬實景看板渲染、世界時鐘、跑馬燈、尾翼 SVG、狀態計算與換頁 |
| `js/airport-themes.js` | 全台 17 座機場實景 FIDS 樣式定義表（配色、欄位、班號／時間格式、標頭與特色元件） |
| `css/airport-themes.css` | 各機場專屬 FIDS 視覺樣式表 |
| `js/data-common.js` | 共用的航空公司（含尾翼配色與 ICAO 代碼）／城市／狀態文字／機場清單 |
| `js/tdx-provider.js` | TDX 基礎會員（免費 $0）極限省點即時串接引擎（含 304 快取、尖離峰配速與每日安全閥） |
| `js/sample-provider.js` | 範例模擬資料 provider（與標準航班格式說明） |
| `airports/<code>.js` | 各機場設定（航廈與資料提供者） |
| `assets/airlines/` | 航空公司標誌圖檔 |
| `api/*.php` | Apache + PHP 零常駐後端快取（1 次呼叫同步全台 17 機場，含檔案鎖與月配額控管） |
| `workers/tdx-proxy.js` | 選配：免費 Cloudflare Worker 邊緣快取代理 |
| `.env.example` | PHP 後端串接 TDX API 用的環境變數範例檔 |

## 看板網址與操作

```
board.html?airport=TPE&terminal=T1&view=dep&layout=dual
```

- `airport`：機場代碼（`TPE`、`TSA`、`KHH`、`RMQ`、`HUN`、`TTT`、`TNN`、`CYI`、`MZG`、`KNH`、`LZN`、`MFK`、`CMJ`、`KYD`、`GNI`、`WOT`、`HCN`）
- `terminal`：航廈（例如 `T1`、`T2`、`I`、`D`，省略則顯示全部）
- `view`：`dep` 出發｜`arr` 抵達｜`belt` 行李轉盤｜`counter` 報到櫃檯｜`auto` 出入境輪播
- `layout`：`bilingual` 機場原貌（非桃機預設）｜`dual` 中英雙螢幕並排（桃機預設）｜`zh` 單螢幕中文｜`en` 單螢幕英文

快捷鍵：`D` / `A` / `B` / `C` 切換出發／抵達／轉盤／櫃檯、`1` / `2` 切換航廈、`0` 顯示全部航廈、`L` 切換機場原貌／雙螢幕／單螢幕、`F` 全螢幕、`→` 下一頁、空白鍵切換出入境輪播。

若部署於支援 PHP 的主機以串接 TDX 即時航班資料，請將 `.env.example` 複製為 `.env` 並填入 `TDX_CLIENT_ID` 與 `TDX_CLIENT_SECRET`，前端即會自動偵測並透過 `api/fids.php` 共用快取；未設定時則自動切換為內建模擬資料。

# 聲明
本專案的開發者與交通部民用航空局、桃園國際機場股份有限公司、台灣各航空站及各航空公司皆沒有關係，本作僅是依據各機場實景看板樣式進行重現，並串接交通部運輸資料流通服務平台（TDX）公開資料或內建模擬資料展示，並無任何商業或收取贊助款的行為。<br>
看板所顯示之航班資訊僅供參考，實際航班動態請以各機場及航空公司官方公告為準；專案中所使用之航空公司名稱、代碼與標誌等相關權利皆歸其各自所屬公司所有。

# 歡迎貢獻
貢獻步驟如下:<br>
1.建立屬於您的Fork<br>
2.對您想修改的部分進行修改<br>
3.建立一個Commit<br>
4.建立一個Pull Request<br>
5.完成<br>

# 問題回報
若發現到任何問題，都可以利用Issue回報。

# 參考資源
我們參考了以下的資源，以實現這個網站：<br>
- [TDX 運輸資料流通服務平台](https://tdx.transportdata.tw/) - 交通部建置的公共運輸開放資料平台，我們使用其航空航班即時資訊 API 來取得台灣各機場的即時航班動態。
- [taiwan-atlas](https://github.com/dkaoster/taiwan-atlas) - 源自內政部國土測繪中心縣市界線的台灣地圖資料，我們使用它來繪製首頁包含台灣本島及金門、馬祖、澎湖、綠島、蘭嶼的互動地圖底圖。
- [Google Fonts](https://fonts.google.com/) - 提供免費開源的網頁字型服務，我們使用 `Noto Sans TC`、`Noto Serif TC`、`Roboto`、`Roboto Condensed` 與 `Roboto Mono` 來呈現各機場看板的字體樣式。
- [Cloudflare Workers](https://workers.cloudflare.com/) - 無伺服器邊緣運算服務，本專案提供選配的 Worker 代理腳本以保護 TDX 金鑰並提供邊緣快取。

# License
本專案使用 MIT License，請前往`LICENSE`來獲得更多資訊。
