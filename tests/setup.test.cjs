const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const window = {};
vm.runInNewContext(fs.readFileSync(require.resolve("../dist/setup.js"), "utf8"), { window });
const setup = window.ProduzSetup;
const rental = (name, quantity) => ({ name, quantity, source: "WorkDJ" });
const house = { name: "CDJ 3000", quantity: 3, source: "Equipamento da Casa" };
const event = {
  name: "Festa", date: "2026-12-27", start: "21:00", end: "02:00",
  place: "P12 Jurerê", eventAreas: ["Palco"], cotempoAreas: ["Piscina", "Palco"],
};
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const amount = (cents) => brl.format(cents / 100).replace(/\s/g, " ");

test("calculates WorkDJ line prices and excludes identical house models", () => {
  const prices = [600, 600, 600, 300, 800, 400, 300];
  const items = setup.names.map((name) => rental(name, 2));
  const { rentals, totalCents, pending } = setup.summarize([...items, house]);
  assert.deepEqual(Array.from(rentals, (item) => item.subtotalCents), prices.map((price) => price * 200));
  assert.equal(totalCents, 720000);
  assert.equal(pending, false);
  assert.equal(setup.summarize([house]).totalCents, 0);
});

test("rider highlights WorkDJ, keeps house and kit separate, and marks overnight events", () => {
  const items = [house, rental("CDJ 3000", 2), rental("RMX-IGNITE", 1)];
  const text = setup.rider({ ...event, setup: items }, amount);
  assert.match(text, /27\/12\/2026 – P12 Jurerê · Palco\n21:00 às 02:00 \(\+1 dia\)/);
  assert.ok(text.includes("*A LOCAR — WORKDJ*\n• *02 × CDJ 3000 — R$ 1.200,00*"));
  assert.ok(text.includes("*Total WorkDJ — R$ 1.600,00*"));
  assert.ok(text.includes("Equipamento da casa (sem locação)\n• 03 × CDJ 3000"));
  assert.ok(text.endsWith("KIT PADRÃO COTEMPO\n• Piscina + Palco"));
});

test("a house-only rider has no rental amounts and missing prices are not treated as free rentals", () => {
  const text = setup.rider({ ...event, setup: [house], cotempoAreas: [] }, amount);
  assert.doesNotMatch(text, /A LOCAR|R\$|COTEMPO/);
  const unknown = setup.summarize([rental("Outro", 1)]);
  assert.equal(unknown.pending, true);
  assert.equal(unknown.rentals[0].subtotalCents, null);
});
