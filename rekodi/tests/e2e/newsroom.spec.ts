import { createHmac } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";

const CLAIM = "The Committee approved 40 million for the Kibera clinic";

async function ask(page: Page, text: string) {
  await page.goto("/try");
  await page.getByLabel("Your message").fill(text);
  await page.getByLabel("Send", { exact: true }).click();
}

async function as(browser: Browser, who: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/desk");
  await expect(page).toHaveURL(/\/desk\/login/);
  await page.getByLabel("Email").fill(`${who}@test.local`);
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/desk$/);
  return page;
}

async function approve(page: Page, url: string) {
  await page.goto(url);
  await page.getByLabel("I read the sources and agree").check();
  await page.getByRole("button", { name: /Submit review/ }).click();
  await expect(page.getByText(/approved version/).first()).toBeVisible();
}

test("a claim goes from a visitor's question to a published, then corrected, check", async ({ page, browser }) => {
  await ask(page, CLAIM);
  await expect(page.getByText("NOT CHECKED YET.")).toBeInViewport();
  await expect(page.getByText("Hon. Sample Member (Test North, ABC), Test Hansard (invented), page 1")).toBeVisible();

  const checker = await as(browser, "checker");
  await checker.getByRole("link", { name: new RegExp(CLAIM) }).click();
  await checker.getByRole("button", { name: "Start a check" }).click();
  await expect(checker).toHaveURL(/\/desk\/checks\//);
  const url = checker.url();
  await checker.getByRole("button", { name: "Attach", exact: true }).click();
  await expect(checker.getByText("Verified on the page.")).toBeVisible();
  await checker.locator("select[name=verdict]").selectOption("true");
  await checker.getByLabel("Answer in English").fill("The committee approved KSh 40 million on Tuesday.");
  await checker.getByLabel("Answer in Kiswahili").fill("Kamati iliidhinisha KSh milioni 40 siku ya Jumanne.");
  await checker.getByLabel("Essential words").fill("kibera\nclinic|kliniki");
  await checker.getByLabel(/High impact/).check();
  await checker.getByRole("button", { name: "Save", exact: true }).click();
  await expect(checker.getByText("Two editors, not the author, must approve this version")).toBeVisible();
  await expect(checker.getByRole("button", { name: /Submit review|^Publish/ })).toHaveCount(0);

  const editor = await as(browser, "editor");
  await approve(editor, url);
  await expect(editor.getByText("High impact: a senior editor must approve")).toBeVisible();
  const senior = await as(browser, "senior");
  await approve(senior, url);
  await senior.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(senior.getByRole("link", { name: "Live on the website" })).toBeVisible();

  await ask(page, `BREAKING!! ${CLAIM} 😱 forward to all`);
  await expect(page.getByText("TRUE", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "See the source" }).click();
  await expect(page.getByRole("link", { name: "Open page 1 on parliament.go.ke" })).toBeVisible();

  await page.goto("/checks");
  await page.getByRole("link", { name: new RegExp(CLAIM) }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(CLAIM);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld).toMatchObject({ "@type": "ClaimReview", reviewRating: { alternateName: "True" } });
  const card = await page.request.get(`${page.url()}/card`);
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toBe("image/png");

  await checker.goto(url);
  await checker.locator("select[name=verdict]").selectOption("misleading");
  await checker.getByRole("button", { name: "Save", exact: true }).click();
  await expect(checker.getByText("An earlier version is live")).toBeVisible();
  await approve(editor, url);
  await approve(senior, url);
  await senior.getByLabel("What was wrong, and what changed").fill("The money was for two clinics, not one.");
  await senior.getByRole("button", { name: "Publish correction" }).click();
  await expect(senior.getByRole("link", { name: "Live on the website" })).toBeVisible();
  await page.goto("/corrections");
  await expect(page.getByText("The money was for two clinics, not one.")).toBeVisible();
});

test("a voice note without a transcript reaches the inbox", async ({ page, browser }) => {
  await page.goto("/try");
  await page.locator('input[type="file"]').setInputFiles({ name: "note.ogg", mimeType: "audio/ogg", buffer: Buffer.from("not really audio") });
  await page.getByLabel("Send", { exact: true }).click();
  await expect(page.getByText(/a person will look at it/)).toBeVisible();
  const desk = await as(browser, "checker");
  await desk.goto("/desk/inbox");
  await expect(desk.getByRole("heading", { name: "Voice note to listen to" })).toBeVisible();
  await desk.getByRole("button", { name: "Close" }).click();
  await expect(desk.getByText("Nobody is waiting")).toBeVisible();
});

test("doors that must stay shut", async ({ page, request }) => {
  await page.goto("/desk/login");
  await page.getByLabel("Email").fill("editor@test.local");
  await page.getByLabel("Password").fill("wrong");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password do not match")).toBeVisible();

  const id = "00000000-0000-4000-8000-000000000000";
  expect((await request.get(`/desk/media/${id}`)).status()).toBe(401);
  expect((await request.get("/api/cron/tick")).status()).toBe(401);
  expect((await request.get("/api/cron/tick", { headers: { authorization: "Bearer cron" } })).status()).toBe(200);
  expect((await request.post("/api/chat", { headers: { "sec-fetch-site": "cross-site" }, multipart: { text: "hi" } })).status()).toBe(403);

  const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id: "wamid.1", from: "254700000001", type: "text", text: { body: "hi" } }] } }] }] });
  const signature = `sha256=${createHmac("sha256", "meta").update(body).digest("hex")}`;
  const post = (sig: string) => request.post("/api/webhooks/whatsapp", { data: Buffer.from(body), headers: { "x-hub-signature-256": sig, "content-type": "application/json" } });
  expect((await post("sha256=forged")).status()).toBe(401);
  expect((await post(signature)).status()).toBe(200);
  expect(await (await request.get("/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=verify&hub.challenge=42")).text()).toBe("42");
});

test("every public page fits a small phone", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 360, height: 740 } })).newPage();
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  for (const path of ["/", "/try", "/checks", "/record", "/record?q=clinic", "/methodology", "/neutrality", "/corrections", "/privacy"]) {
    expect((await page.goto(path))!.status(), path).toBe(200);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
  }
  expect(problems).toEqual([]);
});
