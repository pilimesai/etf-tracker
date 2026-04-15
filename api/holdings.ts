import type { VercelRequest, VercelResponse } from '@vercel/node';
import axios from 'axios';
import * as cheerio from 'cheerio';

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

async function scrapeHoldings(): Promise<{ name: string; weight: number }[]> {
  const fundCode = "49YTW";
  const url = `https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=${fundCode}`;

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

  if (holdings.length === 0) throw new Error("No data found");
  holdings.sort((a, b) => b.weight - a.weight);
  return holdings;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');

  const today = new Date().toLocaleDateString('zh-TW', {
    year: 'numeric', month: '2-digit', day: '2-digit'
  });

  try {
    const holdings = await scrapeHoldings();
    console.log(`[API] Scraped ${holdings.length} live holdings`);
    return res.json({
      fundName: "00981a (統一台灣高息優選基金)",
      date: today,
      holdings,
      source: "live"
    });
  } catch (err) {
    console.warn("[API] Scraping failed, using mock data:", err);
    return res.json({
      fundName: "00981a (統一台灣高息優選基金)",
      date: today + " (備援模式)",
      holdings: MOCK_HOLDINGS,
      isMock: true
    });
  }
}
