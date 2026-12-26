// Run with Node 22+, Playwright and Chrome: node --test tests/fees.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

// Retain real auth and REST handling. Only notifications are passed in memory.
function replaceRealtime() {
  const { createClient } = window.supabase;
  window.supabase = { createClient(...args) {
    const client = createClient(...args);
    const subscribed = new Set();
    window.receiveFeeChange = eventType => {
      for (const channel of subscribed) channel.notify(eventType);
    };
    client.channel = () => {
      const listeners = [];
      return {
        on(type, filter, callback) {
          if (type === "postgres_changes" && filter.schema === "public" && filter.table === "personal_fees") {
            listeners.push({ event: filter.event, callback });
          }
          return this;
        },
        subscribe(callback) {
          subscribed.add(this);
          queueMicrotask(() => callback?.("SUBSCRIBED"));
          return this;
        },
        notify(eventType) {
          for (const { event, callback } of listeners) {
            if (event === "*" || event === eventType) callback({ eventType });
          }
        },
      };
    };
    client.removeChannel = channel => subscribed.delete(channel);
    return client;
  }};
}

test("Cachês ficam separados por casa e persistem somente após confirmação", { timeout: 40000 }, async (t) => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
  t.after(() => browser.close());
  const origin = "https://produz.test";
  const session = {
    user: { id: crypto.randomUUID(), email: "fees@example.test" },
    access_token: "mock-access", refresh_token: "mock-refresh", token_type: "bearer",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
  };
  const devices = [];
  const fees = new Map();
  const errors = [];
  const writes = [];
  let rejectNext = true;
  async function handleRequest(route) {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) {
      const file = url.pathname === "/" ? "/index.html" : url.pathname;
      if (!/^\/[\w./-]+\.(js|html|css)$/.test(file)) return route.fulfill({ status: 404 });
      const asset = path.join(__dirname, "../dist", file);
      if (file === "/vendor/supabase.js") {
        const sdk = await readFile(asset, "utf8");
        return route.fulfill({ contentType: "application/javascript", body: sdk + "\n;(" + replaceRealtime + ")();" });
      }
      return route.fulfill({ path: asset });
    }
    const method = request.method();
    const headers = { "access-control-allow-origin": "*" };
    const respond = json => route.fulfill({ headers, json });
    if (method !== "GET") writes.push([url.pathname, method]);
    if (url.pathname === "/rest/v1/events" && method === "GET") return respond([
      { id: "1", data: { id: "e-1", place: "P12 Jurerê", date: "2030-03-20", name: "Festival de março" } },
      { id: "2", data: { id: "e-2", place: "Milk Club", date: "2030-04-04", name: "Festival de abril" } },
    ]);
    if (url.pathname !== "/rest/v1/personal_fees") return route.abort();
    if (request.headers().authorization !== "Bearer " + session.access_token) {
      return route.fulfill({ status: 401, headers, json: { message: "Invalid session" } });
    }
    if (method === "GET") {
      assert.equal(url.searchParams.get("owner_id"), "eq." + session.user.id);
      const house = url.searchParams.get("house");
      return respond([...fees.values()].filter(fee => !house || house === "eq." + fee.house));
    }
    if (rejectNext) {
      rejectNext = false;
      return route.fulfill({ status: 403, headers, json: { message: "permission denied for table personal_fees" } });
    }
    const body = request.postDataJSON();
    const payload = Array.isArray(body) ? body[0] : body;
    async function confirmed(fee) {
      const sender = request.frame().page();
      const change = { POST: "INSERT", PATCH: "UPDATE", DELETE: "DELETE" }[method];
      await respond([fee]);
      for (const other of devices) {
        if (other !== sender) await other.evaluate(type => window.receiveFeeChange(type), change);
      }
    }
    if (method === "POST") {
      assert.equal(payload.owner_id, session.user.id);
      const fee = { id: crypto.randomUUID(), owner_id: session.user.id, revision: crypto.randomUUID(), ...payload };
      fees.set(fee.id, fee);
      return confirmed(fee);
    }
    assert.equal(url.searchParams.get("owner_id"), "eq." + session.user.id);
    const fee = fees.get(url.searchParams.get("id")?.replace(/^eq\./, ""));
    const revision = url.searchParams.get("revision");
    if (!fee || revision !== "eq." + fee.revision) return respond([]);
    if (method === "PATCH") Object.assign(fee, payload);
    else if (method === "DELETE") fees.delete(fee.id);
    else return route.abort();
    return confirmed(fee);
  }

  async function device(width) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: "produz-supabase-session", value: JSON.stringify(session) },
      ] }] },
    });
    await context.routeWebSocket("**/*", socket => socket.close());
    await context.route("**/*", handleRequest);
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(origin);
    await page.locator("[data-nav=fees]:visible").click();
    await page.waitForURL(origin + "/#caches");
    devices.push(page);
    return page;
  }

  async function checkWidth(page) {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 1, "Horizontal overflow at " + page.viewportSize().width + "px");
  }

  const page = await device(320);
  const house = name => page.locator('[data-fee-house="' + name + '"]:visible');
  const action = name => page.locator('[data-fee-action="' + name + '"]:visible');
  const field = name => page.locator('#feeForm [name="' + name + '"]');
  const save = page.locator('#feeForm [type="submit"]');
  const dialog = page.locator("#feeDialog");
  const p12 = "P12 Jurerê";
  const milk = "Milk Club";
  const date = "2030-02-23";

  await house(p12).click();
  await action("add").click();
  assert.equal(await field("house").inputValue(), p12);
  await field("description").fill("Produção na piscina");
  await field("fee_date").fill(date);
  await field("amount").fill("-3");
  await save.click();
  assert.equal(writes.length, 0);
  assert.ok(await dialog.locator("[role=alert]").isVisible());
  await field("amount").fill("1.250,50");
  assert.equal(await dialog.locator("[role=alert]").isVisible(), false);
  const rejected = page.waitForResponse(response => response.status() === 403);
  await save.click();
  await rejected;
  assert.equal(fees.size, 0);
  assert.ok(await dialog.isVisible());
  assert.equal(await field("description").inputValue(), "Produção na piscina");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("Produção na piscina", { exact: true }).waitFor();
  const first = [...fees.values()][0];
  assert.equal(first.amount_cents, 125050);
  assert.equal(first.house, p12);
  assert.equal(first.received, false);
  assert.equal(first.fee_date, date);
  assert.match(await page.locator("#content").innerText(), /1\.250,50/);
  await checkWidth(page);
  const toggled = page.waitForResponse(response => response.request().method() === "PATCH");
  await action("toggle").click();
  await toggled;
  assert.equal(first.received, true);
  const summary = page.locator(".fee-summary strong");
  const totals = async () => (await summary.allTextContents()).map(text => text.replace(/\s/g, ""));
  await summary.nth(1).filter({ hasText: /1\.250,50/ }).waitFor();
  assert.deepEqual(await totals(), ["R$1.250,50", "R$1.250,50", "R$0,00"]);

  await house(milk).click();
  await page.getByText("Produção na piscina", { exact: true }).waitFor({ state: "hidden" });
  const desktop = await device(1280);
  await desktop.locator('[data-fee-house="Milk Club"]:visible').click();
  await desktop.getByText("Produção na piscina", { exact: true }).waitFor({ state: "hidden" });
  await desktop.locator('[data-fee-action="add"]:visible').waitFor();
  await action("add").click();
  assert.equal(await field("house").inputValue(), milk);
  await field("description").fill("Produção no clube");
  await field("fee_date").fill(date);
  await field("amount").fill("800");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await page.getByText("Produção no clube", { exact: true }).waitFor();
  const remoteRow = desktop.getByText("Produção no clube", { exact: true });
  await remoteRow.waitFor();
  await checkWidth(desktop);
  assert.equal(fees.size, 2);
  // Snapshot an older revision on desktop, then save a new price on mobile.
  await desktop.locator('[data-fee-action="edit"]:visible').click();
  const draft = desktop.locator('#feeForm [name="amount"]');
  await draft.fill("999,00");
  const originalDraft = await draft.inputValue();
  await action("edit").click();
  await field("amount").fill("915,75");
  const updated = desktop.waitForResponse(response =>
    response.request().method() === "GET" && response.url().includes("/rest/v1/personal_fees"));
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  await updated;
  assert.equal(await draft.inputValue(), originalDraft);
  await desktop.locator('#feeForm [type="submit"]').click();
  await desktop.locator("#feeDialog").getByText(/mudou|alterad|atualizad|modificad|outro dispositivo/i).first().waitFor();
  assert.equal([...fees.values()].find(fee => fee.house === milk).amount_cents, 91575);
  await desktop.keyboard.press("Escape");
  await desktop.locator("#feeDialog").waitFor({ state: "hidden" });
  await desktop.locator("#content").filter({ hasText: /915,75/ }).waitFor();

  await page.reload();
  await house(milk).click();
  await page.getByText("Produção no clube", { exact: true }).waitFor();
  assert.match(await page.locator("#content").innerText(), /915,75/);
  await action("delete").click();
  await action("confirm-delete").waitFor();
  assert.equal(fees.size, 2);
  await action("confirm-delete").click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator("#feeLedger").getByText("Produção no clube", { exact: true }).waitFor({ state: "hidden" });
  await remoteRow.waitFor({ state: "hidden" });
  await house(p12).click();
  await page.getByText("Produção na piscina", { exact: true }).waitFor();
  assert.deepEqual([...fees.values()], [first]);
  assert.deepEqual(writes, ["POST", "POST", "PATCH", "POST", "PATCH", "PATCH", "DELETE"]
    .map(method => ["/rest/v1/personal_fees", method]));

  await action("add").click();
  const source = field("source");
  await field("house").selectOption(milk);
  await source.selectOption({ index: 1 });
  assert.equal(await field("description").inputValue(), "Festival de abril");
  await field("house").selectOption(p12);
  assert.equal(await field("description").inputValue(), "");
  assert.equal(await source.locator("option").count(), 2);
  await source.selectOption({ index: 1 });
  assert.equal(await field("description").inputValue(), "Festival de março");
  assert.equal(await field("fee_date").inputValue(), "2030-03-20");
  await field("amount").fill("R$ 12,50");
  await save.click();
  await dialog.waitFor({ state: "hidden" });
  assert.deepEqual(await totals(), ["R$1.263,00", "R$1.250,50", "R$12,50"]);
  await page.locator("#feeMonth").selectOption("2030-03");
  assert.deepEqual(await totals(), ["R$12,50", "R$0,00", "R$12,50"]);
  await house(milk).click();
  assert.deepEqual(await totals(), ["R$0,00", "R$0,00", "R$0,00"]);
  assert.deepEqual(writes.at(-1), ["/rest/v1/personal_fees", "POST"]);
  await page.locator("[data-nav=events]:visible").click();
  await page.locator("#event-list").waitFor();
  assert.equal(await page.locator("#feeLedger").count(), 0);
  assert.doesNotMatch(await page.locator("#content").innerText(), /1\.250,50|12,50/);
  assert.deepEqual(errors, []);
});
