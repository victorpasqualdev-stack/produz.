(function () {
  "use strict";

  const cloud = window.ProduzCloud;
  const budget = window.ProduzBudget;
  const content = document.getElementById("content");
  const toast = document.getElementById("toast");
  const authScreen = document.getElementById("authScreen");
  const loginForm = document.getElementById("loginForm");
  const loginError = document.getElementById("loginError");
  const appShell = document.querySelector(".app-shell");
  const mobileNav = document.querySelector(".mobile-nav");
  const confirmModal = document.getElementById("confirmModal");
  const eventSections = document.getElementById("eventSections");
  const mobileSections = document.getElementById("mobileSections");
  const sectionsDialog = document.getElementById("sectionsDialog");
  const sidebarSections = document.getElementById("sidebarSections");
  const mobileSectionsToggle = document.getElementById("mobileSectionsToggle");
  const leaveSection = document.getElementById("leaveSection");
  const effectsScheduleDialog = document.getElementById("effectsScheduleDialog");
  const effectsScheduleText = document.getElementById("effectsScheduleText");
  const effectsScheduleStatus = document.getElementById("effectsScheduleStatus");
  const locations = ["P12 Jurerê", "Milk Club"];
  const eventAreas = ["Piscina", "Palco"];
  const producers = ["Victor Pasqual", "Camila Spuldaro", "Camila Spuldaro & Victor Pasqual"];
  const statuses = ["Em planejamento", "Em produção", "Finalizado"];
  const steps = ["Evento", "Line-up", "Camarins", "Efeitos e técnicos", "Setup", "Revisão"];
  const roomStep = steps.indexOf("Camarins");
  const effectsStep = steps.indexOf("Efeitos e técnicos");
  const setupStep = steps.indexOf("Setup");
  const sections = [
    { slug: "", label: "Visão geral", icon: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" },
    { slug: "dados", label: "Dados do evento", step: 0, icon: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18M7 15h4" },
    { slug: "line-up", label: "Line-up", step: 1, icon: "M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11" },
    { slug: "camarins", label: "Camarins", step: roomStep, icon: "M3 21h18M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17m-5-9h1" },
    { slug: "efeitos", label: "Efeitos e técnicos", step: effectsStep, icon: "m10 4 2.3 6.7L19 13l-6.7 2.3L10 22l-2.3-6.7L1 13l6.7-2.3L10 4ZM19 2v6m-3-3h6" },
    { slug: "setup", label: "Setup", step: setupStep, icon: "M5 3v4m0 4v10M3 7h4v4H3zM12 3v11m0 4v3m-2-7h4v4h-4zM19 3v6m0 4v8m-2-12h4v4h-4z" },
    { slug: "comunicacao", label: "Comunicação", icon: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8m-8 4h5" },
  ];
  const setupBudget = window.ProduzSetup;
  const houseEquipment = ["CDJ 3000", "DJM-A9", "DJM-900nxs2"];
  const cotempoName = setupBudget.kitName;
  const monthNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let toastTimer;
  let locationFilter = "";
  let query = "";
  let eventScope = "";
  let wizard = null;
  let activeSection = sections[0];
  let pendingDelete = null;
  let connection = null;
  let records = [];
  const fees = window.ProduzFees({
    content, locations, cloud, amount, todayInBrazil, escapeHTML,
    parseCents: budget.parseUnitCents, getEvents: () => records,
  });
  const rooms = window.ProduzRooms({
    content, escapeHTML, orderedLine, timelinePosition, timeInMinutes, formatTimeInput, saveRooms, writeError,
    getRecord: (id) => wizard?.record || records.find((record) => record.id === id),
    editLine: (record) => {
      if (wizard) moveStep(1, false);
      else location.hash = eventHref(record, true) + "/line-up";
    },
  });
  function changeSession(userId) {
    if (userId && connection?.userId === userId) return;
    fees.close();
    connection?.unsubscribe();
    connection = null;
    records = [];
    wizard = pendingDelete = null;
    query = eventScope = locationFilter = "";
    document.querySelectorAll("dialog[open]").forEach(dialog => dialog.close());
    renderSections(null);
    content.replaceChildren();
    confirmModal.hidden = toast.hidden = true;
    authScreen.hidden = Boolean(userId);
    appShell.hidden = mobileNav.hidden = !userId;
    if (!userId) {
      document.title = "Entrar — Produz";
      return;
    }
    content.innerHTML = '<p class="muted" role="status">Carregando agenda…</p>';
    connection = { userId, loaded: false, version: 0, unsubscribe: cloud.subscribe(syncFromCloud) };
    syncFromCloud();
  }

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.hidden = true;
    const email = loginForm.elements.email.value.trim();
    const password = loginForm.elements.password.value;
    if (!email || !password) {
      loginError.textContent = "Informe seu e-mail e sua senha.";
      loginError.hidden = false;
      return;
    }
    const button = loginForm.querySelector("button[type=submit]");
    button.disabled = true;
    button.textContent = "Entrando...";
    try {
      await cloud.signIn(email, password);
      loginForm.reset();
    } catch (error) {
      loginError.textContent = error.status === 400
        ? "Confira o e-mail e a senha."
        : "Não foi possível entrar. Tente novamente.";
      loginError.hidden = false;
    } finally {
      button.disabled = false;
      button.textContent = "Entrar";
    }
  });

  document.addEventListener("click", async (event) => {
    if (!event.target.closest("[data-auth-action=logout]") || connection?.writing) return;
    try {
      await cloud.signOut();
      location.hash = "#eventos";
    } catch {
      showToast("Não foi possível sair da conta. Tente novamente.");
    }
  });

  function refreshView() {
    if (!connection?.loaded || wizard) return;
    if (document.querySelector("dialog[open]") || !confirmModal.hidden) {
      connection.deferred = true;
      return;
    }
    connection.deferred = false;
    const search = document.activeElement?.id === "event-search" && document.activeElement;
    renderRoute(false);
    if (search) {
      const input = document.getElementById("event-search");
      input?.focus({ preventScroll: true });
      input?.setSelectionRange(search.selectionStart, search.selectionEnd);
    }
  }

  async function syncFromCloud() {
    const session = connection;
    if (!session) return;
    if (session.reading || session.writing) {
      session.again = true;
      return;
    }
    const version = session.version;
    session.reading = true;
    session.again = false;
    try {
      const remote = await cloud.pull();
      if (session !== connection || version !== session.version) return;
      const next = remote.filter(item => !item.demo && !/^d[12]$/.test(item.id)).map(normalizeRecord);
      if (session.loaded && JSON.stringify(records) === JSON.stringify(next)) return;
      records = next;
      session.loaded = true;
      refreshView();
    } catch {
      if (session === connection && !session.loaded) {
        content.innerHTML = '<section class="empty"><h2>Não foi possível carregar a agenda.</h2>' +
          '<button class="button secondary" type="button" data-action="retry">Tentar novamente</button></section>';
      }
    } finally {
      session.reading = false;
      if (session === connection && session.again && !session.writing) syncFromCloud();
    }
  }

  document.addEventListener("close", () => {
    if (connection?.deferred) refreshView();
  }, true);
  window.addEventListener("focus", syncFromCloud);
  window.addEventListener("online", syncFromCloud);
  window.addEventListener("pageshow", syncFromCloud);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncFromCloud();
  });

  function newId() {
    return window.crypto?.randomUUID?.() || Date.now() + "-" + Math.random().toString(36).slice(2);
  }

  function escapeHTML(value) {
    const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return String(value ?? "").replace(/[&<>"']/g, (character) => entities[character]);
  }

  function searchable(value) {
    return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  }

  function isoDate(value) {
    if (typeof value !== "string") return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const match = searchable(value).match(/^(\d{1,2})\s+(?:de\s+)?([a-z]{3})[a-z.]*\s+(?:de\s+)?(\d{4})$/);
    if (!match) return "";
    const month = monthNames.indexOf(match[2]) + 1;
    if (!month) return "";
    return [match[3], String(month).padStart(2, "0"), match[1].padStart(2, "0")].join("-");
  }

  function displayDate(value) {
    const iso = isoDate(value);
    const date = new Date(iso + "T12:00:00Z");
    return iso && !Number.isNaN(date.getTime()) ? dateFormat.format(date) : (value || "Data a definir");
  }

  function dateFromInput(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
    if (digits.length !== 8) return "";
    return digits.slice(4, 8) + "-" + digits.slice(2, 4) + "-" + digits.slice(0, 2);
  }

  function formatDateInput(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
    return digits.length > 4 ? digits.slice(0, 2) + "/" + digits.slice(2, 4) + "/" + digits.slice(4) :
      digits.length > 2 ? digits.slice(0, 2) + "/" + digits.slice(2) : digits;
  }

  function formatTimeInput(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 4);
    return digits.length > 2 ? digits.slice(0, 2) + ":" + digits.slice(2) : digits;
  }

  function todayInBrazil() {
    const parts = new Intl.DateTimeFormat("en", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts();
    return ["year", "month", "day"].map((part) => parts.find((item) => item.type === part).value).join("-");
  }

  function normalizeEquipment(items) {
    const entries = new Map();
    for (const item of Array.isArray(items) ? items : []) {
      const match = typeof item === "string" && item.match(/^(.*?)\s*×\s*(\d+)$/);
      const name = String(match ? match[1] : (typeof item === "string" ? item : item?.name || "")).trim();
      const rawQuantity = Number(match ? match[2] : (typeof item === "string" ? 1 : item?.quantity));
      if (!name || !Number.isInteger(rawQuantity) || rawQuantity < 1) continue;
      const source = item && typeof item === "object" && item.source ? String(item.source) : "Equipamento da Casa";
      const key = searchable(source + name);
      const previous = entries.get(key);
      entries.set(key, { name: previous?.name || name, source: previous?.source || source, quantity: Math.min(999, rawQuantity + (previous?.quantity || 0)) });
    }
    return Array.from(entries.values());
  }

  function normalizeRecord(record) {
    const fx = Array.isArray(record.fx) ? record.fx.filter((item) => typeof item === "string") : [];
    const otherFx = Array.isArray(record.otherFx) ? record.otherFx : fx.filter((item) =>
      !/co\s*2|stadium shot|papel picado|laser/i.test(item.normalize("NFKD")));
    // The last field links reservations to a performance even after a rename or a line-up change.
    const line = Array.isArray(record.line) ? record.line.filter((item) =>
      Array.isArray(item) && item.length >= 3).map((item) =>
      [String(item[0]), String(item[1]), String(item[2]), item[3] === true, String(item[4] || newId())]) : [];
    return {
      id: String(record.id || ""),
      dbId: record.dbId,
      revision: record.revision,
      name: String(record.name || ""),
      date: isoDate(record.date) || String(record.date || ""),
      start: String(record.start || ""),
      end: String(record.end || ""),
      place: locations.includes(record.place) ? record.place : locations[0],
      eventAreas: Array.isArray(record.eventAreas) ? record.eventAreas.filter((area) => eventAreas.includes(area)) : [],
      producer: String(record.producer || ""),
      phone: String(record.phone || ""),
      group: String(record.group || ""),
      status: statuses.includes(record.status) ? record.status : statuses[0],
      line,
      rooms: rooms.normalize(record.rooms, line),
      otherFx: otherFx.filter((item) => typeof item === "string"),
      budget: budget.normalizeBudget(record.budget, fx),
      effectsByArtist: record.effectsByArtist && typeof record.effectsByArtist === "object" ? Object.fromEntries(
        Object.entries(record.effectsByArtist).map(([key, value]) => [key, budget.normalizeBudget(value)])
      ) : {},
      setup: normalizeEquipment(record.setup),
      cotempoAreas: eventAreas.filter((area) => Array.isArray(record.cotempoAreas) && record.cotempoAreas.includes(area)),
      demo: record.demo === true || /^d[12]$/.test(String(record.id)),
    };
  }

  function blankRecord() {
    return normalizeRecord({ place: locations[0], status: statuses[0], budget: budget.defaultBudget() });
  }

  function showToast(message) {
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3800);
  }

  function eventHref(record, edit = false) {
    return "#evento/" + encodeURIComponent(record.id) + (edit ? "/editar" : "");
  }

  function sectionHref(record, section) {
    return eventHref(record) + (section.slug ? "/" + section.slug : "");
  }

  function renderSections(record) {
    eventSections.hidden = true;
    sidebarSections.hidden = mobileSectionsToggle.hidden = !record;
    const menu = record ? '<div class="section-event"><small>Evento selecionado</small><strong>' +
      escapeHTML(record.name) + '</strong></div>' + sections.map((section) =>
      '<a class="nav-link" data-section="' + section.slug + '" href="' + escapeHTML(sectionHref(record, section)) + '"' +
      (section === activeSection ? ' aria-current="page"' : '') +
      '><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="' + section.icon + '"/></svg>' + section.label + '</a>').join("") : "";
    eventSections.innerHTML = mobileSections.innerHTML = menu;
  }

  function openSectionMenu() {
    sectionsDialog.showModal();
    sidebarSections.setAttribute("aria-expanded", "true");
    mobileSectionsToggle.setAttribute("aria-expanded", "true");
    mobileSections.querySelector('[aria-current="page"]')?.focus();
  }
  sidebarSections.addEventListener("click", openSectionMenu);
  mobileSectionsToggle.addEventListener("click", openSectionMenu);
  document.getElementById("closeSections").addEventListener("click", () => sectionsDialog.close());
  sectionsDialog.addEventListener("close", () => {
    sidebarSections.setAttribute("aria-expanded", "false");
    mobileSectionsToggle.setAttribute("aria-expanded", "false");
  });
  sectionsDialog.addEventListener("click", (event) => {
    if (event.target.closest("a") || (event.target === sectionsDialog && event.clientX > sectionsDialog.getBoundingClientRect().right)) {
      sectionsDialog.close();
    }
  });
  window.matchMedia?.("(min-width: 960px)").addEventListener?.("change", (event) => {
    if (event.matches && sectionsDialog.open) sectionsDialog.close();
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !wizard?.dirty || !wizard.record.id || link.hash === location.hash ||
      event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    leaveSection.dataset.destination = link.hash;
    leaveSection.showModal();
  });
  document.getElementById("keepEditing").addEventListener("click", () => leaveSection.close());
  document.getElementById("discardChanges").addEventListener("click", () => {
    leaveSection.close();
    location.hash = leaveSection.dataset.destination;
  });

  function renderRoute(focus = true) {
    rooms.close();
    if (effectsScheduleDialog.open) effectsScheduleDialog.close();
    if (sectionsDialog.open) sectionsDialog.close();
    if (leaveSection.open) leaveSection.close();
    confirmModal.hidden = true;
    pendingDelete = null;
    const hash = location.hash.slice(1);
    if (hash !== "caches") fees.close();
    const match = hash.match(/^evento\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/);
    let record;
    if (match) {
      try { record = records.find((item) => item.id === decodeURIComponent(match[1])); } catch {}
    }

    const fullEditor = record && match[2] === "editar" && (!match[3] || match[3] === "line-up");
    activeSection = sections.find((section) => section.slug === match?.[2]) || sections[0];
    const directEdit = record && match[3] === "editar" && activeSection.step !== undefined && activeSection.step !== roomStep;
    renderSections(record);
    if (hash === "novo" || fullEditor || directEdit) {
      if (wizard?.key !== hash) {
        wizard = {
          key: hash, step: directEdit ? activeSection.step : (match?.[3] === "line-up" ? 1 : 0),
          section: directEdit ? activeSection : null,
          record: record ? normalizeRecord(record) : blankRecord(), artistIndex: -1, effectArtistIndex: 0,
        };
      }
      renderEditor();
    } else {
      wizard = null;
      if (hash === "caches") fees.open(connection.userId);
      else if (record) renderDetails(record);
      else renderHome(Boolean(match));
    }

    for (const nav of document.querySelectorAll("[data-nav]")) {
      const active = !record && nav.dataset.nav === (wizard ? "new" : hash === "caches" ? "fees" : "events");
      nav.classList.toggle("active", active);
      if (active) nav.setAttribute("aria-current", "page");
      else nav.removeAttribute("aria-current");
    }
    document.title = record ? (fullEditor ? "Editar evento" : activeSection.label) + " · " + record.name + " — Produz" :
      (wizard ? "Novo evento — Produz" : hash === "caches" ? "Meus cachês — Produz" : "Produz — Produção de eventos");
    if (focus) focusHeading();
  }

  function focusHeading() {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    content.querySelector("h1")?.focus({ preventScroll: true });
  }

  function amount(cents) {
    return currency.format(cents / 100);
  }

  function eventBudget(record) {
    const values = Object.values(record.effectsByArtist || {});
    if (!values.length) return budget.calculateBudget(record.budget);
    const result = values.reduce((total, value) => {
      const next = budget.calculateBudget(value);
      total.subtotalCents += next.subtotalCents;
      total.pendingCo2 = total.pendingCo2 || next.pendingCo2;
      return total;
    }, { subtotalCents: 0, pendingCo2: false });
    const global = budget.calculateBudget(record.budget);
    result.subtotalCents += global.technicianCents + global.laserCents;
    return result;
  }

  function effectsScheduleMoney(cents) {
    return currency.format(cents / 100);
  }

  function effectsScheduleTextFor(record) {
    const dateParts = isoDate(record.date).split("-");
    const date = dateParts.length === 3 ? dateParts[2] + "/" + dateParts[1] : record.date;
    const headlines = record.line.filter(item => item[3]).map(item => item[0]).join(" + ");
    const title = (headlines || record.name).toUpperCase();
    const rows = ["*" + date + " – " + record.place + " | " + title + "*", "", "*EFEITOS ESPECIAIS*"];
    let heyzeCents = 0;
    // The schedule follows show times, but riders use the original line-up index.
    for (const { item, index } of orderedLine(record)) {
      const value = budget.normalizeBudget(record.effectsByArtist?.[index]);
      if (!value.co2Machines && !value.co2PistaMachines && !value.stadiumActive && !value.stadiumExtra) continue;
      const total = budget.calculateBudget(value);
      rows.push("*" + item[0] + "*");
      if (value.co2Machines > 0) {
        rows.push("• " + String(value.co2Machines).padStart(2, "0") + " SIMULADORAS CO2 (PALCO)");
        rows.push("• " + value.co2Seconds + " SEGUNDOS (45kg)");
        rows.push("");
      }
      if (value.co2PistaMachines > 0) {
        rows.push("• " + String(value.co2PistaMachines).padStart(2, "0") + " SIMULADORAS CO2 (PISTA)");
        rows.push("• " + value.co2PistaSeconds + " SEGUNDOS (45kg)");
        rows.push("");
      }
      if (value.stadiumActive) {
        rows.push("• 02 STADIUM SHOTS c/ 4 MOMENTOS");
        rows.push("");
      }
      if (value.stadiumExtra > 0) {
        const label = value.stadiumExtra === 1 ? "MOMENTO EXTRA" : "MOMENTOS EXTRAS";
        rows.push("• " + String(value.stadiumExtra).padStart(2, "0") + " " + label + " DE PAPEL PICADO");
        rows.push("");
      }
      heyzeCents += total.co2Cents + total.co2PistaCents + total.stadiumCents + total.extraConfettiCents;
    }
    const globalValue = budget.normalizeBudget(record.budget);
    const global = budget.calculateBudget(globalValue);
    rows.push("*LASER:* " + (globalValue.laserActive ? "ATIVADO - " + effectsScheduleMoney(global.laserCents) : "DESATIVADO"));
    rows.push("*VALORES HEYZE:* " + effectsScheduleMoney(heyzeCents));
    rows.push("*Nº DE TÉCNICOS:* " + globalValue.technicians + " - " + effectsScheduleMoney(global.technicianCents));
    return rows.join("\n");
  }

  function openProductionMessage(record, rider) {
    if (!record) return;
    const title = rider ? "Rider de setup" : "Cronograma de efeitos";
    document.getElementById("effectsScheduleTitle").textContent = title;
    document.getElementById("copyEffectsSchedule").textContent = rider ? "Copiar rider" : "Copiar cronograma";
    document.getElementById("closeEffectsSchedule").setAttribute("aria-label", rider ? "Fechar rider" : "Fechar cronograma");
    effectsScheduleText.setAttribute("aria-label", title);
    effectsScheduleText.value = rider ? setupBudget.rider(record, amount) : effectsScheduleTextFor(record);
    effectsScheduleStatus.textContent = "";
    effectsScheduleDialog.showModal();
    effectsScheduleText.scrollTop = 0;
  }

  document.getElementById("closeEffectsSchedule").addEventListener("click", () => effectsScheduleDialog.close());
  effectsScheduleText.addEventListener("input", () => { effectsScheduleStatus.textContent = ""; });
  document.getElementById("copyEffectsSchedule").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(effectsScheduleText.value);
    } catch {
      effectsScheduleText.focus();
      effectsScheduleText.select();
      try {
        if (!document.execCommand("copy")) throw new Error();
      } catch {
        effectsScheduleStatus.textContent = "Texto selecionado. Use a opção Copiar do seu dispositivo.";
        return;
      }
    }
    effectsScheduleStatus.textContent = "Mensagem copiada!";
  });

  function effectsScheduleButton() {
    return '<button type="button" class="button secondary" data-action="effects-schedule">Gerar cronograma</button>';
  }

  function statusBadge(record) {
    const statusClass = ["planned", "production", "finished"][statuses.indexOf(record.status)];
    return '<span class="badge ' + statusClass + '">' + escapeHTML(record.status) + "</span>";
  }

  function options(values, selected) {
    return values.map((value) => '<option' + (value === selected ? ' selected' : '') + '>' +
      escapeHTML(value) + '</option>').join("");
  }

  function dashboardMetric(label, value, glyph) {
    return '<div class="metric"><span class="metric-icon" aria-hidden="true">' + glyph +
      '</span><div><span class="metric-label">' + label +
      '</span><strong class="metric-value">' + value + '</strong></div></div>';
  }

  function upcoming(record, today = todayInBrazil()) {
    const overnight = record.end && record.start && record.end < record.start;
    const startsOn = isoDate(record.date);
    if (!startsOn || record.status === statuses[2]) return false;
    if (!overnight) return startsOn >= today;
    const endDay = new Date(startsOn + "T12:00:00Z");
    endDay.setUTCDate(endDay.getUTCDate() + 1);
    return !Number.isNaN(endDay.getTime()) && endDay.toISOString().slice(0, 10) >= today;
  }

  function renderHome(missingRecord) {
    const actual = records.filter((record) => !record.demo);
    const today = todayInBrazil();
    content.innerHTML = [
      '<section class="hero"><div><span class="eyebrow">Agenda de produção</span>',
      '<h1 tabindex="-1">Eventos</h1><p class="lede">Organize o line-up, os camarins, os custos e o setup de cada produção.</p></div>',
      '<a class="button primary" href="#novo"><span aria-hidden="true">＋</span> Novo evento</a></section>',
      '<div class="metrics">',
      dashboardMetric("Eventos cadastrados", actual.length, "▦"),
      dashboardMetric("Próximos eventos", actual.filter((record) => upcoming(record, today)).length, "◷"),
      dashboardMetric("Em produção", actual.filter((record) => record.status === statuses[1]).length, "◉"),
      '</div>',
      missingRecord ? '<p class="notice">Este evento não está mais disponível.</p>' : '',
      '<section aria-labelledby="agenda-heading"><div class="section-bar"><div class="section-copy">',
      '<h2 id="agenda-heading">Minha agenda</h2><p id="event-count" class="muted" aria-live="polite"></p></div>',
      '<div class="filters"><input class="search-field" type="search" id="event-search" aria-label="Buscar eventos" placeholder="Buscar evento…" value="' + escapeHTML(query) + '">',
      '<select id="event-location" aria-label="Filtrar por local"><option value="">Todos os locais</option>' + options(locations, locationFilter) + '</select>',
      '<select id="event-scope" aria-label="Filtrar por período"><option value="">Todos os eventos</option>' +
        '<option value="upcoming"' + (eventScope === "upcoming" ? " selected" : "") + '>Próximos</option>' +
        '<option value="finished"' + (eventScope === "finished" ? " selected" : "") + '>Finalizados</option></select></div></div>',
      '<div class="event-grid" id="event-list"></div></section>',
    ].join("");
    renderEventList();
  }

  function renderEventList() {
    const today = todayInBrazil();
    const term = searchable(query.trim());
    const filtered = records.filter((record) =>
      (!locationFilter || record.place === locationFilter) &&
      (!term || searchable([record.name, record.place, record.producer].join(" ")).includes(term)) &&
      (!eventScope || (eventScope === "upcoming" ? upcoming(record, today) : record.status === statuses[2])));
    filtered.sort((first, second) => Number(first.demo) - Number(second.demo) ||
      Number(upcoming(second, today)) - Number(upcoming(first, today)) ||
      (upcoming(first, today) ? 1 : -1) * (first.date + first.start).localeCompare(second.date + second.start));
    document.getElementById("event-count").textContent = filtered.length + (filtered.length === 1 ? " evento" : " eventos");
    document.getElementById("event-list").innerHTML = filtered.length
      ? filtered.map(eventCard).join("")
      : '<div class="empty"><h3>Nenhum evento encontrado</h3><p>' +
        (query || locationFilter || eventScope ? "Ajuste os filtros para ver mais eventos." : "Crie um novo evento para começar sua agenda.") + '</p></div>';
  }

  function timeRange(start, end) {
    return escapeHTML(start) + "–" + escapeHTML(end) + (end < start ? " (+1 dia)" : "");
  }

  function eventCard(record) {
    const total = eventBudget(record);
    const setup = setupBudget.summarize(record.setup);
    return '<a class="event-card" href="' + eventHref(record) + '">' +
      '<div class="event-card-top"><span class="event-date">' + escapeHTML(displayDate(record.date)) +
      '</span>' + statusBadge(record) + '</div><h3>' + escapeHTML(record.name) + '</h3>' +
      '<div class="event-meta"><span>' + escapeHTML(record.place) + '</span><span>' + timeRange(record.start, record.end) +
      '</span></div><div class="event-card-foot"><span>' +
      (record.demo ? "Evento de exemplo" : record.line.length + (record.line.length === 1 ? " atração" : " atrações")) +
      '</span><strong title="Efeitos, técnicos e WorkDJ">' + (total.pendingCo2 || setup.pending ? "Subtotal " : "") +
      amount(total.subtotalCents + setup.totalCents) + '</strong></div></a>';
  }

  function panel(title, body, extra = "") {
    return '<section class="panel"><div class="panel-heading"><h2>' + title + '</h2>' + extra + '</div>' + body + '</section>';
  }

  function infoList(rows) {
    return '<dl class="info-list">' + rows.map(([key, value]) =>
      '<div class="info-row"><dt>' + key + '</dt><dd>' + value + '</dd></div>').join("") + '</dl>';
  }

  function groupUrl(raw) {
    try {
      const url = new URL(raw);
      return url.origin === "https://chat.whatsapp.com" && !url.username && !url.password &&
        /^\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname) ? url.href : "";
    } catch {
      return "";
    }
  }

  function phoneNumber(raw) {
    const digits = raw.replace(/\D/g, "");
    if (!raw.startsWith("+") && (digits.length === 10 || digits.length === 11)) return "55" + digits;
    return /^[1-9]\d{9,14}$/.test(digits) ? digits : "";
  }

  function timeInMinutes(time) {
    const [hour, minute] = time.split(":").map(Number);
    return hour * 60 + minute;
  }

  function timelinePosition(record, time) {
    const minute = timeInMinutes(time);
    const midnightCrossing = record.end < record.start && minute < timeInMinutes(record.start);
    return minute + (midnightCrossing ? 1440 : 0);
  }

  function orderedLine(record) {
    return record.line.map((item, index) => ({ item, index })).sort((a, b) =>
      timelinePosition(record, a.item[1]) - timelinePosition(record, b.item[1]));
  }

  function lineList(record, editable = false) {
    if (!record.line.length) return '<p class="muted">Nenhuma atração cadastrada.</p>';
    return '<ul class="item-list">' + orderedLine(record).map(({item, index}) =>
      '<li class="item-row ' + (item[3] ? 'headline' : '') + '"><div class="item-main"><strong>' + escapeHTML(item[0]) +
      (item[3] ? ' <span class="badge headline-badge">Headline</span>' : '') + '</strong><small>' +
      timeRange(item[1], item[2]) + '</small></div>' + (editable
        ? '<div class="item-actions"><button class="button quiet" type="button" data-action="edit-artist" data-index="' + index +
          '">Editar</button><button class="button quiet" type="button" data-action="remove-artist" data-index="' + index + '">Remover</button></div>'
        : '') + '</li>').join("") + '</ul>';
  }

  function riderButton() {
    return '<button class="button secondary" type="button" data-action="setup-rider" aria-haspopup="dialog">Gerar rider</button>';
  }

  function rentalTotal(summary) {
    return '<div class="budget-total rental-total"><div class="budget-total-row" aria-live="polite" aria-atomic="true"><span>' +
      (summary.pending ? 'Subtotal' : 'Total') + ' WorkDJ</span><strong data-rental-total>' + amount(summary.totalCents) +
      '</strong></div></div>';
  }

  function setupPanel(record) {
    if (!record.setup.length && !record.cotempoAreas.length) return panel("Setup", '<p class="muted">Nenhum equipamento cadastrado.</p>');
    const summary = setupBudget.summarize(record.setup);
    const rentals = summary.rentals.length
      ? '<section class="setup-module rental-module"><div class="panel-heading"><h3>WorkDJ</h3><span class="badge headline-badge">A locar</span></div>' +
        '<ul class="item-list">' + summary.rentals.map(({name, quantity, unitCents, subtotalCents}) =>
          '<li class="item-row"><div class="item-main"><strong>' + quantity + ' × ' + escapeHTML(name) + '</strong>' +
          (unitCents == null ? '' : '<small>' + amount(unitCents) + ' por unidade</small>') +
          '</div><span class="budget-line-price">' + (subtotalCents == null ? 'A definir' : amount(subtotalCents)) + '</span></li>'
        ).join("") + '</ul>' + rentalTotal(summary) + '</section>' : '';
    const house = summary.house.length
      ? '<section class="setup-module"><div class="panel-heading"><h3>Equipamento da Casa</h3></div><ul class="item-list">' +
        summary.house.map(({name, quantity}) => '<li class="item-row">' + quantity + ' × ' + escapeHTML(name) + '</li>').join("") +
        '</ul></section>' : '';
    const kit = record.cotempoAreas.length
      ? '<section class="setup-module"><h3>' + cotempoName + '</h3><p class="muted">' + record.cotempoAreas.join(" + ") + '</p></section>' : '';
    return panel("Setup", rentals + house + kit, riderButton());
  }

  function otherEffects(record) {
    if (!record.otherFx.length) return "";
    return '<p class="field-note">Outros efeitos registrados: ' + record.otherFx.map(escapeHTML).join(", ") + '</p>';
  }

  function overview(record) {
    return infoList([
      ["Data", escapeHTML(displayDate(record.date))],
      ["Horário", timeRange(record.start, record.end)],
      ["Local", escapeHTML(record.place)],
      ["Área", escapeHTML(record.eventAreas.length ? record.eventAreas.join(" + ") : "Não informada")],
      ["Responsável", escapeHTML(record.producer)],
      ["Contato", escapeHTML(record.phone || "Não informado")],
    ]);
  }

  function contacts(record) {
    const group = groupUrl(record.group);
    const phone = phoneNumber(record.phone);
    return [
      group ? '<a class="button primary" href="' + escapeHTML(group) + '" target="_blank" rel="noopener noreferrer">Abrir grupo no WhatsApp</a>' : '',
      phone ? '<a class="button secondary" href="https://wa.me/' + phone + '" target="_blank" rel="noopener noreferrer">Falar com produtor</a>' : '',
      !group && !phone ? '<p class="muted">Adicione o contato ou o link do grupo ao editar o evento.</p>' : '',
    ].join("");
  }

  function eventPanel(record, slug) {
    switch (slug) {
      case "dados": return panel("Dados do evento", overview(record));
      case "line-up": return panel("Line-up", lineList(record));
      case "camarins": return panel("Camarins", rooms.render(record, true));
      case "efeitos": return panel("Efeitos por atração", '<div class="panel-actions">' + effectsScheduleButton() + '</div>' + effectsSummary(record) +
        '<div class="effect-artist-summary"><h3>Gastos gerais de operação</h3>' +
        budget.renderBudgetSummary(record.budget, { hideTotal: true }) + '</div>' + otherEffects(record) + consolidatedEffects(record));
      case "setup": return setupPanel(record);
      case "comunicacao": return panel("Comunicação", '<div class="contact-actions">' + contacts(record) + '</div>');
    }
  }

  function renderDetails(record) {
    const { slug, step } = activeSection;
    const overviewPage = !slug;
    const main = overviewPage
      ? '<div class="detail-grid"><div class="main-column">' +
          ["line-up", "camarins", "efeitos", "setup"].map((key) => eventPanel(record, key)).join("") +
          '</div><aside class="aside-column">' + eventPanel(record, "dados") + eventPanel(record, "comunicacao") + '</aside></div>'
      : eventPanel(record, slug);
    const editAction = overviewPage
      ? '<a class="button secondary" href="' + eventHref(record, true) + '">Editar evento</a>' +
        '<button class="button quiet danger" type="button" data-action="delete-event" data-id="' + escapeHTML(record.id) + '">Excluir evento</button>'
      : step !== undefined && step !== roomStep
        ? '<a class="button secondary" href="' + sectionHref(record, activeSection) + '/editar">Editar ' +
          activeSection.label.toLowerCase() + '</a>' : '';
    content.innerHTML = [
      '<header class="page-header"><a class="breadcrumb" href="' + (overviewPage ? '#eventos' : eventHref(record)) + '">' +
        (overviewPage ? 'Todos os eventos' : 'Visão geral do evento') + '</a>',
      '<div class="page-heading"><div><div class="eyebrow">' + activeSection.label + '</div>',
      '<h1 tabindex="-1">' + escapeHTML(record.name) + '</h1><p class="lede">' +
      escapeHTML(record.place) + ' · ' + escapeHTML(displayDate(record.date)) + '</p></div>',
      '<div class="heading-actions">' + statusBadge(record) + editAction + '</div></div></header>',
      main,
    ].join("");
  }

  function inputField(label, name, value, attributes, wide = false) {
    return '<div class="field' + (wide ? ' field-wide' : '') + '"><label for="' + name + '">' + label +
      '</label><input id="' + name + '" name="' + name + '" value="' + escapeHTML(value) + '" ' + attributes + '></div>';
  }

  function selectField(label, name, values, current) {
    return '<div class="field"><label for="' + name + '">' + label +
      '</label><select id="' + name + '" name="' + name + '">' + options(values, current) + '</select></div>';
  }

  function eventFields(record) {
    return '<div class="field-grid">' +
      inputField("Nome do evento", "name", record.name, 'required maxlength="100" placeholder="Nome da produção"', true) +
      inputField("Data", "date", isoDate(record.date) ? isoDate(record.date).split("-").reverse().join("/") : "", 'type="text" inputmode="numeric" maxlength="10" placeholder="DD/MM/AAAA" required') +
      selectField("Local", "place", locations, record.place) +
      '<div class="field field-wide"><label>Área do evento</label><div class="check-options">' + eventAreas.map((area) => '<label class="check-option"><input type="checkbox" name="eventAreas" value="' + area + '" ' + (record.eventAreas.includes(area) ? 'checked' : '') + '> <span>' + area + '</span></label>').join('') + '</div></div>' +
      inputField("Início", "start", record.start, 'type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" required') +
      inputField("Fim", "end", record.end, 'type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM" required') +
      '<p class="field-note field-wide">Um horário de fim anterior ao início indica encerramento no dia seguinte.</p>' +
      selectField("Produtor responsável", "producer", producers, record.producer) +
      inputField("Contato do produtor", "phone", record.phone, 'type="tel" maxlength="32" placeholder="(48) 99999-9999"') +
      selectField("Status do evento", "status", statuses, record.status) + '</div>';
  }

  function artistFields(record) {
    const item = record.line[wizard.artistIndex] || ["", "", "", false];
    return lineList(record, true) + '<div class="field-grid">' +
      inputField("Nome da atração", "artist", item[0], 'maxlength="100" placeholder="Artista ou apresentação"', true) +
      inputField("Início da atração", "artistStart", item[1], 'type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM"') +
      inputField("Fim da atração", "artistEnd", item[2], 'type="text" inputmode="numeric" maxlength="5" placeholder="HH:MM"') +
      '<label class="check-option field-wide" for="artistHeadline"><input id="artistHeadline" type="checkbox" ' + (item[3] ? 'checked' : '') + '> <span>Marcar como headline</span></label>' +
      '<div class="field-wide" id="artist-group"' + (item[3] ? '' : ' hidden') + '>' +
      inputField("Link do grupo no WhatsApp", "group", record.group, 'type="url" maxlength="250" placeholder="https://chat.whatsapp.com/…"') + '</div>' +
      '</div><div class="actions"><button class="button secondary" type="button" data-action="add-artist">' +
      (wizard.artistIndex >= 0 ? "Salvar atração" : "Adicionar atração") + '</button>' +
      (wizard.artistIndex >= 0 ? '<button class="button quiet" type="button" data-action="cancel-artist">Cancelar edição</button>' : '') + '</div>';
  }

  function cotempoFields(record) {
    const enabled = wizard.cotempoEnabled ?? record.cotempoAreas.length > 0;
    return '<section class="setup-module cotempo-module" aria-labelledby="cotempo-title">' +
      '<div class="panel-heading"><h3 id="cotempo-title">' + cotempoName + '</h3>' +
      '<label class="check-option"><input type="checkbox" id="cotempoEnabled" aria-controls="cotempoAreas"' +
      (enabled ? ' checked' : '') + '><span>Usar kit</span></label></div>' +
      '<fieldset id="cotempoAreas"' + (enabled ? '' : ' hidden disabled') + '>' +
      '<legend>Onde o kit será usado?</legend><div class="check-options">' +
      eventAreas.map((area) => '<label class="check-option"><input type="checkbox" name="cotempoArea" value="' +
        area + '"' + (record.cotempoAreas.includes(area) ? ' checked' : '') + '><span>' + area + '</span></label>').join("") +
      '</div></fieldset></section>';
  }

  function equipmentFields(record) {
    const summary = setupBudget.summarize(record.setup);
    const fields = (source, names) => {
      const isRental = source === "WorkDJ";
      const selected = record.setup.filter((item) => item.source === source);
      const options = new Set([...names, ...selected.map((item) => item.name)]);
      return Array.from(options, (name, index) => {
        const id = (isRental ? "rental-" : "house-") + index;
        const quantity = selected.find((item) => item.name === name)?.quantity || 0;
        const input = '<input id="' + id + '" data-equipment="' + escapeHTML(name) + '" data-source="' + source +
          '" type="number" inputmode="numeric" min="0" max="999" step="1" value="' + (quantity || '') + '">';
        const label = '<label for="' + id + '"><span class="sr-only">Quantidade de </span>' + escapeHTML(name) +
          '<span class="sr-only"> · ' + source + '</span>';
        if (!isRental) return '<div class="field">' + label + '</label>' + input + '</div>';
        const line = setupBudget.rental(name, quantity);
        return '<div class="rental-field' + (quantity ? ' selected' : '') + '">' + label +
          '<span class="budget-note">' + (line.unitCents == null ? 'A definir' : amount(line.unitCents) + ' por unidade') + '</span></label>' +
          input + '<span class="budget-line-price" data-rental-subtotal>' + rentalSubtotal(line) + '</span></div>';
      }).join("");
    };
    return '<p class="muted setup-intro">Combine itens da casa com locações da WorkDJ. Só os itens da WorkDJ entram no total.</p>' +
      '<section class="setup-module"><div class="panel-heading"><h3>Equipamento da Casa</h3></div>' +
      '<div class="equipment-grid">' + fields("Equipamento da Casa", houseEquipment) + '</div></section>' +
      '<section class="setup-module rental-module"><div class="panel-heading"><h3>WorkDJ</h3><span class="badge headline-badge">A locar</span></div>' +
      fields("WorkDJ", setupBudget.names) + rentalTotal(summary) + '</section>' +
      cotempoFields(record) + '<div class="field-grid">' +
      inputField("Outro equipamento da casa", "customEquipment", "", 'maxlength="70" placeholder="Nome do equipamento"') +
      inputField("Quantidade", "customQuantity", "", 'type="number" inputmode="numeric" min="1" max="999" step="1" placeholder="1"') +
      '</div><div class="actions"><button class="button secondary" type="button" data-action="add-equipment">Adicionar equipamento</button>' +
      riderButton() + '</div>';
  }

  function rentalSubtotal(line) {
    if (!line.quantity) return '—';
    return line.subtotalCents == null ? 'A definir' : amount(line.subtotalCents);
  }

  function updateRentals(form) {
    const items = [];
    for (const input of form.querySelectorAll('[data-source="WorkDJ"]')) {
      const quantity = input.validity.valid ? Number(input.value) : 0;
      const name = input.dataset.equipment;
      const row = input.closest(".rental-field");
      row.classList.toggle("selected", quantity > 0);
      row.querySelector("[data-rental-subtotal]").textContent = rentalSubtotal(setupBudget.rental(name, quantity));
      if (quantity > 0) items.push({ name, quantity, source: "WorkDJ" });
    }
    const { totalCents, pending } = setupBudget.summarize(items);
    form.querySelector(".rental-total span").textContent = pending ? "Subtotal WorkDJ" : "Total WorkDJ";
    for (const target of content.querySelectorAll("[data-rental-total]")) target.textContent = amount(totalCents);
  }

  function reviewFields(record) {
    return panel("Informações do evento", overview(record) + infoList([
      ["Evento", escapeHTML(record.name)],
      ["Grupo do WhatsApp", groupUrl(record.group) ? "Link cadastrado" : "Não informado"],
    ])) + panel("Line-up", lineList(record)) +
      panel("Camarins", rooms.render(record)) +
      panel("Efeitos por atração", '<div class="panel-actions">' + effectsScheduleButton() + '</div>' + effectsSummary(record) + '<div class="effect-artist-summary"><h3>Gastos gerais de operação</h3>' + budget.renderBudgetSummary(record.budget, {hideTotal: true}) + '</div>' + consolidatedEffects(record)) +
      setupPanel(record);
  }

  function effectsSummary(record) {
    const entries = Object.entries(record.effectsByArtist || {});
    const active = entries.filter(([, value]) => {
      const total = budget.calculateBudget(value);
      return total.subtotalCents > 0 || total.pendingCo2;
    });
    if (!active.length) return '<p class="muted">Nenhum efeito configurado.</p>';
    return active.map(([index, value]) => '<div class="effect-artist-summary"><h3>' +
      escapeHTML(record.line[Number(index)]?.[0] || "Atração") + '</h3>' + budget.renderBudgetSummary(value, {hideTotal: true}) + '</div>').join('');
  }

  function consolidatedEffects(record) {
    const total = { co2Cents: 0, co2PistaCents: 0, stadiumCents: 0, extraConfettiCents: 0, technicianCents: 0, laserCents: 0 };
    for (const value of Object.values(record.effectsByArtist || {})) {
      const next = budget.calculateBudget(value);
      for (const key of Object.keys(total)) total[key] += next[key] || 0;
    }
    const global = budget.calculateBudget(record.budget);
    total.technicianCents += global.technicianCents || 0;
    total.laserCents += global.laserCents || 0;
    const row = (label, value) => '<div class="budget-summary-row"><strong>' + label + '</strong><span class="budget-line-price">' +
      new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"}).format(value / 100) + '</span></div>';
    const finalTotal = total.co2Cents + total.co2PistaCents + total.stadiumCents + total.extraConfettiCents + total.technicianCents + total.laserCents;
    return '<div class="effect-consolidated"><h3>Total consolidado</h3>' +
      row("Máquinas de CO₂ (palco + pista)", total.co2Cents + total.co2PistaCents) +
      row("Stadium Shot", total.stadiumCents) +
      row("Momentos extras", total.extraConfettiCents) + row("Técnicos", total.technicianCents) +
      row("Laser", total.laserCents) + '<div class="consolidated-final"><span>Valor total final</span><strong>' +
      new Intl.NumberFormat("pt-BR", {style: "currency", currency: "BRL"}).format(finalTotal / 100) + '</strong></div></div>';
  }

  function effectsEditor(record) {
    const artists = record.line;
    if (!artists.length) return '<p class="notice">Adicione ao menos uma atração no line-up antes de configurar os efeitos.</p>';
    if (!Number.isInteger(wizard.effectArtistIndex) || wizard.effectArtistIndex >= artists.length) wizard.effectArtistIndex = 0;
    const index = wizard.effectArtistIndex;
    const key = String(index);
    const current = record.effectsByArtist[key] || budget.defaultBudget();
    const selector = '<div class="field"><label for="effectArtist">Atração</label><select id="effectArtist" data-effect-artist>' +
      artists.map((item, artistIndex) => '<option value="' + artistIndex + '"' + (artistIndex === index ? ' selected' : '') + '>' +
        escapeHTML(item[0]) + (item[3] ? ' · Headline' : '') + '</option>').join('') + '</select></div>';
    const global = budget.normalizeBudget(record.budget);
    return selector + '<div class="artist-budget">' + budget.renderBudgetEditor(current) + '</div>' +
      '<section class="panel global-effects"><div class="panel-heading"><h2>Gastos gerais de operação</h2></div>' +
      '<p class="muted">Laser e técnicos não fazem parte do rider de uma atração.</p>' +
      '<div class="budget-card"><div class="budget-heading"><h3>Técnicos de efeitos</h3><span class="budget-line-price">R$ 350,00 cada</span></div>' +
      '<div class="budget-field-grid"><div class="budget-field"><label for="globalTechnicians">Quantidade de técnicos</label><input id="globalTechnicians" data-global-budget="technicians" type="number" min="0" max="999" value="' + (global.technicians || '') + '"></div></div><div class="budget-total"><div class="budget-total-row"><span>Valor dos técnicos</span><strong data-global-technician-total>R$ ' + ((global.technicians || 0) * 350).toLocaleString("pt-BR", {minimumFractionDigits: 2}) + '</strong></div></div></div>' +
      '<div class="budget-card"><div class="budget-heading"><h3>Laser</h3><span class="budget-line-price">' + amount(budget.laserUnitCents) + ' por máquina</span></div>' +
      '<label class="budget-toggle" for="globalLaserActive"><input id="globalLaserActive" data-global-budget="laserActive" type="checkbox" ' + (global.laserActive ? 'checked' : '') + '> <span>Ativar laser</span></label>' +
      '<div class="budget-field-grid" data-global-laser ' + (global.laserActive ? '' : 'hidden') + '><div class="budget-field"><label for="globalLaserMachines">Máquinas de laser</label><input id="globalLaserMachines" data-global-budget="laserMachines" type="number" min="1" max="999" value="' + (global.laserActive ? global.laserMachines : '') + '"></div></div><div class="budget-total"><div class="budget-total-row"><span>Valor do laser</span><strong data-global-laser-total>' + amount(budget.calculateBudget(global).laserCents) + '</strong></div></div></div></section>' + otherEffects(record);
  }

  function stepProgress() {
    return '<ol class="step-list" aria-label="Etapas da produção">' + steps.map((label, index) => {
      const active = index === wizard.step;
      return '<li><button type="button" class="step-button' + (active ? " active" : "") +
        '" data-action="step" data-index="' + index + '"' + (active ? ' aria-current="step"' : '') +
        (index > wizard.step ? " disabled" : "") + '><span class="step-number">' +
        (index < wizard.step ? "✓" : index + 1) + '</span><span class="step-caption">' + label + '</span></button></li>';
    }).join("") + '</ol>';
  }

  function renderEditor() {
    const { record, step, section } = wizard;
    if (record.id && !section) {
      const current = sections.find((item) => item.step === step) || sections[0];
      if (activeSection !== current) {
        activeSection = current;
        renderSections(record);
      }
    }
    const total = eventBudget(record);
    const back = section ? sectionHref(record, section) : (record.id ? eventHref(record) : "#eventos");
    const stepTitle = ["Informações do evento", "Line-up e horários", "Camarins", "Efeitos e técnicos", "Setup", "Revisão do evento"][step];
    const stepBody = [
      () => eventFields(record),
      () => artistFields(record),
      () => rooms.render(record, true),
      () => effectsEditor(record),
      () => equipmentFields(record),
      () => reviewFields(record),
    ][step]();
    content.innerHTML = [
      '<header class="page-header"><a class="breadcrumb" href="' + back + '">' +
        (section ? "Voltar para " + section.label : record.id ? "Voltar ao evento" : "Todos os eventos") + '</a>',
      '<div class="page-heading"><div><div class="eyebrow">' + (record.id ? "Edição do evento" : "Novo evento") + '</div>',
      '<h1 tabindex="-1">' + stepTitle + '</h1></div></div></header>',
      section ? '' : stepProgress(),
      '<div class="editor-grid"><form id="event-editor" class="main-column" novalidate>',
      step === steps.length - 1 ? stepBody : '<section class="panel">' + stepBody + '</section>',
      '<p id="form-error" class="form-error" role="alert" hidden></p>',
      '<div class="actions wizard-actions">',
      section ? '<a class="button secondary" href="' + back + '">Cancelar</a>' :
        step > 0 ? '<button class="button secondary" type="button" data-action="back">Voltar</button>' : '',
      '<button class="button primary" type="submit">' +
        (section || step === steps.length - 1 ? (record.id ? "Salvar alterações" : "Finalizar evento") : "Continuar") + '</button></div></form>',
      '<aside class="aside-column">' + panel("Resumo da produção", infoList([
        ["Evento", escapeHTML(record.name || "A definir")],
        ["Local", escapeHTML(record.place)],
        ["Atrações", record.line.length],
        ["Camarins", record.rooms.length],
        ['<span data-aside-total-label>' + (total.pendingCo2 ? "Subtotal definido" : "Efeitos e técnicos") + '</span>',
          '<strong data-aside-total>' + amount(total.subtotalCents) + '</strong>'],
        ["Locação WorkDJ", '<strong data-rental-total>' + amount(setupBudget.summarize(record.setup).totalCents) + '</strong>'],
      ])) + '</aside></div>',
    ].join("");
  }

  function formError(message, field) {
    const error = document.getElementById("form-error");
    error.textContent = message;
    error.hidden = !message;
    field?.focus();
    return false;
  }

  function readEventFields(form, validate) {
    const record = wizard.record;
    const keys = ["name", "date", "place", "start", "end", "producer", "phone", "status"];
    for (const key of keys) record[key] = form.elements[key].value.trim();
    record.date = dateFromInput(record.date);
    record.eventAreas = Array.from(form.querySelectorAll('input[name="eventAreas"]:checked')).map((field) => field.value);
    if (!validate) return true;
    if (!record.name) return formError("Informe o nome do evento.", form.elements.name);
    const date = new Date(record.date + "T00:00:00Z");
    if (!record.date || !Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 ||
        date.toISOString().slice(0, 10) !== record.date) {
      return formError("Informe uma data válida no formato DD/MM/AAAA.", form.elements.date);
    }
    if (!record.eventAreas.length) return formError("Selecione Piscina, Palco ou os dois.", form.querySelector('input[name="eventAreas"]'));
    if (![record.start, record.end].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return formError("Informe os horários no formato HH:MM.", form.elements.start);
    if (record.end === record.start) return formError("Informe um horário de fim diferente do início.", form.elements.end);
    if (record.phone && !phoneNumber(record.phone)) return formError("Informe um telefone válido com DDD.", form.elements.phone);
    return true;
  }

  function artistFits(record, start, end) {
    return timelinePosition(record, start) >= timeInMinutes(record.start) &&
      timelinePosition(record, end) > timelinePosition(record, start) &&
      timelinePosition(record, end) <= timelinePosition(record, record.end);
  }

  function readArtist(form, required) {
    const group = form.elements.group.value.trim();
    const item = ["artist", "artistStart", "artistEnd"].map((name) => form.elements[name].value.trim());
    item.push(form.elements.artistHeadline.checked);
    if (!required && wizard.artistIndex < 0 && item.slice(0, 3).every((value) => !value)) return true;
    if (item[3] && group && !groupUrl(group)) return formError("Cole um link de convite válido do WhatsApp.", form.elements.group);
    if (item.slice(0, 3).some((value) => !value)) return formError("Preencha o nome e os dois horários da atração.", form.elements.artist);
    if (![item[1], item[2]].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return formError("Informe os horários da atração no formato HH:MM.", form.elements.artistStart);
    if (!artistFits(wizard.record, item[1], item[2])) {
      return formError("A atração precisa iniciar e terminar dentro do horário do evento.", form.elements.artistStart);
    }
    if (item[3]) wizard.record.group = group;
    item.push(wizard.record.line[wizard.artistIndex]?.[4] || newId());
    if (wizard.artistIndex >= 0) wizard.record.line[wizard.artistIndex] = item;
    else wizard.record.line.push(item);
    wizard.artistIndex = -1;
    return true;
  }

  function setupFromForm(form, validate, addCustom = false) {
    const fields = Array.from(form.querySelectorAll("[data-equipment]"));
    if (validate && fields.some((field) => !field.reportValidity())) return false;
    const useKit = form.elements.cotempoEnabled.checked;
    const areas = useKit ? Array.from(form.querySelectorAll('[name="cotempoArea"]:checked'), (field) => field.value) : [];
    if (validate && !addCustom && useKit && !areas.length) {
      return formError("Selecione Piscina, Palco ou os dois para o KIT PADRÃO COTEMPO.", form.querySelector('[name="cotempoArea"]'));
    }
    const setup = normalizeEquipment(fields.map((field) => ({ name: field.dataset.equipment, source: field.dataset.source, quantity: Number(field.value) })));
    setup.push(...wizard.record.setup.filter((item) => !fields.some((field) =>
      item.name === field.dataset.equipment && item.source === field.dataset.source)));
    const customName = form.elements.customEquipment;
    const customQuantity = form.elements.customQuantity;
    if (validate && (addCustom || customName.value.trim() || customQuantity.value)) {
      if (!customName.value.trim()) return formError("Informe o nome do equipamento.", customName);
      if (!customQuantity.reportValidity()) return false;
      setup.push({ name: customName.value.trim(), source: "Equipamento da Casa", quantity: Number(customQuantity.value || 1) });
    }
    return { setup: normalizeEquipment(setup), cotempoAreas: areas };
  }

  function readSetup(form, validate, addCustom = false) {
    const values = setupFromForm(form, validate, addCustom);
    if (!values) return false;
    Object.assign(wizard.record, values);
    wizard.cotempoEnabled = form.elements.cotempoEnabled.checked;
    return true;
  }

  function updateEditorBudget(form) {
    const current = budget.updateBudgetEditor(form);
    if (wizard.step === effectsStep) wizard.record.effectsByArtist[String(wizard.effectArtistIndex)] = current;
    else wizard.record.budget = current;
    updateAsideTotal();
  }

  function updateAsideTotal() {
    const total = eventBudget(wizard.record);
    content.querySelector("[data-aside-total-label]").textContent = total.pendingCo2 ? "Subtotal definido" : "Efeitos e técnicos";
    content.querySelector("[data-aside-total]").textContent = amount(total.subtotalCents);
  }

  function moveStep(next, validate) {
    const form = document.getElementById("event-editor");
    formError("");
    if (wizard.step === 0 && !readEventFields(form, validate)) return;
    if (wizard.section && wizard.step === 0 && wizard.record.line.some((item) => !artistFits(wizard.record, item[1], item[2]))) {
      return formError("Há atrações fora desse horário. Use Editar evento na visão geral para ajustar também o line-up.", form.elements.start);
    }
    if (wizard.step === 1 && validate) {
      if (!readArtist(form, false)) return;
      if (wizard.record.line.some((item) => !artistFits(wizard.record, item[1], item[2]))) {
        return formError("Revise as atrações que ficaram fora do horário do evento.");
      }
    }
    if (wizard.step === roomStep && validate && rooms.hasUnassigned(wizard.record)) {
      return formError("Escolha um novo headline para os camarins sem artista ou remova essas reservas.");
    }
    if (wizard.step === effectsStep && wizard.record.line.length) {
      if (validate && !budget.validateBudgetEditor(form)) return;
      updateEditorBudget(form);
    }
    if (wizard.step === setupStep && !readSetup(form, validate)) return;
    wizard.artistIndex = -1;
    if (wizard.section && validate) {
      if (!rooms.hasUnassigned(wizard.record)) return saveRecord();
      // Keep the draft until reservations affected by a line-up change are reassigned.
      wizard.step = roomStep;
      renderEditor();
      focusHeading();
      return formError("Revise os camarins que ficaram sem headline antes de salvar o line-up.");
    }
    wizard.step = next;
    renderEditor();
    focusHeading();
  }

  function writeError(error) {
    if (error.message === "conflict" || error.code === "23505") {
      return "O evento já mudou ou foi excluído. Volte à agenda e confira a versão atual antes de editar.";
    }
    return "Não foi possível confirmar a alteração. Confira a conexão e tente novamente.";
  }

  async function writeChange(record, remove = false) {
    const session = connection;
    if (!session?.loaded || session.writing) return null;
    session.writing = true;
    session.version++; // Discard reads started before this mutation.
    const controls = document.querySelectorAll("#event-editor, #roomForm, #confirmModal, [data-room-event]");
    const button = document.querySelector(remove ? '[data-modal-action="confirm"]' :
      '#roomDialog[open] [type="submit"], .room-delete:not([hidden]) [data-room-action="confirm"], #event-editor [type="submit"]');
    const label = button?.textContent;
    if (button) button.textContent = remove ? "Excluindo…" : "Salvando…";
    for (const element of controls) {
      element.setAttribute("aria-busy", "true");
      element.inert = true;
    }
    try {
      const result = remove ? await cloud.remove(record) : await cloud.save(record);
      if (session !== connection) return null;
      const confirmed = normalizeRecord(result);
      const index = records.findIndex(item => item.dbId === confirmed.dbId);
      if (remove) records = records.filter(item => item.dbId !== confirmed.dbId);
      else if (index < 0) records.push(confirmed);
      else records[index] = confirmed;
      return confirmed;
    } finally {
      if (button) button.textContent = label;
      for (const element of controls) {
        element.inert = false;
        element.removeAttribute("aria-busy");
      }
      session.writing = false;
      if (session === connection) syncFromCloud();
    }
  }

  async function saveRooms(record, reservations) {
    if (wizard) {
      wizard.dirty = true;
      record.rooms = reservations;
      renderEditor();
      return true;
    }
    const path = location.hash;
    const updated = await writeChange({ ...record, rooms: reservations });
    if (!updated) return false;
    if (location.hash === path) renderDetails(updated);
    else refreshView();
    return true;
  }

  async function saveRecord() {
    const editor = wizard;
    const record = editor.record;
    try {
      if (!record.id) editor.newId ??= "e-" + crypto.randomUUID();
      const saved = await writeChange(normalizeRecord({ ...record, id: record.id || editor.newId }));
      if (!saved) return;
      if (wizard !== editor) return refreshView();
      wizard.dirty = false;
      location.hash = editor.section ? sectionHref(saved, editor.section) : eventHref(saved);
    } catch (error) {
      if (wizard !== editor) return;
      // These sections have already added typed items to the draft. A retry
      // must not append the same attraction or custom equipment again.
      if (editor.section && (editor.step === 1 || editor.step === setupStep)) renderEditor();
      formError(writeError(error));
    }
  }

  content.addEventListener("submit", (event) => {
    if (event.target.id !== "event-editor") return;
    event.preventDefault();
    if (wizard.step === steps.length - 1) saveRecord();
    else moveStep(wizard.step + 1, true);
  });

  content.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    if (button.dataset.action === "retry") return syncFromCloud();
    const rider = button.dataset.action === "setup-rider";
    if (rider || button.dataset.action === "effects-schedule") {
      const id = location.hash.match(/^#evento\/([^/]+)/)?.[1];
      let record = wizard?.record || records.find((item) => encodeURIComponent(item.id) === id);
      if (rider && wizard?.step === setupStep) {
        formError("");
        const values = setupFromForm(button.form, true);
        if (!values) return;
        if (!values.setup.length && !values.cotempoAreas.length) return formError("Selecione um equipamento ou o kit para gerar o rider.");
        record = { ...record, ...values };
      }
      openProductionMessage(record, rider);
      return;
    }
    if (button.dataset.action === "delete-event") {
      pendingDelete = records.find(item => item.id === button.dataset.id);
      document.getElementById("deleteError").hidden = true;
      confirmModal.hidden = false;
      return;
    }
    if (!wizard) return;
    const { action } = button.dataset;
    const index = Number(button.dataset.index);
    const form = document.getElementById("event-editor");
    formError("");
    if (action === "back") return moveStep(wizard.step - 1, false);
    if (action === "step" && index < wizard.step) return moveStep(index, false);
    if (action === "step") return;

    if (action === "add-artist" && !readArtist(form, true)) return;
    if (action === "edit-artist") wizard.artistIndex = index;
    if (action === "cancel-artist") wizard.artistIndex = -1;
    if (action === "remove-artist") {
      wizard.record.line.splice(index, 1);
      wizard.record.effectsByArtist = Object.fromEntries(Object.entries(wizard.record.effectsByArtist)
        .filter(([key]) => Number(key) !== index)
        .map(([key, value]) => [Number(key) > index ? Number(key) - 1 : key, value]));
      wizard.effectArtistIndex = 0;
      wizard.artistIndex = -1;
    }
    if (action === "add-equipment" && !readSetup(form, true, true)) return;
    if (["add-artist", "remove-artist", "add-equipment"].includes(action)) wizard.dirty = true;
    renderEditor();
    if (action.includes("artist")) document.getElementById("artist")?.focus();
    if (action === "add-equipment") document.getElementById("customEquipment")?.focus();
  });

  confirmModal.addEventListener("click", async (event) => {
    const action = event.target.closest("[data-modal-action]")?.dataset.modalAction;
    if (connection?.writing) return;
    if (action === "cancel") {
      confirmModal.hidden = true;
      pendingDelete = null;
      if (connection?.deferred) refreshView();
    }
    if (action !== "confirm" || !pendingDelete) return;
    const record = pendingDelete;
    try {
      const deleted = await writeChange(record, true);
      if (!deleted) return;
      if (record !== pendingDelete) return refreshView();
      confirmModal.hidden = true;
      pendingDelete = null;
      location.hash = "#eventos";
    } catch (error) {
      const feedback = document.getElementById("deleteError");
      feedback.textContent = writeError(error);
      feedback.hidden = false;
    }
  });

  content.addEventListener("input", (event) => {
    if (event.target.id === "date") event.target.value = formatDateInput(event.target.value);
    if (["start", "end", "artistStart", "artistEnd"].includes(event.target.id)) event.target.value = formatTimeInput(event.target.value);
    if (event.target.id === "event-search") {
      query = event.target.value;
      renderEventList();
    }
    if (event.target.matches("[data-budget-field]")) updateEditorBudget(event.target.form);
    if (event.target.matches('[data-source="WorkDJ"]')) updateRentals(event.target.form);
    if (event.target.matches("[data-global-budget]")) updateGlobalBudget();
    if (wizard && event.target.form?.id === "event-editor") {
      if (event.target.id !== "effectArtist") wizard.dirty = true;
      formError("");
    }
  });

  content.addEventListener("change", (event) => {
    if (event.target.id === "cotempoEnabled") {
      const areas = document.getElementById("cotempoAreas");
      areas.hidden = areas.disabled = !event.target.checked;
      return;
    }
    if (event.target.matches("[data-global-budget]")) {
      updateGlobalBudget();
      return;
    }
    if (event.target.id === "effectArtist") {
      const form = document.getElementById("event-editor");
      if (form) updateEditorBudget(form);
      wizard.effectArtistIndex = Number(event.target.value);
      renderEditor();
      return;
    }
    if (event.target.id === "artistHeadline") {
      document.getElementById("artist-group").hidden = !event.target.checked;
      return;
    }
    if (event.target.id === "event-location") locationFilter = event.target.value;
    else if (event.target.id === "event-scope") eventScope = event.target.value;
    else if (event.target.matches("[data-budget-field]")) return updateEditorBudget(event.target.form);
    else return;
    renderEventList();
  });

  function updateGlobalBudget() {
    const next = budget.normalizeBudget(wizard.record.budget);
    const technicians = document.querySelector('[data-global-budget="technicians"]');
    const laserActive = document.querySelector('[data-global-budget="laserActive"]');
    const laserMachines = document.querySelector('[data-global-budget="laserMachines"]');
    if (technicians) next.technicians = Number(technicians.value) || 0;
    if (laserActive) next.laserActive = laserActive.checked;
    if (laserMachines) next.laserMachines = Number(laserMachines.value) || 1;
    wizard.record.budget = next;
    updateAsideTotal();
    if (laserMachines) laserMachines.disabled = !next.laserActive;
    document.querySelector('[data-global-laser]')?.toggleAttribute("hidden", !next.laserActive);
    const technicianTotal = document.querySelector('[data-global-technician-total]');
    const laserTotal = document.querySelector('[data-global-laser-total]');
    if (technicianTotal) technicianTotal.textContent = (next.technicians * 350).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
    if (laserTotal) laserTotal.textContent = amount(budget.calculateBudget(next).laserCents);
  }

  window.addEventListener("hashchange", () => {
    if (connection?.loaded) renderRoute();
  });
  cloud.onSession(changeSession);
})();
