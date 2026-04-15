import axios from 'axios';

async function testUrls() {
  const base = "https://www.ezmoney.com.tw/ETF/Fund/";
  const urls = [
    "Info?fundCode=49YTW",
    "Holdings?fundCode=49YTW",
    "Constituents?fundCode=49YTW",
    "Details?fundCode=49YTW"
  ];
  
  const headers = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  };

  for (const path of urls) {
    const url = base + path;
    try {
      console.log(`Testing ${url}...`);
      const res = await axios.get(url, { headers, maxRedirects: 5 });
      console.log(`Status: ${res.status}, Length: ${res.data.length}`);
      if (res.data.includes("台積電") || res.data.includes("聯發科")) {
        console.log(`>>> FOUND HOLDINGS IN ${url}`);
      }
    } catch (e) {
      console.log(`Error ${url}: ${e.message}`);
    }
  }
}

testUrls();
