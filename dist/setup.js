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
    const venue = [record.place, record.eventAreas.join(" + ")].filter(Boolean).join(" · ");
    const rows = ["*RIDER DE SETUP | " + record.name + "*", date + " – " + venue];
    if (record.start && record.end) {
      rows.push(record.start + " às " + record.end + (record.end < record.start ? " (+1 dia)" : ""));
    }
    const itemLabel = (item) => String(item.quantity).padStart(2, "0") + " × " + item.name;
    if (rentals.length) {
      rows.push("", "*A LOCAR — WORKDJ*");
      for (const line of rentals) {
        const price = line.subtotalCents == null ? "A definir" : amount(line.subtotalCents);
        rows.push("• *" + itemLabel(line) + " — " + price + "*");
      }
      rows.push("*" + (pending ? "Subtotal" : "Total") + " WorkDJ — " + amount(totalCents) + "*");
    } else {
      rows.push("", "Sem locação da WorkDJ.");
    }
    if (house.length) {
      rows.push("", "Equipamento da casa (sem locação)");
      for (const item of house) rows.push("• " + itemLabel(item));
    }
    if (record.cotempoAreas.length) rows.push("", kitName, "• " + record.cotempoAreas.join(" + "));
    return rows.join("\n");
  }

  window.ProduzSetup = { names: Array.from(prices.keys()), kitName, rental, summarize, rider };
})();
