import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function debugAssetDB() {
  const url = "https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW";
  try {
    const res = await client.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      }
    });
    const $ = cheerio.load(res.data);
    const dataAssetAttr = $("#DataAsset").attr("data-content");
    if (dataAssetAttr) {
      const decodedJson = cheerio.load(dataAssetAttr).text();
      const assetData = JSON.parse(decodedJson);
      console.log("AssetData length:", assetData.length);
      assetData.forEach((a, i) => {
        console.log(`Asset ${i}: ${a.AssetName} (${a.AssetCode}), Details count: ${a.Details ? a.Details.length : 0}`);
        if (a.Details && a.Details.length > 0) {
           console.log(`  First detail keys:`, Object.keys(a.Details[0]));
           console.log(`  First detail sample:`, JSON.stringify(a.Details[0]));
        }
      });
    } else {
      console.log("DataAsset attribute not found");
    }
  } catch (e) {
    console.error("Error:", e.message);
  }
}

debugAssetDB();
