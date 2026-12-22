(function () {
  "use strict";

  // A fonte do item é parte de sua identidade: o mesmo modelo pode vir da casa e da WorkDJ.
  const prices = new Map([
    ["CDJ 3000", 60000],
    ["DJM-A9", 60000],
    ["DJM-V10", 60000],
    ["RMX-1000", 30000],
    ["CDJ 3000x", 80000],
    ["RMX-IGNITE", 40000],
    ["Tocadiscos", 30000],
  ]);
  const kitName = "KIT PADRÃO COTEMPO";

  function rental(name, quantity) {
    const unitCents = prices.get(name);
    return { name, quantity, unitCents, subtotalCents: unitCents == null ? null : unitCents * quantity };
  }

  function summarize(items) {
    const rentals = [];
    const house = [];
    let totalCents = 0;
    let pending = false;
    for (const item of items) {
      if (item.source !== "WorkDJ") {
        house.push(item);
        continue;
      }
      const line = rental(item.name, item.quantity);
      rentals.push(line);
      if (line.subtotalCents == null) pending = true;
      else totalCents += line.subtotalCents;
    }
    return { rentals, house, totalCents, pending };
  }

  function rider(record, amount) {
    const { rentals, house, totalCents, pending } = summarize(record.setup);
    const date = record.date.split("-").reverse().join("/");
    const venue = record.place === "P12 Jurerê" ? "P12" : record.place;
    const artists = (record.line || []).filter(item => item[3]).map(item => item[0]).join(" + ");
    const sections = ["*" + date + " - " + venue + " - " + (artists || record.name) + "*"];
    const rows = house.map(item => item.quantity + " " + item.name + " - casa");
    if (rentals.length) {
      for (const line of rentals) {
        const price = line.subtotalCents == null ? "A definir" : amount(line.subtotalCents);
        rows.push(line.quantity + " " + line.name + " - " + price);
      }
      rows.push("*" + (pending ? "Subtotal" : "Total") + " WorkDJ: " + amount(totalCents) + "*");
    }
    if (rows.length) sections.push(rows.join("\n"));
    if (record.cotempoAreas.length) {
      sections.push("*" + kitName + ":* " + record.cotempoAreas.join(" + ").toUpperCase());
    }
    return sections.join("\n\n").replace(/\u00a0/g, " ");
  }

  window.ProduzSetup = { names: Array.from(prices.keys()), kitName, rental, summarize, rider };
})();
