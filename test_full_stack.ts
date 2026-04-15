import { spawn } from "child_process";
import axios from "axios";

async function runTest() {
  console.log("Starting server on port 3005...");
  const server = spawn("npx", ["tsx", "server.ts"], {
    env: { ...process.env, PORT: "3005" }
  });

  server.stdout.on("data", (data) => {
    console.log(`[SERVER] ${data}`);
  });

  server.stderr.on("data", (data) => {
    console.error(`[SERVER ERROR] ${data}`);
  });

  // Wait for server to start
  await new Promise(resolve => setTimeout(resolve, 5000));

  try {
    console.log("Testing API on port 3005...");
    const res = await axios.get("http://127.0.0.1:3005/api/holdings_v2");
    console.log("API Status:", res.status);
    console.log("Holdings count:", res.data.holdings?.length);
    console.log("Date:", res.data.date);
  } catch (e) {
    console.error("Test failed:", e.message);
  } finally {
    server.kill();
    process.exit();
  }
}

runTest();
