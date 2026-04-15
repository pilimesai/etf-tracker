import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { google } from 'googleapis';

// ─── 備援資料 ───────────────────────────────────────────────
const MOCK_HOLDINGS = [
  { name: "台積電", weight: 9.53 }, { name: "台光電", weight: 8.16 }, { name: "台達電", weight: 6.16 },
  { name: "金像電", weight: 6.01 }, { name: "貿聯-KY", weight: 5.69 }, { name: "奇鋐", weight: 5.60 },
  { name: "智邦", weight: 5.57 }, { name: "健策", weight: 5.48 }, { name: "旺矽", weight: 5.17 },
  { name: "欣興", weight: 4.28 }, { name: "南電", weight: 4.12 }, { name: "信驊", weight: 3.32 },
  { name: "國巨*", weight: 3.11 }, { name: "京元電子", weight: 2.12 }, { name: "日月光投控", weight: 2.10 },
  { name: "台燿", weight: 1.96 }, { name: "穎崴", weight: 1.90 }, { name: "富世達", weight: 1.59 },
  { name: "精測", weight: 1.57 }, { name: "南亞", weight: 1.40 }, { name: "金居", weight: 1.17 },
  { name: "順達", weight: 1.04 }, { name: "聯發科", weight: 0.90 }, { name: "景碩", weight: 0.79 },
  { name: "頎邦", weight: 0.69 }, { name: "創意", weight: 0.64 }, { name: "勤誠", weight: 0.64 },
  { name: "世芯-KY", weight: 0.60 }, { name: "漢唐", weight: 0.57 }, { name: "環球晶", weight: 0.55 },
  { name: "緯穎", weight: 0.51 }, { name: "高力", weight: 0.46 }, { name: "欣銓", weight: 0.43 },
  { name: "台化", weight: 0.39 }, { name: "高技", weight: 0.39 }, { name: "華星光", weight: 0.39 },
  { name: "萬潤", weight: 0.31 }, { name: "精成科", weight: 0.28 }, { name: "辛耘", weight: 0.28 },
  { name: "新日興", weight: 0.22 }, { name: "強茂", weight: 0.13 }, { name: "雙鴻", weight: 0.12 },
  { name: "中鋼", weight: 0.08 }, { name: "優群", weight: 0.06 }, { name: "東陽", weight: 0.03 },
  { name: "大立光", weight: 0.02 }, { name: "華碩", weight: 0.00 }, { name: "富喬", weight: 0.00 },
  { name: "美律", weight: 0.00 }, { name: "台灣大", weight: 0.00 }, { name: "華通", weight: 0.00 },
  { name: "世界", weight: 0.00 }
];

