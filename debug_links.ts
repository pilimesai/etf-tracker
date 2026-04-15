import axios from 'axios';
import * as cheerio from 'cheerio';

async function debugLinks() {
  const url = "https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW";
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  };

  try {
    const res = await axios.get(url, { headers });
    const $ = cheerio.load(res.data);
    console.log("--- Links ---");
    $("a").each((i, el) => {
      console.log($(el).text().trim(), "->", $(el).attr("href"));
    });
  } catch (e) {
    console.error("Error:", e.message);
  }
}

debugLinks();
