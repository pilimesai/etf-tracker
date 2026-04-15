import axios from 'axios';

async function debug() {
  const url = "https://www.ezmoney.com.tw/ETF/Fund/Info?fundCode=49YTW";
  try {
    const res = await axios.get(url, {
      maxRedirects: 0,
      validateStatus: null,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
      }
    });
    console.log("Status:", res.status);
    console.log("Headers:", JSON.stringify(res.headers, null, 2));
  } catch (e) {
    console.error("Error:", e.message);
  }
}

debug();
