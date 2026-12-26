(function () {
  "use strict";

  const monthFormat = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const shortDate = date => date.split("-").reverse().join("/");
  const byDate = (a, b) => b.fee_date.localeCompare(a.fee_date) || a.id.localeCompare(b.id);
  const icon = path => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const editIcon = icon("M14 5l5 5M4 20l5-1 12-12-5-5L4 14z");
  const deleteIcon = icon("M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7");

  window.ProduzFees = function ({ content, locations, cloud, amount, todayInBrazil, escapeHTML, parseCents, getEvents }) {
    const dialog = document.getElementById("feeDialog");
    let view = null;

    function open(userId) {
      if (view?.userId === userId) return;
      view = { userId, house: locations[0], month: "", rows: null, version: 0, writing: false };
      content.innerHTML = `
        <section class="hero fee-hero">
          <div><span class="eyebrow">Controle pessoal</span>
            <h1 tabindex="-1">Meus cachês</h1>
            <p class="lede">Acompanhe seus recebimentos por casa e por mês.</p>
          </div>
          <button type="button" class="button primary" data-fee-action="add" disabled>
            ${icon("M12 5v14M5 12h14")} Novo cachê
          </button>
        </section>
        <div class="fee-filters">
          <div class="fee-houses" role="group" aria-label="Casa">
            ${locations.map(house => `<button type="button" data-fee-house="${escapeHTML(house)}"
              aria-pressed="${house === view.house}">${escapeHTML(house)}</button>`).join("")}
          </div>
          <select id="feeMonth" aria-label="Filtrar cachês por mês"><option value="">Todos os meses</option></select>
        </div>
        <div id="feeNotice" role="alert" hidden></div>
        <div id="feeLedger"><p class="muted" role="status">Carregando cachês…</p></div>`;
      view.unsubscribe = cloud.subscribe(refresh, "personal_fees");
      refresh();
    }

    function close() {
      if (!view) return;
      view.unsubscribe();
      view = null;
      dialog.close();
      dialog.replaceChildren();
    }

    function notice(text = "") {
      const box = content.querySelector("#feeNotice");
      box.hidden = !text;
      box.innerHTML = text ? `<span>${escapeHTML(text)}</span>
        <button class="text-button" type="button" data-fee-action="retry">Atualizar</button>` : "";
    }

    async function refresh() {
      const current = view;
      if (!current || current.writing) return;
      if (current.reading) {
        current.again = true;
        return;
      }
      current.reading = true;
      const version = current.version;
      try {
        const rows = await cloud.pullFees(current.userId);
        if (view !== current || current.version !== version) return;
        if (current.loadFailed) notice();
        current.loadFailed = false;
        if (JSON.stringify(current.rows) === JSON.stringify(rows)) return;
        current.rows = rows;
        render();
      } catch {
        if (view !== current || current.version !== version) return;
        if (!current.rows) content.querySelector("#feeLedger").replaceChildren();
        current.loadFailed = true;
        notice("Não foi possível atualizar os cachês. Confira a conexão.");
      } finally {
        current.reading = false;
        if (view === current && current.again) {
          current.again = false;
          refresh();
        }
      }
    }

    function rowHTML(fee) {
      const label = escapeHTML(fee.description);
      const toggle = fee.received ? "Marcar pendente" : "Marcar recebido";
      return `<li class="fee-row" data-fee-id="${escapeHTML(fee.id)}">
        <div class="fee-description">
          <time datetime="${escapeHTML(fee.fee_date)}">${escapeHTML(shortDate(fee.fee_date))}</time>
          <h3>${label}</h3>
        </div>
        <div class="fee-value">
          <strong>${amount(fee.amount_cents)}</strong>
          <span class="badge ${fee.received ? "finished" : "planned"}">${fee.received ? "Recebido" : "A receber"}</span>
        </div>
        <div class="fee-actions">
          <button type="button" class="button quiet" data-fee-action="toggle">${toggle}</button>
          <button type="button" class="button quiet icon-button" data-fee-action="edit"
            title="Editar cachê" aria-label="Editar cachê de ${label}">${editIcon}</button>
          <button type="button" class="button quiet icon-button" data-fee-action="delete"
            title="Excluir cachê" aria-label="Excluir cachê de ${label}">${deleteIcon}</button>
        </div>
      </li>`;
    }

    function render() {
      const { rows, house } = view;
      content.querySelector('[data-fee-action="add"]').disabled = !rows;
      for (const button of content.querySelectorAll("[data-fee-house]")) {
        button.setAttribute("aria-pressed", String(button.dataset.feeHouse === house));
      }
      if (!rows) return;
      const months = new Set(rows.map(fee => fee.fee_date.slice(0, 7)));
      // Keep the chosen period even if its last entry was deleted elsewhere.
      if (view.month) months.add(view.month);
      const select = content.querySelector("#feeMonth");
      select.replaceChildren(new Option("Todos os meses", ""));
      for (const month of [...months].sort().reverse()) {
        const label = monthFormat.format(new Date(month + "-01T12:00:00Z"));
        select.add(new Option(label[0].toUpperCase() + label.slice(1), month));
      }
      select.value = view.month;
      const items = rows.filter(fee => fee.house === house && fee.fee_date.startsWith(view.month));
      let total = 0, received = 0;
      for (const fee of items) {
        total += fee.amount_cents;
        if (fee.received) received += fee.amount_cents;
      }
      content.querySelector("#feeLedger").innerHTML = `
        <section class="fee-summary" aria-label="Resumo de ${escapeHTML(house)}" aria-live="polite">
          <div class="fee-total"><span>Total de cachês</span><strong>${amount(total)}</strong></div>
          <div><span>Recebido</span><strong>${amount(received)}</strong></div>
          <div><span>A receber</span><strong>${amount(total - received)}</strong></div>
        </section>
        <section class="panel fee-list">
          <div class="panel-heading">
            <h2>${escapeHTML(house)}</h2>
            <span class="muted">${items.length} ${items.length === 1 ? "lançamento" : "lançamentos"}</span>
          </div>
          ${items.length ? `<ul>${items.map(rowHTML).join("")}</ul>` :
            `<div class="fee-empty">${icon("M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 5h3")}
              <h3>${view.month ? "Nenhum cachê neste mês" : "Nenhum cachê registrado"}</h3>
              <p class="muted">${view.month ? "Escolha outro mês ou registre um cachê." : "Use “Novo cachê” para registrar o primeiro valor desta casa."}</p>
            </div>`}
        </section>`;
    }

    function showDialog(fee, deleting = false) {
      const title = deleting ? "Excluir cachê?" : fee ? "Editar cachê" : "Novo cachê";
      const today = todayInBrazil();
      const draft = fee || {
        id: crypto.randomUUID(), house: view.house,
        fee_date: view.month && !today.startsWith(view.month) ? view.month + "-01" : today,
      };
      dialog.innerHTML = `
        <form id="feeForm" class="room-form" autocomplete="off">
          <header class="room-dialog-head">
            <div><h2 id="feeTitle">${title}</h2><p role="alert" hidden></p></div>
            <button type="button" class="button icon-button" data-close aria-label="Fechar">×</button>
          </header>
          <div class="room-dialog-body">
            ${deleting ? `
              <p class="fee-confirm"><strong>${escapeHTML(fee.description)}</strong><br>
                ${escapeHTML(fee.house)} · ${escapeHTML(shortDate(fee.fee_date))} · ${amount(fee.amount_cents)}</p>
              <p>Isso apaga apenas este cachê em todos os seus dispositivos. O evento continua na agenda.</p>` : `
              <label class="field">Casa
                <select name="house" required>${locations.map(house =>
                  `<option ${house === draft.house ? "selected" : ""}>${escapeHTML(house)}</option>`).join("")}</select>
              </label>
              <label class="field" hidden>Usar evento da agenda (opcional)
                <select name="source"></select>
              </label>
              <label class="field">Evento ou descrição
                <input name="description" required maxlength="160" value="${escapeHTML(draft.description)}"
                  placeholder="Nome do evento ou serviço">
              </label>
              <div class="field-grid">
                <label class="field">Data
                  <input type="date" name="fee_date" required max="9999-12-31" value="${escapeHTML(draft.fee_date)}">
                </label>
                <label class="field">Valor do cachê (R$)
                  <input name="amount" required inputmode="decimal" maxlength="22" placeholder="0,00"
                    value="${fee ? (fee.amount_cents / 100).toFixed(2).replace(".", ",") : ""}">
                </label>
              </div>
              <label class="check-option">
                <input type="checkbox" name="received" ${draft.received ? "checked" : ""}> Já recebi este cachê
              </label>`}
          </div>
          <footer class="room-dialog-foot">
            <button type="button" class="button secondary" data-close ${deleting ? "autofocus" : ""}>Cancelar</button>
            ${deleting
              ? '<button type="submit" class="button danger" data-fee-action="confirm-delete">Excluir cachê</button>'
              : '<button type="submit" class="button primary">Salvar cachê</button>'}
          </footer>
        </form>`;
      const form = dialog.querySelector("form");
      const fields = form.elements;
      if (!fee) {
        // Only copy visible agenda data. Fees remain independent of the event.
        let copied;
        function resetCopy() {
          if (!copied) return;
          if (fields.description.value === copied.description) fields.description.value = "";
          if (fields.fee_date.value === copied.date) fields.fee_date.value = draft.fee_date;
          copied = null;
        }
        const populate = () => {
          resetCopy();
          const events = getEvents().filter(event => event.place === fields.house.value)
            .sort((a, b) => b.date.localeCompare(a.date));
          fields.source.closest("label").hidden = !events.length;
          fields.source.replaceChildren(new Option("Preencher manualmente", ""));
          events.forEach((event, i) => fields.source.add(new Option(shortDate(event.date) + " · " + event.name, i)));
          fields.source.onchange = () => {
            const event = events[fields.source.value];
            if (!event) return resetCopy();
            fields.description.value = event.name.slice(0, 160);
            fields.fee_date.value = event.date;
            copied = { description: fields.description.value, date: fields.fee_date.value };
          };
        };
        fields.house.onchange = populate;
        populate();
      }
      form.oninput = () => dialogError("");
      form.onsubmit = event => {
        event.preventDefault();
        if (deleting) return write(draft, null);
        const description = fields.description.value.trim();
        const cents = parseCents(fields.amount.value.trim().replace(/^R\$\s*/i, ""), 99999999999);
        if (!description || !cents) {
          dialogError(!description ? "Informe o evento ou uma descrição." : "Informe um valor positivo, como 1.250,50.");
          (!description ? fields.description : fields.amount).focus();
          return;
        }
        write(draft, {
          description, house: fields.house.value, fee_date: fields.fee_date.value,
          amount_cents: cents, received: fields.received.checked,
        });
      };
      dialog.showModal();
    }

    function dialogError(text) {
      const error = dialog.querySelector('[role="alert"]');
      error.textContent = text;
      error.hidden = !text;
    }

    async function write(fee, values) {
      const current = view;
      if (current.writing) return;
      current.writing = true;
      current.version++;
      notice();
      const modal = dialog.open;
      if (modal) dialogError("");
      const controls = (modal ? dialog : content).querySelectorAll("button,input,select");
      controls.forEach(control => control.disabled = true);
      try {
        const saved = await cloud.writeFee(current.userId, fee, values);
        if (view !== current) return;
        current.rows = current.rows.filter(row => row.id !== saved.id);
        if (values) {
          current.rows.push(saved);
          current.rows.sort(byDate);
          current.house = saved.house;
          if (current.month) current.month = saved.fee_date.slice(0, 7);
        }
        if (modal) dialog.close();
        render();
      } catch (error) {
        if (view !== current) return;
        const conflict = error.message === "conflict" || error.code === "23505";
        const message = conflict
          ? "Este cachê foi alterado, salvo ou excluído em outra sessão. Feche a janela e confira a lista atualizada."
          : "Não foi possível confirmar a alteração. Confira a conexão e tente novamente.";
        if (modal) {
          dialogError(message);
          if (conflict) dialog.querySelector("form").oninput = null;
        } else notice(conflict ? "O cachê mudou em outro dispositivo. Confira a lista atualizada." : message);
      } finally {
        current.writing = false;
        controls.forEach(control => control.disabled = false);
        if (view === current) refresh();
      }
    }

    dialog.addEventListener("click", event => {
      if (event.target.closest("[data-close]") && !view?.writing) dialog.close();
    });
    dialog.addEventListener("cancel", event => {
      if (view?.writing) event.preventDefault();
    });
    dialog.addEventListener("close", () => {
      if (!dialog.open) dialog.replaceChildren();
    });
    content.addEventListener("change", event => {
      if (!view || event.target.id !== "feeMonth") return;
      view.month = event.target.value;
      render();
    });
    content.addEventListener("click", event => {
      const button = event.target.closest("[data-fee-house], [data-fee-action]");
      if (!view || !button || view.writing) return;
      if (button.dataset.feeHouse) {
        view.house = button.dataset.feeHouse;
        render();
        return;
      }
      const action = button.dataset.feeAction;
      if (action === "retry") {
        notice();
        return refresh();
      }
      if (action === "add") return showDialog();
      const id = button.closest("[data-fee-id]")?.dataset.feeId;
      const fee = view.rows?.find(item => item.id === id);
      if (!fee) return;
      if (action === "toggle") write(fee, { received: !fee.received });
      else showDialog(fee, action === "delete");
    });
    for (const type of ["focus", "online", "pageshow"]) window.addEventListener(type, refresh);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") refresh();
    });
    return { open, close };
  };
})();
