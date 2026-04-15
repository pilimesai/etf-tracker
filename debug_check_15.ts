import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function checkCurrentHoldings() {
  const fundCode = "49YTW";
  const infoUrl = `https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=${fundCode}`;
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Referer": "https://www.ezmoney.com.tw/",
  };

  try {
    const response = await client.get(infoUrl, { headers });
    const $ = cheerio.load(response.data);
    
    const dataAssetAttr = $("#DataAsset").attr("data-content");
    if (dataAssetAttr) {
      const decodedJson = cheerio.load(dataAssetAttr).text();
      const assetData = JSON.parse(decodedJson);
      const stockAsset = assetData.find(a => a.AssetCode === "ST");
      console.log("JSON ST Details count:", stockAsset?.Details?.length || 0);
    } else {
      console.log("DataAsset attribute NOT found");
    }

    let tableCount = 0;
    $("table tr").each(() => tableCount++);
    console.log("Table rows count:", tableCount);

  } catch (e) {
    console.error("Error:", e.message);
  }
}

checkCurrentHoldings();
