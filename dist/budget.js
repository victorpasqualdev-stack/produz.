(function () {
  "use strict";

  const price = {
    stadium: 220000,
    extraConfetti: 16000,
    technician: 35000,
    laser: 125000,
  };
  const maxQuantity = 999;
  const maxSeconds = 86400;
  const maxUnitCents = 99999999;
  const moneyFormat = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

  function money(cents) {
    return moneyFormat.format(cents / 100);
  }

  function defaultBudget() {
    return {
      co2Machines: 0,
      co2Seconds: 60,
      co2UnitCents: null,
      co2PistaMachines: 0,
      co2PistaSeconds: 60,
      co2PistaUnitCents: null,
      stadiumPackages: 0,
      stadiumActive: false,
      stadiumExtra: 0,
      technicians: 0,
      laserActive: false,
      laserMachines: 1,
    };
  }

  function integer(value, min, max, fallback) {
    const numeric = typeof value === "string" && /^\d+$/.test(value)
      ? Number(value)
      : value;
    return Number.isSafeInteger(numeric) && numeric >= min && numeric <= max
      ? numeric
      : fallback;
  }

  function normalizeBudget(budget, legacyEffects) {
    if (!budget || typeof budget !== "object" || Array.isArray(budget)) {
      const defaults = defaultBudget();
      const effects = Array.isArray(legacyEffects) ? legacyEffects : [];

      for (const effect of effects) {
        if (typeof effect !== "string") continue;
        const label = effect.normalize("NFKD").toLowerCase();
        if (/co\s*2/.test(label)) defaults.co2Machines = 1;
        if (label.includes("stadium shot")) defaults.stadiumPackages = 1;
        if (label.includes("papel picado")) defaults.stadiumExtra = 1;
        if (label.includes("laser")) defaults.laserActive = true;
      }

      return defaults;
    }

    return {
      co2Machines: integer(budget.co2Machines, 0, maxQuantity, 0),
      co2Seconds: integer(budget.co2Seconds, 1, maxSeconds, 60),
      co2UnitCents: integer(budget.co2UnitCents, 0, maxUnitCents, null),
      co2PistaMachines: integer(budget.co2PistaMachines, 0, maxQuantity, 0),
      co2PistaSeconds: integer(budget.co2PistaSeconds, 1, maxSeconds, 60),
      co2PistaUnitCents: integer(budget.co2PistaUnitCents, 0, maxUnitCents, null),
      stadiumPackages: integer(budget.stadiumPackages, 0, maxQuantity, 0),
      stadiumActive: budget.stadiumActive === true || Number(budget.stadiumPackages) > 0,
      stadiumExtra: integer(budget.stadiumExtra ?? budget.extraConfetti, 0, maxQuantity, 0),
      technicians: integer(budget.technicians, 0, maxQuantity, 0),
      laserActive: budget.laserActive === true,
      laserMachines: integer(budget.laserMachines, 1, maxQuantity, 1),
    };
  }

  function calculateBudget(value) {
    const budget = normalizeBudget(value);
    const co2Cents = budget.co2Machines * (budget.co2UnitCents ?? 0);
    const co2PistaCents = budget.co2PistaMachines * (budget.co2PistaUnitCents ?? 0);
    const stadiumCents = budget.stadiumActive ? price.stadium : 0;
    const technicianCents = budget.technicians * price.technician;
    const laserCents = budget.laserActive ? budget.laserMachines * price.laser : 0;

    return {
      co2Cents,
      co2PistaCents,
      stadiumCents,
      extraConfettiCents: budget.stadiumExtra * price.extraConfetti,
      technicianCents,
      laserCents,
      subtotalCents: co2Cents + co2PistaCents + stadiumCents + budget.stadiumExtra * price.extraConfetti + budget.technicians * price.technician + laserCents,
      pendingCo2: (budget.co2Machines > 0 && budget.co2UnitCents === null) || (budget.co2PistaMachines > 0 && budget.co2PistaUnitCents === null),
    };
  }

  function parseUnitCents(value, max = maxUnitCents) {
    const raw = value.trim();
    if (!raw) return null;

    const ptBr = /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/;
    const decimalPoint = /^\d+\.\d{1,2}$/;
    if (!ptBr.test(raw) && !decimalPoint.test(raw)) return null;

    const normalized = ptBr.test(raw) ? raw.replace(/\./g, "").replace(",", ".") : raw;
    const [reais, fractional = ""] = normalized.split(".");
    const cents = Number(reais) * 100 + Number(fractional.padEnd(2, "0"));
    return integer(cents, 0, max, null);
  }

  function numberField(key, label, value, min = 0, max = maxQuantity, disabled = false) {
    const displayValue = disabled || value === 0 ? "" : value;
    return `<div class="budget-field">
      <label for="budget-${key}">${label}</label>
      <input id="budget-${key}" data-budget-field="${key}" type="number" inputmode="numeric" min="${min}" max="${max}" step="1" value="${displayValue}" ${disabled ? "disabled" : ""}>
    </div>`;
  }

  function totalMarkup(amounts) {
    return `<div class="budget-total-row">
      <span data-budget-total-label>${amounts.pendingCo2 ? "Subtotal com valores definidos" : "Total de efeitos e técnicos"}</span>
      <strong data-budget-total-value>${money(amounts.subtotalCents)}</strong>
    </div>
    <p class="budget-note" data-budget-pending ${amounts.pendingCo2 ? "" : "hidden"}>Valor das simuladoras de CO₂ pendente.</p>`;
  }

  function linePrice(key, label) {
    return `<span class="budget-line-price" data-budget-price="${key}">${label}</span>`;
  }

  function renderBudgetEditor(value) {
    const budget = normalizeBudget(value);
    const amounts = calculateBudget(budget);
    const unitPrice = budget.co2UnitCents === null
      ? ""
      : (budget.co2UnitCents / 100).toFixed(2).replace(".", ",");
    const pistaUnitPrice = budget.co2PistaUnitCents === null
      ? ""
      : (budget.co2PistaUnitCents / 100).toFixed(2).replace(".", ",");

    return `<div class="budget-editor">
      <section class="budget-card">
        <div class="budget-heading">
        <h3>Simuladora de CO₂ (PALCO)</h3>
          ${linePrice("co2", amounts.pendingCo2 ? "A definir" : money(amounts.co2Cents))}
        </div>
        <p class="budget-note">Você pode definir o valor por máquina depois.</p>
        <div class="budget-field-grid">
          ${numberField("co2Machines", "Máquinas", budget.co2Machines)}
          ${numberField("co2Seconds", "Segundos por máquina", budget.co2Seconds, 1, maxSeconds)}
          <div class="budget-field">
            <label for="budget-co2UnitCents">Valor por máquina (R$)</label>
            <input id="budget-co2UnitCents" data-budget-field="co2UnitCents" type="text" inputmode="decimal" placeholder="A definir" value="${unitPrice}">
          </div>
        </div>
      </section>
      <section class="budget-card">
        <div class="budget-heading"><h3>Simuladora de CO₂ (PISTA)</h3>
          ${linePrice("co2Pista", amounts.pendingCo2 ? "A definir" : money(amounts.co2PistaCents))}</div>
        <p class="budget-note">Mesma lógica do palco, com valor independente por máquina.</p>
        <div class="budget-field-grid">
          ${numberField("co2PistaMachines", "Máquinas", budget.co2PistaMachines)}
          ${numberField("co2PistaSeconds", "Segundos por máquina", budget.co2PistaSeconds, 1, maxSeconds)}
          <div class="budget-field"><label for="budget-co2PistaUnitCents">Valor por máquina (R$)</label>
            <input id="budget-co2PistaUnitCents" data-budget-field="co2PistaUnitCents" type="text" inputmode="decimal" placeholder="A definir" value="${pistaUnitPrice}"></div>
        </div>
      </section>
      <section class="budget-card">
        <div class="budget-heading">
          <h3>Stadium Shot + 4 momentos</h3>
          ${linePrice("stadium", money(amounts.stadiumCents))}
        </div>
        <p class="budget-note">${money(price.stadium)} fixos · 4 momentos inclusos</p>
        <div class="budget-field-grid">
          <label class="budget-toggle" for="budget-stadiumActive"><input id="budget-stadiumActive" data-budget-field="stadiumActive" type="checkbox" ${budget.stadiumActive ? "checked" : ""}><span>Ativar Stadium Shot</span></label>
        </div>
      </section>
      <section class="budget-card">
        <div class="budget-heading">
          <h3>Stadium Shot · momentos extras</h3>
          ${linePrice("extraConfetti", money(amounts.extraConfettiCents))}
        </div>
        <p class="budget-note">${money(price.extraConfetti)} por momento extra</p>
        <div class="budget-field-grid">
          ${numberField("stadiumExtra", "Momentos extras", budget.stadiumExtra)}
        </div>
      </section>
      <section class="budget-card">
        <div class="budget-heading">
          <h3>Técnicos</h3>
          ${linePrice("technician", money(amounts.technicianCents))}
        </div>
        <p class="budget-note">${money(price.technician)} por técnico</p>
        <div class="budget-field-grid">
          ${numberField("technicians", "Número de técnicos", budget.technicians)}
        </div>
      </section>
      <section class="budget-card">
        <div class="budget-heading">
          <h3>Laser</h3>
          ${linePrice("laser", money(amounts.laserCents))}
        </div>
        <p class="budget-note">${money(price.laser)} por máquina</p>
        <label class="budget-toggle" for="budget-laserActive">
          <input id="budget-laserActive" data-budget-field="laserActive" type="checkbox" ${budget.laserActive ? "checked" : ""}>
          <span>Ativar laser</span>
        </label>
        <div class="budget-field-grid" data-budget-laser ${budget.laserActive ? "" : "hidden"}>
          ${numberField("laserMachines", "Máquinas de laser", budget.laserMachines, 1, maxQuantity, !budget.laserActive)}
        </div>
      </section>
      <div class="budget-total" aria-live="polite">${totalMarkup(amounts)}</div>
    </div>`;
  }

  function readBudgetEditor(root) {
    const fields = {};
    for (const field of root.querySelectorAll("[data-budget-field]")) {
      fields[field.dataset.budgetField] = field.type === "checkbox" ? field.checked : field.value;
    }
    fields.co2UnitCents = parseUnitCents(fields.co2UnitCents ?? "");
    fields.co2PistaUnitCents = parseUnitCents(fields.co2PistaUnitCents ?? "");
    return normalizeBudget(fields);
  }

  function updateBudgetEditor(root) {
    const budget = readBudgetEditor(root);
    const amounts = calculateBudget(budget);
    const laserFields = root.querySelector("[data-budget-laser]");
    const laserMachines = root.querySelector('[data-budget-field="laserMachines"]');
    const stadiumExtra = root.querySelector('[data-budget-field="stadiumExtra"]');

    if (!laserFields || !laserMachines) return budget;

    laserFields.hidden = !budget.laserActive;
    laserMachines.disabled = !budget.laserActive;
    if (stadiumExtra) stadiumExtra.disabled = false;
    const labels = {
      co2: amounts.pendingCo2 ? "A definir" : money(amounts.co2Cents),
      co2Pista: amounts.pendingCo2 ? "A definir" : money(amounts.co2PistaCents),
      stadium: money(amounts.stadiumCents),
      extraConfetti: money(amounts.extraConfettiCents),
      technician: money(amounts.technicianCents),
      laser: money(amounts.laserCents),
    };

    for (const line of root.querySelectorAll("[data-budget-price]")) {
      if (line.textContent !== labels[line.dataset.budgetPrice]) {
        line.textContent = labels[line.dataset.budgetPrice];
      }
    }

    const totalLabel = root.querySelector("[data-budget-total-label]");
    const totalValue = root.querySelector("[data-budget-total-value]");
    const nextLabel = amounts.pendingCo2 ? "Subtotal com valores definidos" : "Total de efeitos e técnicos";
    const nextValue = money(amounts.subtotalCents);
    if (totalLabel.textContent !== nextLabel) totalLabel.textContent = nextLabel;
    if (totalValue.textContent !== nextValue) totalValue.textContent = nextValue;
    root.querySelector("[data-budget-pending]").hidden = !amounts.pendingCo2;
    root.querySelector('[data-budget-field="co2UnitCents"]').setCustomValidity("");
    root.querySelector('[data-budget-field="co2PistaUnitCents"]').setCustomValidity("");

    return budget;
  }

  function validateBudgetEditor(root) {
    updateBudgetEditor(root);
    for (const unit of root.querySelectorAll('[data-budget-field="co2UnitCents"], [data-budget-field="co2PistaUnitCents"]')) {
      if (unit.value.trim() && parseUnitCents(unit.value) === null) {
        unit.setCustomValidity("Informe um valor em reais com até duas casas decimais.");
      }
    }
    const fields = root.querySelectorAll("[data-budget-field]");
    return Array.from(fields).every((field) => field.reportValidity());
  }

  function summaryLine(label, quantity, value) {
    return `<div class="budget-summary-row">
      <div><strong>${label}</strong><span class="budget-note">${quantity}</span></div>
      <span class="budget-line-price">${value}</span>
    </div>`;
  }

  function renderBudgetSummary(value, options = {}) {
    const budget = normalizeBudget(value);
    const amounts = calculateBudget(budget);
    const rows = [];

    if (budget.co2Machines > 0) {
      const unit = amounts.pendingCo2 ? "" : ` · ${money(budget.co2UnitCents)} por máquina`;
      rows.push(summaryLine("Simuladoras de CO₂",
        `${budget.co2Machines} × ${budget.co2Seconds} s por máquina${unit}`,
        amounts.pendingCo2 ? "A definir" : money(amounts.co2Cents)));
    }
    if (budget.stadiumActive) {
      rows.push(summaryLine("Stadium Shot",
        `${money(price.stadium)} fixos · 4 momentos`,
        money(amounts.stadiumCents)));
    }
    if (budget.stadiumExtra > 0) {
      rows.push(summaryLine("Momentos extras de papel picado",
        `${budget.stadiumExtra} × ${money(price.extraConfetti)}`, money(amounts.extraConfettiCents)));
    }
    if (budget.co2PistaMachines > 0) {
      rows.push(summaryLine("Simuladora de CO₂ (PISTA)",
        `${budget.co2PistaMachines} × ${budget.co2PistaSeconds} s por máquina`, budget.co2PistaUnitCents === null ? "A definir" : money(amounts.co2PistaCents)));
    }
    if (budget.technicians > 0) {
      rows.push(summaryLine("Técnicos",
        `${budget.technicians} × ${money(price.technician)}`, money(amounts.technicianCents)));
    }
    if (budget.laserActive) {
      rows.push(summaryLine("Laser",
        `${budget.laserMachines} × ${money(price.laser)}`, money(amounts.laserCents)));
    }

    return `<div class="budget-summary">
      ${rows.length ? rows.join("") : '<p class="budget-note">Nenhum efeito ou técnico adicionado.</p>'}
      ${options.hideTotal ? "" : `<div class="budget-total">${totalMarkup(amounts)}</div>`}
    </div>`;
  }

  window.ProduzBudget = {
    parseUnitCents,
    laserUnitCents: price.laser,
    defaultBudget,
    normalizeBudget,
    calculateBudget,
    renderBudgetEditor,
    readBudgetEditor,
    updateBudgetEditor,
    validateBudgetEditor,
    renderBudgetSummary,
  };
}());
