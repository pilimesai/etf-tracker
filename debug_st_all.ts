import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function debugAllST() {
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
      const stockAsset = assetData.find(a => a.AssetCode === "ST");
      if (stockAsset && stockAsset.Details) {
        console.log("Total ST Details:", stockAsset.Details.length);
        stockAsset.Details.forEach((d, i) => {
          console.log(`${i}: Name=[${d.DetailName}], Weight=[${d.NavRate}], Code=[${d.DetailCode}]`);
        });
      }
    }
  } catch (e) {
    console.error("Error:", e.message);
  }
}

debugAllST();
