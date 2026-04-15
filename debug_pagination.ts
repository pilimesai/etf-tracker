import axios from "axios";
import * as cheerio from "cheerio";
import { wrapper } from "axios-cookiejar-support";
import { CookieJar } from "tough-cookie";

const jar = new CookieJar();
const client = wrapper(axios.create({ jar }));

async function testPagination() {
  const fundCode = "49YTW";
  const infoUrl = `https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=${fundCode}`;
  const navUrl = "https://www.ezmoney.com.tw/ETF/Fund/fundNav";
  
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  };

  try {
    console.log("Fetching main page to get token...");
    const infoRes = await client.get(infoUrl, { headers });
    const $info = cheerio.load(infoRes.data);
    const token = $info('input[name="__RequestVerificationToken"]').val();
    console.log("Token found:", token);

    for (let page = 1; page <= 3; page++) {
      console.log(`Fetching page ${page}...`);
      const res = await client.post(navUrl, `fundCode=${fundCode}&pageindex=${page}`, {
        headers: {
          ...headers,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          "X-Requested-With": "XMLHttpRequest",
          "__RequestVerificationToken": token,
          "Referer": infoUrl
        }
      });
      
      const $ = cheerio.load(res.data);
      const firstHolding = $("tr td").first().text().trim();
      console.log(`Page ${page} first holding:`, firstHolding);
      console.log(`Page ${page} rows:`, $("tr").length);
    }
  } catch (e) {
    console.error("Error:", e.message);
  }
}

testPagination();
