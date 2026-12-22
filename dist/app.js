(function () {
  "use strict";

  const storageKey = "produz-events";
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
  const openSections = document.getElementById("openSections");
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
  const equipmentOptions = ["CDJ 3000", "DJM-A9", "DJM-V10", "RMX-1000", "RMX-IGNITE", "DJM-900nxs2"];
  const houseEquipment = ["CDJ 3000", "DJM-A9", "DJM-900nxs2"];
  const workDjEquipment = ["CDJ 3000", "DJM-A9", "DJM-V10", "RMX-1000", "CDJ 3000x", "RMX-IGNITE", "Tocadiscos"];
  const workDjPrices = { "CDJ 3000": 600, "DJM-A9": 600, "DJM-V10": 600, "RMX-1000": 300, "CDJ 3000x": 800, "RMX-IGNITE": 400, "Tocadiscos": 300 };
  const cotempoName = "KIT PADRÃO COTEMPO";
  const monthNames = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const dateFormat = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let toastTimer;
  let locationFilter = "";
  let query = "";
  let eventScope = "";
  let wizard = null;
  let activeSection = sections[0];
  let storageWarning = "";
  let pendingDeleteId = "";
  let cloudSyncing = false;
  const rooms = window.ProduzRooms({
    content, escapeHTML, orderedLine, timelinePosition, timeInMinutes, formatTimeInput, saveRooms,
    getRecord: (id) => wizard?.record || records.find((record) => record.id === id),
    editLine: (record) => {
      if (wizard) moveStep(1, false);
      else location.hash = eventHref(record, true) + "/line-up";
    },
  });
  let records = loadRecords();
  function showLogin() {
    authScreen.hidden = false;
    appShell.hidden = true;
    mobileNav.hidden = true;
  }

  function showApp() {
    authScreen.hidden = true;
    appShell.hidden = false;
    mobileNav.hidden = false;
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
      await window.ProduzCloud.signIn(email, password);
      showApp();
      renderRoute(false);
    } catch (error) {
      loginError.textContent = error.message || "Não foi possível entrar.";
      loginError.hidden = false;
    } finally {
      button.disabled = false;
      button.textContent = "Entrar";
    }
  });

  document.addEventListener("click", async (event) => {
    if (!event.target.closest("[data-auth-action=logout]")) return;
    await window.ProduzCloud.signOut();
    location.hash = "#eventos";
    showLogin();
  });

  if (window.ProduzCloud?.isAuthenticated()) {
    showApp();
  } else {
    showLogin();
  }

  async function syncFromCloud(showMessage = false) {
    if (!window.ProduzCloud?.isAuthenticated() || cloudSyncing) return;
    cloudSyncing = true;
    try {
      const remote = await window.ProduzCloud.pull();
      if (!remote.length) {
        await Promise.all(records.map((record) => window.ProduzCloud.save(record)));
      } else {
        records = remote.map(normalizeRecord);
        localStorage.setItem(storageKey, JSON.stringify(records));
        renderRoute(false);
        if (showMessage) showToast("Eventos sincronizados com o Supabase.");
      }
    } catch (error) {
      console.error("Falha ao atualizar eventos do Supabase", error);
      storageWarning = "Não foi possível sincronizar com o banco. Os dados locais continuam disponíveis.";
      showToast("Leitura Supabase: " + (error.message || "erro desconhecido"));
    } finally {
      cloudSyncing = false;
    }
  }
  if (window.ProduzCloud?.isAuthenticated()) {
    syncFromCloud(true);
    window.addEventListener("focus", () => syncFromCloud());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") syncFromCloud();
    });
    window.setInterval(() => syncFromCloud(), 30000);
  }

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

  function loadRecords() {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw === null) return [];
      const saved = JSON.parse(raw);
      if (!Array.isArray(saved)) throw new Error("Formato inesperado");
      const clean = saved.filter((item) => item && typeof item === "object" && item.id &&
        item.demo !== true && !/^d[12]$/.test(String(item.id))).map(normalizeRecord);
      if (clean.length !== saved.length) localStorage.setItem(storageKey, JSON.stringify(clean));
      return clean;
    } catch {
      storageWarning = "Não foi possível ler os eventos salvos neste navegador.";
      return [];
    }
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
    openSections.hidden = sidebarSections.hidden = mobileSectionsToggle.hidden = !record;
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
    openSections.setAttribute("aria-expanded", "true");
    sidebarSections.setAttribute("aria-expanded", "true");
    mobileSectionsToggle.setAttribute("aria-expanded", "true");
    mobileSections.querySelector('[aria-current="page"]')?.focus();
  }
  openSections.addEventListener("click", openSectionMenu);
  sidebarSections.addEventListener("click", openSectionMenu);
  mobileSectionsToggle.addEventListener("click", openSectionMenu);
  document.getElementById("closeSections").addEventListener("click", () => sectionsDialog.close());
  sectionsDialog.addEventListener("close", () => {
    openSections.setAttribute("aria-expanded", "false");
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
    pendingDeleteId = "";
    const hash = location.hash.slice(1);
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
      if (record) renderDetails(record);
      else renderHome(Boolean(match));
    }

    for (const nav of document.querySelectorAll("[data-nav]")) {
      const active = !record && nav.dataset.nav === (wizard ? "new" : "events");
      nav.classList.toggle("active", active);
      if (active) nav.setAttribute("aria-current", "page");
      else nav.removeAttribute("aria-current");
    }
    document.title = record ? (fullEditor ? "Editar evento" : activeSection.label) + " · " + record.name + " — Produz" :
      (wizard ? "Novo evento — Produz" : "Produz — Produção de eventos");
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
    const headline = record.line.filter((item) => item[3]);
    const rows = ["*" + date + " – " + record.place + " | " + headline.map((item) => item[0].toUpperCase()).join(" + ") + "*", "", "*EFEITOS ESPECIAIS*"];
    let hayze = 0;
    for (const item of headline) {
      const index = record.line.indexOf(item);
      const value = budget.normalizeBudget(record.effectsByArtist?.[String(index)]);
      const total = budget.calculateBudget(value);
      if (!total.subtotalCents && !total.pendingCo2) continue;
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
      } else if (value.stadiumExtra > 0) {
        rows.push("• " + String(value.stadiumExtra).padStart(2, "0") + " MOMENTOS EXTRAS DE PAPEL PICADO");
        rows.push("");
      }
      hayze += total.co2Cents + total.co2PistaCents + total.stadiumCents + total.extraConfettiCents;
    }
    const globalValue = budget.normalizeBudget(record.budget);
    const global = budget.calculateBudget(globalValue);
    rows.push("*LASER:* " + (globalValue.laserActive ? "ATIVADO - " + effectsScheduleMoney(global.laserCents) : "DESATIVADO"));
    rows.push("*VALORES HAYZE:* " + effectsScheduleMoney(hayze));
    rows.push("*Nº DE TÉCNICOS:* " + globalValue.technicians + " - " + effectsScheduleMoney(global.technicianCents));
    return rows.join("\n");
  }

  function openEffectsSchedule(record) {
    if (!record) return;
    effectsScheduleText.value = effectsScheduleTextFor(record);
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
    effectsScheduleStatus.textContent = "Cronograma copiado!";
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
      missingRecord ? '<p class="notice">Este evento não está salvo neste navegador.</p>' : '',
      '',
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
    return '<a class="event-card" href="' + eventHref(record) + '">' +
      '<div class="event-card-top"><span class="event-date">' + escapeHTML(displayDate(record.date)) +
      '</span>' + statusBadge(record) + '</div><h3>' + escapeHTML(record.name) + '</h3>' +
      '<div class="event-meta"><span>' + escapeHTML(record.place) + '</span><span>' + timeRange(record.start, record.end) +
      '</span></div><div class="event-card-foot"><span>' +
      (record.demo ? "Evento de exemplo" : record.line.length + (record.line.length === 1 ? " atração" : " atrações")) +
      '</span><strong>' + (total.pendingCo2 ? "Subtotal " : "") + amount(total.subtotalCents) + '</strong></div></a>';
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

  function equipmentList(record) {
    const kit = record.cotempoAreas.length
      ? '<li class="item-row"><div class="item-main"><strong>' + cotempoName + '</strong><small>' +
        record.cotempoAreas.join(" + ") + '</small></div></li>' : '';
    if (!record.setup.length && !kit) return '<p class="muted">Nenhum equipamento cadastrado.</p>';
    return '<ul class="item-list">' + record.setup.map(({name, quantity, source}) =>
      '<li class="item-row"><div class="item-main"><strong>' + escapeHTML(name) + '</strong><small>' + escapeHTML(source || '') + '</small></div><span>' +
      quantity + '×</span></li>').join("") + kit + '</ul>';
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
      case "setup": return panel("Setup", equipmentList(record));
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
    const module = (title, source, names, offset) => '<section class="setup-module"><div class="panel-heading"><h3>' + title + '</h3><span class="muted">' + (source === "WorkDJ" ? "Locação" : "Disponível") + '</span></div><div class="equipment-grid">' + names.map((name, index) => {
      const current = record.setup.find((item) => item.name === name && item.source === source);
      const price = source === "WorkDJ" && workDjPrices[name] ? ' <span class="muted">(' + currency.format(workDjPrices[name]) + ')</span>' : '';
      return '<div class="field"><label for="equipment-' + (offset + index) + '">' + escapeHTML(name) + price +
        '</label><input id="equipment-' + (offset + index) + '" data-equipment="' + escapeHTML(name) + '" data-source="' + source +
        '" type="number" inputmode="numeric" min="0" max="999" step="1" value="' + (current?.quantity || '') + '"></div>';
    }).join("") + '</div></section>';
    return '<p class="muted setup-intro">Selecione itens da casa, da WorkDJ ou combine os dois módulos.</p>' +
      module("Equipamento da Casa", "Equipamento da Casa", houseEquipment, 0) + module("WorkDJ", "WorkDJ", workDjEquipment, 10) +
      cotempoFields(record) + '<div class="field-grid">' +
      inputField("Outro equipamento", "customEquipment", "", 'maxlength="70" placeholder="Nome do equipamento"') +
      inputField("Quantidade", "customQuantity", "", 'type="number" inputmode="numeric" min="1" max="999" step="1" placeholder="1"') +
      '</div><div class="actions"><button class="button secondary" type="button" data-action="add-equipment">Adicionar equipamento</button></div>';
  }

  function reviewFields(record) {
    return panel("Informações do evento", overview(record) + infoList([
      ["Grupo do WhatsApp", groupUrl(record.group) ? "Link cadastrado" : "Não informado"],
    ])) + panel("Line-up", lineList(record)) +
      panel("Camarins", rooms.render(record)) +
      panel("Efeitos por atração", '<div class="panel-actions">' + effectsScheduleButton() + '</div>' + effectsSummary(record) + '<div class="effect-artist-summary"><h3>Gastos gerais de operação</h3>' + budget.renderBudgetSummary(record.budget, {hideTotal: true}) + '</div>' + consolidatedEffects(record)) +
      panel("Setup", equipmentList(record));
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
      '<div class="budget-card"><div class="budget-heading"><h3>Laser</h3><span class="budget-line-price">R$ 1.200,00 por máquina</span></div>' +
      '<label class="budget-toggle" for="globalLaserActive"><input id="globalLaserActive" data-global-budget="laserActive" type="checkbox" ' + (global.laserActive ? 'checked' : '') + '> <span>Ativar laser</span></label>' +
      '<div class="budget-field-grid" data-global-laser ' + (global.laserActive ? '' : 'hidden') + '><div class="budget-field"><label for="globalLaserMachines">Máquinas de laser</label><input id="globalLaserMachines" data-global-budget="laserMachines" type="number" min="1" max="999" value="' + (global.laserActive ? global.laserMachines : '') + '"></div></div><div class="budget-total"><div class="budget-total-row"><span>Valor do laser</span><strong data-global-laser-total>R$ ' + ((global.laserActive ? global.laserMachines : 0) * 1200).toLocaleString("pt-BR", {minimumFractionDigits: 2}) + '</strong></div></div></div></section>' + otherEffects(record);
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
      ]) + '<p class="field-note">Os eventos ficam salvos neste navegador.</p>') + '</aside></div>',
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
    const required = keys.find((key) => form.elements[key].required && !record[key]);
    if (required || !record.date) return formError("Informe a data completa no formato DD/MM/AAAA.", form.elements.date);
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

  function readSetup(form, validate, addCustom = false) {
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
    wizard.record.setup = normalizeEquipment(setup);
    wizard.cotempoEnabled = useKit;
    wizard.record.cotempoAreas = areas;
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

  function saveRooms(record, reservations) {
    if (wizard) {
      wizard.dirty = true;
      record.rooms = reservations;
      renderEditor();
      return true;
    }
    const updated = { ...record, rooms: reservations };
    const next = records.map((item) => item.id === record.id ? updated : item);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      showToast("Não foi possível salvar os camarins neste navegador.");
      return false;
    }
    records = next;
    window.ProduzCloud?.save(updated).catch(() => { storageWarning = "Evento salvo localmente, mas não sincronizado com o banco."; });
    renderDetails(updated);
    showToast("Camarins atualizados.");
    return true;
  }

  function saveRecord() {
    const record = wizard.record;
    const edit = Boolean(record.id);
    const saved = normalizeRecord({
      ...record, id: record.id || ("e-" + newId()),
    });
    const next = edit ? records.map((item) => item.id === saved.id ? saved : item) : [saved, ...records];
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      return formError("O navegador não conseguiu salvar o evento. Libere o armazenamento local e tente novamente.");
    }
    records = next;
    storageWarning = "";
    // Mantém os eventos sincronizados entre celular e computador.
    // A cópia local continua sendo salva primeiro para não perder trabalho
    // quando estiver temporariamente sem internet.
    window.ProduzCloud?.save(saved).catch((error) => {
      console.error("Falha ao sincronizar evento com o Supabase", error);
      storageWarning = "Evento salvo neste dispositivo, mas não sincronizado com o banco.";
      showToast("Supabase: " + (error.message || "não foi possível salvar"));
      renderRoute(false);
    });
    showToast(edit ? "Alterações salvas." : "Evento criado.");
    location.hash = wizard.section ? sectionHref(saved, wizard.section) : eventHref(saved);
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
    if (button.dataset.action === "effects-schedule") {
      const id = location.hash.match(/^#evento\/([^/]+)/)?.[1];
      openEffectsSchedule(wizard?.record || records.find((record) => encodeURIComponent(record.id) === id));
      return;
    }
    if (button.dataset.action === "delete-event") {
      pendingDeleteId = button.dataset.id;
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

  confirmModal.addEventListener("click", (event) => {
    const action = event.target.closest("[data-modal-action]")?.dataset.modalAction;
    if (action === "cancel") {
      confirmModal.hidden = true;
      pendingDeleteId = "";
    }
    if (action === "confirm" && pendingDeleteId) {
      confirmModal.hidden = true;
      const id = pendingDeleteId;
      pendingDeleteId = "";
      const finishDelete = () => {
        records = records.filter((item) => item.id !== id);
        localStorage.setItem(storageKey, JSON.stringify(records));
        showToast("Evento excluído.");
        location.hash = "#eventos";
      };
      if (window.ProduzCloud?.isAuthenticated()) {
        window.ProduzCloud.remove(id).then(finishDelete).catch((error) => {
          showToast("Não foi possível excluir do banco: " + (error.message || "tente novamente"));
        });
      } else finishDelete();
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
    if (laserTotal) laserTotal.textContent = ((next.laserActive ? next.laserMachines : 0) * 1200).toLocaleString("pt-BR", {style: "currency", currency: "BRL"});
  }

  window.addEventListener("hashchange", () => {
    if (window.ProduzCloud?.isAuthenticated()) renderRoute();
  });
  if (window.ProduzCloud?.isAuthenticated()) renderRoute(false);
})();
