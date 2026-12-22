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

test("rider matches the supplier's WhatsApp format and preserves headline spelling", () => {
  const items = [rental("DJM-V10", 1), { ...house, quantity: 4 }, rental("RMX-1000", 1)];
  const line = [["Abertura", "15:00", "17:00", false], ["DubDogz", "17:00", "19:00", true], ["ETTA", "19:00", "21:00", true]];
  assert.equal(setup.rider({ ...event, line, setup: items }, amount), [
    "*27/12/2026 - P12 - DubDogz + ETTA*",
    "",
    "4 CDJ 3000 - casa",
    "1 DJM-V10 - R$ 600,00",
    "1 RMX-1000 - R$ 300,00",
    "*Total WorkDJ: R$ 900,00*",
    "",
    "*KIT PADRÃO COTEMPO:* PISCINA + PALCO",
  ].join("\n"));
});

test("kit alone uses the event name when there are no headlines", () => {
  const text = setup.rider({ ...event, place: "Milk Club", setup: [], cotempoAreas: ["Palco"] }, amount);
  assert.equal(text, "*27/12/2026 - Milk Club - Festa*\n\n*KIT PADRÃO COTEMPO:* PALCO");
});

test("a house-only rider has no rental amounts and missing prices are not treated as free rentals", () => {
  const text = setup.rider({ ...event, setup: [house], cotempoAreas: [] }, amount);
  assert.equal(text, "*27/12/2026 - P12 - Festa*\n\n3 CDJ 3000 - casa");
  const unknown = setup.summarize([rental("Outro", 1)]);
  assert.equal(unknown.pending, true);
  assert.equal(unknown.rentals[0].subtotalCents, null);
});
