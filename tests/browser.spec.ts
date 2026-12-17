import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
mkdirSync("tmp", { recursive: true });
const errors: string[] = [];
async function home(p: Page) {
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  p.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !msg.text().includes("ERR_INTERNET_DISCONNECTED")
    ) {
      console.log(msg.text().slice(0, 200));
      if (msg.text().includes("Security Policy")) errors.push(msg.text());
    }
  });
  await p.goto("/");
  await expect(p.getByRole("button", { name: "Play Online" })).toBeVisible();
  await p.evaluate(() => document.fonts.ready);
}
async function snap(p: Page, name: string) {
  await p.waitForTimeout(650);
  await p.screenshot({
    path: "tmp/" + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
}
test("dashboard and mobile pass-and-play", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await home(page);
  await snap(page, "desktop");
  const violations = (
    await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()
  ).violations;
  console.log(
    JSON.stringify(
      violations.map((v) => [v.id, v.nodes.slice(0, 4).map((n) => n.target)]),
    ),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await snap(page, "mobile");
  await page.getByText("Local Play", { exact: true }).click();
  await page.getByRole("button", { name: "4", exact: true }).click();
  await page.getByText("Start Game").click();
  await expect(page.getByRole("button", { name: "Roll dice" })).toBeEnabled();
  await snap(page, "arena");
  const contrast = await new AxeBuilder({ page })
    .withRules(["color-contrast"])
    .analyze();
  expect(contrast.violations.map((v) => v.nodes.map((n) => n.target))).toEqual(
    [],
  );
  await page.getByRole("button", { name: "Roll dice" }).press("Enter");
  await page.waitForTimeout(1100);
  await expect(page.locator(".hint")).not.toContainText("Roll to begin");
  await page.setViewportSize({ width: 1280, height: 800 });
  await snap(page, "arena-wide");
  await page.setViewportSize({ width: 844, height: 390 });
  await snap(page, "landscape");
  expect(errors).toEqual([]);
  expect(violations.map((v) => v.id)).toEqual([]);
});
test("two independent players create, join, play and reconnect", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage();
  await Promise.all([home(a), home(b)]);
  await a.getByText("Create Room", { exact: true }).click();
  await a
    .getByRole("dialog")
    .getByRole("button", { name: "Create Room", exact: true })
    .click();
  await expect(a.getByText("Room code", { exact: true })).toBeVisible();
  const code = await a.locator(".lobby .line h2").innerText();
  await b.getByText("Join Room", { exact: true }).click();
  await b.getByPlaceholder("6 characters").fill(code);
  await b
    .getByRole("dialog")
    .getByRole("button", { name: "Join Room" })
    .click();
  await b.getByRole("button", { name: "Ready", exact: true }).click();
  await a.getByRole("button", { name: /Start Match/ }).click();
  const roll = (p: Page) => p.getByRole("button", { name: "Roll dice" });
  await expect(roll(b)).toBeVisible();
  await expect(roll(a)).toBeVisible();
  const actor = (await roll(a).isEnabled()) ? a : b;
  await roll(actor).click();
  await expect(a.locator(".hint")).not.toContainText("Roll to begin");
  await expect(b.locator(".hint")).not.toContainText("Roll to begin");
  await b.reload();
  await expect(b.locator(".rollDock")).toBeVisible();
  await a.getByRole("button", { name: "Leave", exact: true }).click();
  await a.getByRole("button", { name: "Leave Game" }).click();
  await expect(b.getByText("Match results")).toBeVisible();
  await a.close();
  await b.close();
  expect(errors).toEqual([]);
});
test("offline refresh and computer play", async ({ page, context }) => {
  await home(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.reload();
  await page.getByText("Vs Computer", { exact: true }).click();
  await page.getByRole("button", { name: "Hard" }).click();
  await page.getByText("Start Game").click();
  await expect(page.getByRole("button", { name: "Roll dice" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("seven-seat board, camera change and phone controls", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await home(page);
  await page.getByRole("button", { name: "7 players" }).click();
  await snap(page, "seven-home");
  await page.getByText("Local Play", { exact: true }).click();
  await page.getByText("Customize rules").click();
  await page.getByRole("button", { name: "Any", exact: true }).click();
  await page.getByText("Start Game").click();
  await expect(page.locator(".playerCard")).toHaveCount(7);
  await expect(page.locator(".pawnHit")).toHaveCount(28);
  await snap(page, "seven");
  await page.getByRole("button", { name: "Roll dice" }).click();
  await expect(page.locator(".selectable")).toHaveCount(4);
  await page.setViewportSize({ width: 390, height: 844 });
  await snap(page, "seven-mobile");
  await expect(page.locator(".trayDie .diceSpace")).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await snap(page, "compact");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Move token 3" }).click();
  await page.getByRole("button", { name: "Overhead view" }).click();
  await snap(page, "seven-top");
  await page.setViewportSize({ width: 740, height: 360 });
  await snap(page, "seven-wide");
  expect(errors).toEqual([]);
});

test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("seven seats with bots and two WebRTC peers using simulated microphones", async ({
  browser,
}) => {
  const a = await browser.newPage(),
    b = await browser.newPage();
  for (const p of [a, b]) {
    await p.addInitScript(() => {
      const start = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.srcObject instanceof MediaStream)
          (window as any).remoteAudio = this.srcObject;
        return start.call(this);
      };
    });
    await home(p);
  }
  await a.getByRole("button", { name: "7 players" }).click();
  await a.getByText("Create Room", { exact: true }).click();
  await a.getByText("Customize rules").click();
  await a.getByLabel("Voice chat").check();
  await a
    .getByRole("dialog")
    .getByRole("button", { name: "Create Room", exact: true })
    .click();
  const code = await a.locator(".lobby .line h2").innerText();
  await b.getByText("Join Room", { exact: true }).click();
  await b.getByPlaceholder("6 characters").fill(code);
  await b
    .getByRole("dialog")
    .getByRole("button", { name: "Join Room" })
    .click();
  await b.getByRole("button", { name: "Ready", exact: true }).click();
  for (let i = 2; i < 7; i++) {
    await a.getByRole("button", { name: "Add bot" }).click();
    await expect(
      a.getByRole("button", { name: "Start Match · " + (i + 1) + "/7" }),
    ).toBeVisible();
  }
  await a.getByRole("button", { name: /Start Match/ }).click();
  for (const p of [a, b]) {
    await expect(p.locator(".playerCard")).toHaveCount(7);
    await p.getByRole("button", { name: "Chat", exact: true }).click();
    await p.getByRole("button", { name: "Join voice" }).click();
    await expect(p.getByRole("button", { name: "Leave voice" })).toBeVisible();
    await p.getByRole("button", { name: "Close", exact: true }).click();
    await expect(p.locator(".voiceLive")).toBeVisible();
  }
  for (const p of [a, b])
    await expect
      .poll(() =>
        p.evaluate(
          () => (window as any).remoteAudio?.getAudioTracks()[0]?.muted,
        ),
      )
      .toBe(false);
  await a.locator(".voiceLive").click();
  await a
    .getByRole("dialog")
    .getByRole("button", { name: "Mute", exact: true })
    .click();
  await expect(
    a.getByRole("dialog").getByRole("button", { name: "Unmute", exact: true }),
  ).toBeVisible();
  await a.getByRole("button", { name: "Leave voice" }).click();
  await expect(a.locator(".voiceLive")).toHaveCount(0);
  await a.close();
  await b.close();
  expect(errors).toEqual([]);
});
