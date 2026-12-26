// Run with Node 22+, Playwright and Chrome: node --test tests/events-sync.test.cjs
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { chromium } = require("playwright");

const origin = "https://produz.test";
const user = { id: "f6240bd9-b943-4c24-91ae-9ab1d916f31f", email: "producer@example.test" };
const session = {
  user, access_token: "fake-access", refresh_token: "fake-refresh",
  expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: "bearer",
};
const oldEvents = JSON.stringify([{ id: "old", name: "Evento local removido" }]);

// The real SDK handles login sessions and REST. Feed database notifications
// into the subscribed pages without connecting to an actual database.
function replaceRealtime() {
  const { createClient } = window.supabase;
  window.supabase = { createClient(...args) {
    const client = createClient(...args);
    client.channel = () => ({
      on(type, filter, fn) {
        if (type === "postgres_changes" && filter.table === "events" && filter.schema === "public" && filter.event === "*") {
          window.receiveChange = fn;
        }
        return this;
      },
      subscribe(fn) {
        queueMicrotask(() => fn("SUBSCRIBED"));
        return this;
      },
    });
    client.removeChannel = () => { window.receiveChange = null; };
    return client;
  }};
}

test("Somente o banco salva eventos e as alterações chegam ao outro dispositivo", { timeout: 40000 }, async (t) => {
  const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome" });
  t.after(() => browser.close());
  const pages = [];
  const errors = [];
  const writes = [];
  const received = Promise.withResolvers();
  const respond = Promise.withResolvers();
  let rows = [];
  let rejectNext = true;

  async function handleEvents(route) {
    const request = route.request();
    const method = request.method();
    const headers = { "access-control-allow-origin": "*" };
    if (request.headers().authorization !== "Bearer " + session.access_token) {
      return route.fulfill({ status: 401, headers, json: { message: "Invalid session" } });
    }
    if (method !== "GET") {
      writes.push(method);
      if (rejectNext) {
        rejectNext = false;
        return route.fulfill({ status: 403, headers, json: { message: "permission denied for table events" } });
      }
    }
    const body = request.postDataJSON();
    const row = Array.isArray(body) ? body[0] : body;
    if (method === "POST") {
      received.resolve();
      await respond.promise;
      rows.push({ id: crypto.randomUUID(), ...row });
    }
    if (method === "PATCH" || method === "DELETE") {
      const filters = new URL(request.url()).searchParams;
      if (!rows.length || filters.get("id") !== "eq." + rows[0].id ||
          filters.get("data->>revision") !== "eq." + rows[0].data.revision) {
        return route.fulfill({ headers, json: [] });
      }
    }
    if (method === "PATCH") rows[0] = { ...rows[0], ...row };
    const result = rows;
    if (method === "DELETE") rows = [];
    await route.fulfill({ headers, json: result });
    if (method !== "GET") {
      await Promise.all(pages.map(page => page.evaluate(() => window.receiveChange?.())));
    }
  }

  async function device(width) {
    const context = await browser.newContext({
      viewport: { width, height: 850 },
      storageState: { cookies: [], origins: [{ origin, localStorage: [
        { name: "produz-supabase-session", value: JSON.stringify(session) },
        { name: "produz-events", value: oldEvents },
      ] }] },
    });
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === "/rest/v1/events") return handleEvents(route);
      if (url.origin !== origin) return route.abort();
      const file = url.pathname === "/" ? "/index.html" : url.pathname;
      if (!/^[\w./-]+\.(js|html|css)$/.test(file)) return route.fulfill({ status: 404 });
      const asset = path.join(__dirname, "../dist", file);
      if (file === "/vendor/supabase.js") {
        const sdk = await readFile(asset, "utf8");
        return route.fulfill({ contentType: "application/javascript", body: sdk + "\n;(" + replaceRealtime + ")();" });
      }
      return route.fulfill({ path: asset });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on("pageerror", (error) => errors.push(error.message));
    pages.push(page);
    await page.goto(origin);
    await page.locator("#event-list .empty").waitFor();
    return page;
  }

  const desktop = await device(1280);
  const mobile = await device(390);
  assert.deepEqual(writes, [], "An empty database must never cause an upload of old local events");
  await desktop.locator(".hero a").click();
  await desktop.locator("#name").fill("Festival de teste");
  await desktop.locator("#date").fill("24122030");
  await desktop.locator("#start").fill("1400");
  await desktop.locator("#end").fill("2200");
  await desktop.locator('[name="eventAreas"]').first().check();
  const submit = desktop.locator('#event-editor button[type="submit"]');
  await submit.click();
  await desktop.locator("#artist").fill("Artista de teste");
  await desktop.locator("#artistStart").fill("1500");
  await desktop.locator("#artistEnd").fill("1700");
  await desktop.locator("#artistHeadline").check();
  for (let i = 0; i < 2; i++) await submit.click();
  await desktop.locator("#globalLaserActive").check();
  assert.match(await desktop.locator("[data-global-laser-total]").innerText(), /1\.250,00/);
  await desktop.locator("#globalLaserMachines").fill("4");
  assert.match(await desktop.locator("[data-global-laser-total]").innerText(), /5\.000,00/);
  await submit.click();
  await desktop.locator('#house-0').fill("3");
  await desktop.locator('#rental-0').fill("2");
  await desktop.locator('[data-equipment="RMX-IGNITE"]').fill("1");
  const amount = /1\.600,00/;
  assert.match(await desktop.locator(".rental-total").innerText(), amount);
  await submit.click();
  await submit.click();
  await desktop.locator("#form-error").waitFor();
  assert.doesNotMatch(await desktop.locator("body").innerText(), /Supabase|permission denied/i);
  assert.match(await desktop.locator("#event-editor").innerText(), /Festival de teste/);
  assert.equal(rows.length, 0);

  await submit.click();
  await received.promise;
  assert.equal(new URL(desktop.url()).hash, "#novo");
  assert.equal(await mobile.locator(".event-card").count(), 0);
  respond.resolve();
  await desktop.locator('[data-action="delete-event"]').waitFor();
  await mobile.locator(".event-card").filter({ hasText: "Festival de teste" }).click();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].data.name, "Festival de teste");
  assert.match(await mobile.locator(".consolidated-final").innerText(), /5\.000,00/);
  await mobile.locator('[data-action="effects-schedule"]').click();
  assert.match(await mobile.locator("#effectsScheduleText").inputValue(), /LASER:\* ATIVADO - R\$\s5\.000,00/);
  await mobile.locator("#closeEffectsSchedule").click();
  await mobile.locator('[data-action="setup-rider"]').click();
  const rider = await mobile.locator("#effectsScheduleText").inputValue();
  assert.equal(rider, [
    "*24/12/2030 - P12 - Artista de teste*",
    "",
    "3 CDJ 3000 - casa",
    "2 CDJ 3000 - R$ 1.200,00",
    "1 RMX-IGNITE - R$ 400,00",
    "*Total WorkDJ: R$ 1.600,00*",
  ].join("\n"));
  await mobile.evaluate(() => {
    navigator.clipboard.writeText = async text => { window.copiedText = text; };
  });
  await mobile.locator("#copyEffectsSchedule").click();
  assert.equal(await mobile.evaluate(() => window.copiedText), rider);
  await mobile.locator("#closeEffectsSchedule").click();

  // A remote change while the user edits must not discard form inputs.
  await desktop.goto(origin + "/#evento/" + rows[0].data.id + "/setup/editar");
  await desktop.locator("#rental-0").fill("4");
  await mobile.locator('[data-room-action="add"]').click();
  await mobile.locator("#roomName").selectOption("Camarim 1");
  const sync = desktop.waitForResponse(r => r.url().includes("/rest/v1/events") && r.request().method() === "GET");
  await mobile.locator('#roomForm button[type="submit"]').click();
  await mobile.locator(".room-card").filter({ hasText: "Camarim 1" }).waitFor();
  await sync;
  assert.equal(await desktop.locator("#rental-0").inputValue(), "4");
  await submit.click();
  await desktop.locator("#form-error").filter({ hasText: "já mudou" }).waitFor();
  assert.equal(rows[0].data.setup.find(item => item.source === "WorkDJ").quantity, 2);
  await desktop.goto(origin + "/#evento/" + rows[0].data.id);
  await desktop.locator(".room-card").filter({ hasText: "Camarim 1" }).waitFor();
  assert.equal(rows[0].data.rooms.length, 1);
  await desktop.locator('[data-action="delete-event"]').click();
  await desktop.locator('[data-modal-action="confirm"]').click();
  for (const page of pages) {
    await page.locator("#event-list .empty").waitFor();
    await page.reload();
    await page.locator("#event-list .empty").waitFor();
    const local = await page.evaluate(() => localStorage.getItem("produz-events"));
    assert.ok(local === null || local === oldEvents, "The client must not cache event changes");
  }
  assert.deepEqual(rows, []);

  // An existing event can have several non-headline riders, even after midnight.
  // Load the fixture directly into the simulated API; generating text is read-only.
  const event = {
    id: "e-schedule", name: "Festival", date: "2030-12-24", place: "P12 Jurerê",
    start: "20:00", end: "04:00",
    line: [
      ["Principal", "23:00", "01:00", true],
      ["Encerramento", "01:00", "03:00", false],
      ["Sem efeitos", "21:00", "22:00", false],
      ["Abertura", "20:00", "21:00", false],
      ["Convidado", "22:00", "23:00", false],
    ],
    effectsByArtist: {
      0: { stadiumActive: true, stadiumExtra: 1 },
      1: { stadiumExtra: 2 },
      2: { co2Seconds: 60 },
      3: { co2Machines: 3, co2Seconds: 40, co2UnitCents: 10000 },
      4: { co2PistaMachines: 2, co2PistaUnitCents: 0 },
    },
    budget: { laserActive: true, laserMachines: 2, technicians: 1 },
  };
  rows = [{ id: crypto.randomUUID(), data: event }];
  await mobile.goto(origin + "/#evento/e-schedule/efeitos");
  await mobile.reload();
  await mobile.locator('[data-action="effects-schedule"]').click();
  const schedule = (await mobile.locator("#effectsScheduleText").inputValue()).replaceAll("\u00a0", " ");
  assert.equal(schedule, [
    "*24/12 – P12 Jurerê | PRINCIPAL*", "", "*EFEITOS ESPECIAIS*",
    "*Abertura*", "• 03 SIMULADORAS CO2 (PALCO)", "• 40 SEGUNDOS (45kg)", "",
    "*Convidado*", "• 02 SIMULADORAS CO2 (PISTA)", "• 60 SEGUNDOS (45kg)", "",
    "*Principal*", "• 02 STADIUM SHOTS c/ 4 MOMENTOS", "", "• 01 MOMENTO EXTRA DE PAPEL PICADO", "",
    "*Encerramento*", "• 02 MOMENTOS EXTRAS DE PAPEL PICADO", "",
    "*LASER:* ATIVADO - R$ 2.500,00", "*VALORES HEYZE:* R$ 2.980,00", "*Nº DE TÉCNICOS:* 1 - R$ 350,00",
  ].join("\n"));
  event.line[0][3] = false;
  await mobile.reload();
  await mobile.locator('[data-action="effects-schedule"]').click();
  const noHeadline = (await mobile.locator("#effectsScheduleText").inputValue()).replaceAll("\u00a0", " ");
  assert.equal(noHeadline, schedule.replace("| PRINCIPAL*", "| FESTIVAL*"));

  await t.test("O cronograma identifica os espaços na lista e os ocupantes nos horários", async () => {
    const data = {
      id: "e-rooms", name: "Murilo Huff + Jeninho", date: "2026-12-26", start: "13:00", end: "22:00",
      line: [
        ["Lelo Rosa", "13:00", "17:00", false, "a"],
        ["Tutu", "17:00", "18:30", false, "b"],
        ["Jeninho", "18:30", "20:00", true, "c"],
        ["Tedesco", "20:00", "20:30", false, "d"],
        ["Murilo Huff", "20:30", "22:00", true, "e"],
      ],
      rooms: [
        { name: "Camarim Principal", artistId: "e", kitchenTime: "17:00", observation: "Passagem de Som - 10h Sobe Café + Açúcar + Água" },
        { name: "Camarim 7", artistId: "c", kitchenTime: "15:00" },
        { name: "Camarim 1 e 2", artistId: "e", kitchenTime: "17:00", occupant: "Equipe" },
      ],
    };
    rows = [{ id: crypto.randomUUID(), data }];
    await mobile.goto(origin + "/#evento/e-rooms/camarins");
    await mobile.reload();
    await mobile.locator('[data-room-action="schedule"]').click();
    const message = await mobile.locator("#scheduleText").inputValue();
    assert.equal(message, [
      "*MURILO HUFF + JENINHO - 26/12/2026*", "", "*LINE:*",
      "13:00 - 17:00 LELO ROSA", "17:00 - 18:30 TUTU", "18:30 - 20:00 JENINHO",
      "20:00 - 20:30 TEDESCO", "20:30 - 22:00 MURILO HUFF",
      "", "Camarins:", "Camarim 7 - Jeninho", "Camarim Principal - Murilo Huff",
      "Camarim 1 e 2 - Equipe Murilo Huff",
      "", "Horários:", "*15h Cozinha sobe - Camarim Jeninho*", "16h30 Entrega camarins: Camarim Jeninho",
      "*17h Cozinha sobe - Camarim Murilo Huff, Equipe Murilo Huff*",
      "18h30 Entrega camarins: Camarim Murilo Huff, Equipe Murilo Huff",
      "", "Observações:", "Murilo Huff - Passagem de Som - 10h Sobe Café + Açúcar + Água",
    ].join("\n"));
  });
  assert.deepEqual(writes, ["POST", "POST", "PATCH", "PATCH", "DELETE"]);
  assert.deepEqual(errors, []);
});
