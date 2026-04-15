import { execSync } from "child_process";

try {
  const stdout = execSync("lsof -i :3000 -t").toString().trim();
  if (stdout) {
    const pids = stdout.split("\n");
    for (const pid of pids) {
      console.log(`Killing process ${pid} on port 3000...`);
      process.kill(parseInt(pid), "SIGKILL");
    }
  } else {
    console.log("No process found on port 3000.");
  }
} catch (e) {
  console.log("No process found or error:", e.message);
}
