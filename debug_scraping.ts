import axios from 'axios';
import * as cheerio from 'cheerio';

async function debugScraping() {
  const url = "https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW";
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8",
    "Accept-Language": "zh-TW,zh;q=0.9,en-US;q=0.8,en;q=0.7",
  };

  try {
    // Step 1: Get cookie
    const firstResponse = await axios.get(url, {
      headers,
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 400,
    });

    let html = "";
    if (firstResponse.status === 302 && firstResponse.headers["set-cookie"]) {
      const cookies = firstResponse.headers["set-cookie"].map(c => c.split(";")[0]).join("; ");
      const secondResponse = await axios.get(url, {
        headers: { ...headers, "Cookie": cookies },
      });
      html = secondResponse.data;
    } else {
      html = firstResponse.data;
    }

    const $ = cheerio.load(html);
    
    console.log("--- Table Rows Count ---");
    $("table").each((i, table) => {
      console.log(`Table ${i} rows:`, $(table).find("tr").length);
    });

    console.log("\n--- First 20 Rows Content (Table 0) ---");
    $("table").first().find("tr").slice(0, 20).each((i, row) => {
      const text = $(row).find("td, th").map((j, cell) => $(cell).text().trim()).get().join(" | ");
      console.log(`Row ${i}: ${text}`);
    });

  } catch (e) {
    console.error("Debug Error:", e.message);
  }
}

debugScraping();
