import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from "./firebase-applet-config.json";

// Initialize Firebase Admin
if (admin.apps.length === 0) {
  admin.initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

// Get Firestore instance with the specific database ID
const fs = getFirestore(admin.apps[0], firebaseConfig.firestoreDatabaseId);

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function startServer() {
  const app = express();
  const PORT = process.env.PORT || 3000;

  console.log(`[SERVER] Starting in ${process.env.NODE_ENV || 'development'} mode`);

  app.use((req, res, next) => {
    console.log(`[REQUEST] ${req.method} ${req.url}`);
    next();
  });

  // API Route to fetch ETF holdings
  app.get("/api/holdings", async (req, res) => {
    console.log("[API] Received request for /api/holdings");
    try {
      const fundCode = "49YTW";
      const infoUrl = `https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=${fundCode}`;
      const headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
        "Accept-Language": "zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7",
        "Referer": "https://www.ezmoney.com.tw/",
      };

      const response = await client.get(infoUrl, {
        headers,
        maxRedirects: 10,
      });

      const $ = cheerio.load(response.data);
      const allHoldings: any[] = [];

      // Extract data from hidden JSON attributes used by the site's Vue app
      const dataAssetAttr = $("#DataAsset").attr("data-content");
      if (dataAssetAttr) {
        try {
          const decodedJson = cheerio.load(dataAssetAttr).text();
          const assetData = JSON.parse(decodedJson);
          
          if (Array.isArray(assetData)) {
            const stockAsset = assetData.find(a => a.AssetCode === "ST");
            if (stockAsset && Array.isArray(stockAsset.Details)) {
              stockAsset.Details.forEach((detail: any) => {
                if (detail.DetailName && detail.NavRate != null) {
                  allHoldings.push({
                    name: detail.DetailName,
                    weight: parseFloat(detail.NavRate)
                  });
                }
              });
            }
          }
        } catch (e) {
          console.error("Error parsing DataAsset JSON:", e);
        }
      }

      // Fallback to table scraping
      if (allHoldings.length === 0) {
        $("table").each((_, table) => {
          $(table).find("tr").each((i, row) => {
            const cells = $(row).find("td, th");
            if (cells.length >= 2) {
              const name = $(cells[0]).text().trim();
              const weightStr = $(cells[1]).text().trim().replace("%", "");
              const weight = parseFloat(weightStr);

              if (name && !isNaN(weight) && weight >= 0 && weight < 100 && 
                  !["名稱", "持股名稱", "股票名稱", "項目", "日期", "基金名稱", "淨值", "漲跌", "漲跌幅"].includes(name)) {
                if (!allHoldings.find(h => h.name === name)) {
                  allHoldings.push({ name, weight });
                }
              }
            }
          });
        });
      }

      // Sort by weight descending
      allHoldings.sort((a, b) => b.weight - a.weight);
      console.log(`[API] Found ${allHoldings.length} holdings for ${fundCode}`);

      // --- REAL DATABASE COMPARISON LOGIC ---
      const todayStr = new Date().toISOString().split('T')[0];
      
      // 1. Save today's holdings to database
      const docId = `${fundCode}_${todayStr}`;
      await fs.collection("daily_holdings").doc(docId).set({
        fundCode,
        date: todayStr,
        holdings: allHoldings,
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      }, { merge: true });

      // 2. Fetch yesterday's (or most recent previous) holdings
      const prevSnap = await fs.collection("daily_holdings")
        .where("fundCode", "==", fundCode)
        .where("date", "<", todayStr)
        .orderBy("date", "desc")
        .limit(1)
        .get();

      let previousDayNames: string[] = [];
      if (!prevSnap.empty) {
        const prevData = prevSnap.docs[0].data();
        previousDayNames = prevData.holdings.map((h: any) => h.name);
      }

      // 3. Mark as NEW only if not in previous record
      const holdingsWithTags = allHoldings.map((h) => {
        const isNew = previousDayNames.length > 0 && !previousDayNames.includes(h.name);
        return { ...h, isNew };
      });

      if (allHoldings.length === 0) {
        throw new Error("No holdings found in page content");
      }

      res.json({
        fundName: "00981a (統一台灣高息優選基金)",
        date: new Date().toLocaleDateString(),
        holdings: holdingsWithTags,
        source: "live"
      });
    } catch (error) {
      console.error("Scraping error:", error);
      
      // Fallback mock data if scraping fails
      res.status(200).json({
        fundName: "00981a (統一台灣高息優選基金)",
        date: new Date().toLocaleDateString() + " (備援模式)",
        holdings: [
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
        ],
        isMock: true
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
