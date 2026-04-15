import axios from "axios";

async function testApi() {
  try {
    const res = await axios.get("http://127.0.0.1:3000/holdings_v2");
    console.log("API Status:", res.status);
    console.log("API Data:", JSON.stringify(res.data, null, 2));
    if (res.data.holdings) {
      console.log("API Holdings count:", res.data.holdings.length);
      console.log("Is Mock:", res.data.isMock || false);
      console.log("First 3 holdings:", res.data.holdings.slice(0, 3).map((h: any) => h.name));
    } else {
      console.log("No holdings in response");
    }
  } catch (e) {
    console.error("Error:", e.message);
  }
}

testApi();
