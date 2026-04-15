import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function debug() {
  const url = "https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW";
  try {
    const res = await client.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      }
    });
    const $ = cheerio.load(res.data);
    console.log("Page Title:", $("title").text());
    console.log("Body text snippet:", $("body").text().substring(0, 500).replace(/\s+/g, ' '));
    
    $("script").each((i, script) => {
      const content = $(script).html();
      if (content && content.includes("assetDB")) {
        console.log(`Script ${i} snippet (around assetDB):`, content.substring(content.indexOf("assetDB"), content.indexOf("assetDB") + 1000));
      }
    });
  } catch (e) {
    console.error("Error:", e.message);
  }
}

debug();