// ─── Google Sheets 工具函數 ────────────────────────────────
function getSheetClient() {
  const credJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!credJson) throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_JSON env var');

  const creds = JSON.parse(credJson);
  const auth = new google.auth.GoogleAuth({
    credentials: creds,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

const SHEET_ID = process.env.GOOGLE_SHEET_ID!;
const SHEET_NAME = 'Holdings'; // 試算表頁籤名稱

// 讀取前一天的持股 → 回傳股票名稱陣列
async function getPreviousHoldings(todayStr: string): Promise<string[]> {
  const sheets = getSheetClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:C`,  // A=日期, B=股票名, C=權重
  });

  const rows = res.data.values || [];
  // 找出不是今天、且有資料的最新日期
  const dates = [...new Set(rows.map(r => r[0]).filter(d => d && d !== todayStr && d !== '日期'))];
  if (dates.length === 0) return [];

  dates.sort((a, b) => b.localeCompare(a));
  const prevDate = dates[0];

  return rows
    .filter(r => r[0] === prevDate)
    .map(r => r[1])
    .filter(Boolean);
}

// 將今日持股寫入試算表
async function saveHoldingsToSheet(
  todayStr: string,
  holdings: { name: string; weight: number }[]
) {
  const sheets = getSheetClient();

  // 確認今天資料是否已存在（避免重複寫入）
  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:A`,
  });
  const existingDates = (existing.data.values || []).map(r => r[0]);
  if (existingDates.includes(todayStr)) {
    console.log(`[Sheets] 今日資料 (${todayStr}) 已存在，跳過寫入`);
    return;
  }

  const rows = holdings.map(h => [todayStr, h.name, h.weight.toFixed(2)]);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:C`,
    valueInputOption: 'RAW',
    requestBody: { values: rows },
  });
  console.log(`[Sheets] 已寫入 ${rows.length} 筆持股到試算表`);
}

// ─── 爬取 ezmoney 持股 ────────────────────────────────────
async function scrapeHoldings(): Promise<{ name: string; weight: number }[]> {
  const url = `https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW`;
  const response = await axios.get(url, {
    timeout: 10000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "zh-TW,zh;q=0.9",
      "Referer": "https://www.ezmoney.com.tw/",
    },
  });

  const $ = cheerio.load(response.data);
  const holdings: { name: string; weight: number }[] = [];

  const dataAssetAttr = $("#DataAsset").attr("data-content");
  if (dataAssetAttr) {
    const decodedJson = cheerio.load(dataAssetAttr).text();
    const assetData = JSON.parse(decodedJson);
    if (Array.isArray(assetData)) {
      const stockAsset = assetData.find((a: any) => a.AssetCode === "ST");
      if (stockAsset && Array.isArray(stockAsset.Details)) {
        stockAsset.Details.forEach((detail: any) => {
          if (detail.DetailName && detail.NavRate != null) {
            holdings.push({ name: detail.DetailName, weight: parseFloat(detail.NavRate) });
          }
        });
      }
    }
  }

  if (holdings.length === 0) throw new Error("No holdings found");
  holdings.sort((a, b) => b.weight - a.weight);
  return holdings;
}

// ─── 主程式 ───────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');

  const todayStr = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const todayDisplay = new Date().toLocaleDateString('zh-TW', {
    year: 'numeric', month: '2-digit', day: '2-digit'
  });

  const hasSheets = !!process.env.GOOGLE_SERVICE_ACCOUNT_JSON && !!process.env.GOOGLE_SHEET_ID;

  try {
    // 1. 爬取今日持股
    const holdings = await scrapeHoldings();
    console.log(`[API] 爬取到 ${holdings.length} 筆持股`);

    let previousNames: string[] = [];

    if (hasSheets) {
      try {
        // 2. 從試算表讀取前日持股
        previousNames = await getPreviousHoldings(todayStr);
        console.log(`[Sheets] 前日持股共 ${previousNames.length} 筆`);

        // 3. 寫入今日持股
        await saveHoldingsToSheet(todayStr, holdings);
      } catch (sheetErr) {
        console.warn('[Sheets] 試算表操作失敗:', sheetErr);
      }
    }

    // 4. 比對進出（今天有、昨天沒有 → 新進；昨天有、今天沒有 → 移出）
    const todayNames = holdings.map(h => h.name);
    const holdingsWithTags = holdings.map(h => ({
      ...h,
      isNew: previousNames.length > 0 && !previousNames.includes(h.name),
    }));

    // 計算移出的持股
    const removedHoldings = previousNames
      .filter(name => !todayNames.includes(name))
      .map(name => ({ name, weight: 0, isRemoved: true }));

    return res.json({
      fundName: "00981a (統一台灣高息優選基金)",
      date: todayDisplay,
      holdings: holdingsWithTags,
      removedHoldings,  // 今日移出的持股
      source: hasSheets ? "live+sheets" : "live",
    });

  } catch (scrapeErr) {
    console.warn('[API] 爬取失敗，使用備援資料:', scrapeErr);
    return res.json({
      fundName: "00981a (統一台灣高息優選基金)",
      date: todayDisplay + " (備援模式)",
      holdings: MOCK_HOLDINGS,
      removedHoldings: [],
      isMock: true,
    });
  }
}
