import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import * as cheerio from 'cheerio';
import { google } from 'googleapis';

// ─── 備援資料 ────────────────────────────────────────────────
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

// ─── Google Sheets helpers ───────────────────────────────────
function getSheetClient() {
  const credJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!credJson) throw new Error('Missing GOOGLE_SERVICE_ACCOUNT_JSON');
  const auth = new google.auth.GoogleAuth({
    credentials: JSON.parse(credJson),
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });
  return google.sheets({ version: 'v4', auth });
}

const SHEET_ID = process.env.GOOGLE_SHEET_ID!;
const SHEET_NAME = 'Holdings';

// 讀取所有試算表資料，回傳 { date, holdings[] } 陣列（按日期降序）
async function readAllFromSheet(): Promise<{ date: string; holdings: { name: string; weight: number }[] }[]> {
  const sheets = getSheetClient();
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:C`,
  });
  const rows = (res.data.values || []).filter(r => r[0] && r[0] !== '日期');

  const grouped: Record<string, { name: string; weight: number }[]> = {};
  for (const row of rows) {
    const date = row[0];
    if (!grouped[date]) grouped[date] = [];
    grouped[date].push({ name: row[1], weight: parseFloat(row[2]) });
  }

  return Object.keys(grouped)
    .sort((a, b) => b.localeCompare(a))
    .map(date => ({ date, holdings: grouped[date] }));
}

// 寫入今日持股（若今天已有就跳過）
async function saveToSheet(todayStr: string, holdings: { name: string; weight: number }[]) {
  const sheets = getSheetClient();
  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:A`,
  });
  const existingDates = (existing.data.values || []).map(r => r[0]);
  if (existingDates.includes(todayStr)) {
    console.log(`[Sheets] ${todayStr} 已存在，跳過寫入`);
    return;
  }

  // 確認 Holdings 頁籤存在（若無自動建立）
  try {
    const info = await sheets.spreadsheets.get({ spreadsheetId: SHEET_ID });
    const tabExists = info.data.sheets?.some(s => s.properties?.title === SHEET_NAME);
    if (!tabExists) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: SHEET_ID,
        requestBody: { requests: [{ addSheet: { properties: { title: SHEET_NAME } } }] },
      });
      // 寫入標題列
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID,
        range: `${SHEET_NAME}!A:C`,
        valueInputOption: 'RAW',
        requestBody: { values: [['日期', '股票名稱', '權重']] },
      });
    }
  } catch {}

  const rows = holdings.map(h => [todayStr, h.name, h.weight.toFixed(2)]);
  await sheets.spreadsheets.values.append({
    spreadsheetId: SHEET_ID,
    range: `${SHEET_NAME}!A:C`,
    valueInputOption: 'RAW',
    requestBody: { values: rows },
  });
  console.log(`[Sheets] 已寫入 ${rows.length} 筆`);
}

// ─── 爬取 ezmoney ────────────────────────────────────────────
async function scrapeHoldings(): Promise<{ name: string; weight: number }[]> {
  const response = await axios.get(`https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW`, {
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
    const assetData = JSON.parse(cheerio.load(dataAssetAttr).text());
    if (Array.isArray(assetData)) {
      const stockAsset = assetData.find((a: any) => a.AssetCode === "ST");
      if (stockAsset?.Details) {
        stockAsset.Details.forEach((d: any) => {
          if (d.DetailName && d.NavRate != null)
            holdings.push({ name: d.DetailName, weight: parseFloat(d.NavRate) });
        });
      }
    }
  }
  if (holdings.length === 0) throw new Error("No data");
  return holdings.sort((a, b) => b.weight - a.weight);
}

// ─── 主程式 ──────────────────────────────────────────────────
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');

  const todayStr = new Date().toISOString().split('T')[0];
  const todayDisplay = new Date().toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const hasSheets = !!(process.env.GOOGLE_SERVICE_ACCOUNT_JSON && process.env.GOOGLE_SHEET_ID);

  let allSheetData: { date: string; holdings: { name: string; weight: number }[] }[] = [];

  // 先讀試算表（不論爬取成不成功都需要）
  if (hasSheets) {
    try {
      allSheetData = await readAllFromSheet();
      console.log(`[Sheets] 讀到 ${allSheetData.length} 天的歷史資料`);
    } catch (e) {
      console.warn('[Sheets] 讀取失敗:', e);
    }
  }

  // 嘗試爬取最新資料
  let liveHoldings: { name: string; weight: number }[] | null = null;
  try {
    liveHoldings = await scrapeHoldings();
    console.log(`[API] 爬取成功：${liveHoldings.length} 筆`);

    // 爬取成功 → 寫入試算表
    if (hasSheets) {
      try {
        await saveToSheet(todayStr, liveHoldings);
      } catch (e) {
        console.warn('[Sheets] 寫入失敗:', e);
      }
    }
  } catch (e) {
    console.warn('[API] 爬取失敗，使用試算表或備援資料');
  }

  // 決定今日顯示資料
  const todayFromSheet = allSheetData.find(d => d.date === todayStr);
  const todayHoldings = liveHoldings ?? todayFromSheet?.holdings ?? null;

  // 昨日資料（用於比對）
  const prevData = allSheetData.find(d => d.date !== todayStr);
  const prevNames = prevData?.holdings.map(h => h.name) ?? [];

  if (todayHoldings) {
    const todayNames = todayHoldings.map(h => h.name);
    const holdingsWithTags = todayHoldings.map(h => ({
      ...h,
      isNew: prevNames.length > 0 && !prevNames.includes(h.name),
    }));
    const removedHoldings = prevNames
      .filter(name => !todayNames.includes(name))
      .map(name => ({ name, weight: 0, isRemoved: true }));

    const sourceLabel = liveHoldings ? 'live' : (todayFromSheet ? 'sheets-cache' : 'sheets');
    return res.json({
      fundName: "00981a (統一台灣高息優選基金)",
      date: todayDisplay,
      holdings: holdingsWithTags,
      removedHoldings,
      source: sourceLabel,
    });
  }

  // 最終備援：靜態資料
  return res.json({
    fundName: "00981a (統一台灣高息優選基金)",
    date: todayDisplay + " (備援模式)",
    holdings: MOCK_HOLDINGS,
    removedHoldings: [],
    isMock: true,
  });
}
