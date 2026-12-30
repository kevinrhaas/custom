import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 910 } });
p.on("pageerror", console.error);
p.on("console", (v) => {
  if (v.type() === "error") console.log(v.text());
});
await p.goto(process.env.URL || "http://localhost:5184");
await p.waitForSelector(".flowNode", { timeout: 6000 });
await p.waitForTimeout(550);
await p.screenshot({ path: "/tmp/story.png" });
await p.setViewportSize({ width: 1280, height: 740 });
await p.waitForTimeout(200);
await p.screenshot({ path: "/tmp/story2.png" });
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(200);
await p.screenshot({ path: "/tmp/phone.png" });
await b.close();
