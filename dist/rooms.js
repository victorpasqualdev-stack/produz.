(function () {
  "use strict";

  const spaces = ["Camarim Principal", "Camarim 1", "Camarim 2", "Camarim 7", "Camarim 1 e 2", "Pátio"];
  const parts = (name) => name === "Camarim 1 e 2" ? ["Camarim 1", "Camarim 2"] : [name];
  const overlap = (a, b) => parts(a).some((part) => parts(b).includes(part));

  function joinedSpaces(name, selected) {
    const joined = [];
    for (const space of Array.isArray(selected) ? selected : []) {
      if (spaces.includes(space) && ![name, ...joined].some((other) => overlap(space, other))) joined.push(space);
    }
    return joined;
  }

  function deliveryTime(showTime) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(showTime);
    if (!match) return "";
    const hour = (Number(match[1]) + 24 - 2) % 24;
    return String(hour).padStart(2, "0") + ":" + match[2];
  }

  function normalize(rooms, line) {
    if (!Array.isArray(rooms)) return [];
    return rooms.filter((room) => spaces.includes(room?.name)).map((room) => ({
      name: room.name,
      joined: joinedSpaces(room.name, room.joined),
      occupant: room.occupant === "Equipe" ? "Equipe" : "Artista",
      scheduleOccupant: String(room.scheduleOccupant || "").trim(),
      observation: String(room.observation || "").trim(),
      artistId: String(room.artistId || ""),
      kitchenTime: String(room.kitchenTime || ""),
      deliveryTime: deliveryTime(headline(line, String(room.artistId || ""))?.[1]),
    }));
  }

  function headline(line, id) {
    return line.find((item) => item[3] && item[4] === id);
  }

  function defaultOccupant(artist, type) {
    if (!artist) return "";
    return (type === "Equipe" ? "Equipe " : "") + artist[0];
  }

  function roomLabel(room) {
    return [room.name, ...room.joined].join(" + ");
  }

  function scheduleHour(minutes) {
    const clock = ((minutes % 1440) + 1440) % 1440;
    const remainder = clock % 60;
    return Math.floor(clock / 60) + "h" + (remainder ? String(remainder).padStart(2, "0") : "");
  }

  function orderedRooms(record, line) {
    const order = new Map(line.map(({ item }, index) => [item[4], index]));
    return record.rooms.map((room, index) => ({ room, index }))
      .sort((a, b) => (order.get(a.room.artistId) ?? -1) - (order.get(b.room.artistId) ?? -1));
  }

  window.ProduzRooms = function ({ content, escapeHTML, orderedLine, timelinePosition, timeInMinutes, formatTimeInput, getRecord, saveRooms, writeError, editLine }) {
    const dialog = document.getElementById("roomDialog");
    const form = document.getElementById("roomForm");
    const fields = form.elements;
    const artistChoices = form.querySelector(".room-artists");
    const spaceChoices = form.querySelector(".room-spaces");
    const error = document.getElementById("roomError");
    const scheduleDialog = document.getElementById("scheduleDialog");
    const scheduleText = document.getElementById("scheduleText");
    const scheduleStatus = document.getElementById("scheduleStatus");
    let editing = null;

    function buildSchedule(record) {
      const line = orderedLine(record);
      const date = record.date.split("-").reverse().join("/");
      const rows = ["*" + record.name.toLocaleUpperCase("pt-BR") + " - " + date + "*", "", "*LINE:*"];
      for (const { item } of line) {
        rows.push(item[1] + " - " + item[2] + " " + item[0].toLocaleUpperCase("pt-BR"));
      }

      rows.push("", "Camarins:");
      const times = new Map();
      for (const { room } of orderedRooms(record, line)) {
        const artist = headline(record.line, room.artistId);
        if (!artist) continue;
        const isTeam = room.occupant === "Equipe";
        const name = room.scheduleOccupant || artist[0];
        const occupant = isTeam ? "Equipe " + name.replace(/^Equipe\s+/i, "") : name;
        const timeLabel = isTeam ? occupant : "Camarim " + occupant;
        rows.push(roomLabel(room) + " - " + occupant);

        // Each call belongs to the day of its show or the preceding night, even before doors open.
        const show = timelinePosition(record, artist[1]);
        const addTime = (time, type) => {
          if (!time) return;
          const beforeShow = (timeInMinutes(artist[1]) - timeInMinutes(time) + 1440) % 1440;
          const minute = show - beforeShow;
          if (!times.has(minute)) times.set(minute, { kitchen: new Set(), delivery: new Set() });
          times.get(minute)[type].add(timeLabel);
        };
        addTime(room.kitchenTime, "kitchen");
        addTime(deliveryTime(artist[1]), "delivery");
      }
      rows.push("", "Horários:");
      for (const [minute, group] of [...times].sort(([a], [b]) => a - b)) {
        const hour = scheduleHour(minute);
        if (group.kitchen.size) rows.push("*" + hour + " Cozinha sobe - " + [...group.kitchen].join(", ") + "*");
        if (group.delivery.size) rows.push(hour + " Entrega camarins: " + [...group.delivery].join(", "));
      }
      const observations = orderedRooms(record, line).map(({ room }) => {
        const artist = headline(record.line, room.artistId);
        return artist && room.observation ? artist[0] + " - " + room.observation : "";
      }).filter(Boolean);
      if (observations.length) rows.push("", "Observações:", ...observations);
      return rows.join("\n");
    }

    function openSchedule(record) {
      scheduleText.value = buildSchedule(record);
      scheduleStatus.textContent = "";
      scheduleDialog.showModal();
      scheduleText.scrollTop = 0;
    }

    document.getElementById("closeSchedule").addEventListener("click", () => scheduleDialog.close());
    scheduleText.addEventListener("input", () => { scheduleStatus.textContent = ""; });
    document.getElementById("copySchedule").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(scheduleText.value);
      } catch {
        scheduleText.focus();
        scheduleText.select();
        try {
          if (!document.execCommand("copy")) throw new Error();
        } catch {
          scheduleStatus.textContent = "Texto selecionado. Use a opção Copiar do seu dispositivo.";
          return;
        }
      }
      scheduleStatus.textContent = "Cronograma copiado!";
    });

    function card(record, room, index, editable) {
      const artist = headline(record.line, room.artistId);
      const delivery = deliveryTime(artist?.[1]);
      const previousDay = delivery && delivery > artist[1];
      const label = roomLabel(room);
      const hour = (title, value) => '<div><dt>' + title + '</dt><dd>' + escapeHTML(value || "A definir") + '</dd></div>';
      return '<article class="room-card" data-room-index="' + index + '">' +
        '<div class="room-card-head"><h3>' + escapeHTML(label) + '</h3><span class="badge planned">' + room.occupant + '</span></div>' +
        (artist ? '<p class="room-occupant">' + escapeHTML(room.scheduleOccupant || artist[0]) + '</p>' +
          (room.scheduleOccupant ? '<small class="muted">' + escapeHTML(artist[0]) + '</small>' : '') :
          '<p class="room-warning">A atração saiu dos headlines. Edite o camarim para escolher outro artista ou remova a reserva.</p>') +
        (room.observation ? '<p class="room-observation"><strong>Observações:</strong> ' + escapeHTML(room.observation) + '</p>' : '') +
        '<dl class="room-hours">' + hour("Horário do show", artist?.[1]) + hour("Cozinha sobe", room.kitchenTime) +
        hour("Entrega do camarim" + (previousDay ? '<small class="muted">Dia anterior ao show</small>' : ''), delivery) + '</dl>' +
        (editable ? '<div class="room-card-actions">' +
          (record.line.some((item) => item[3]) ? '<button type="button" class="button secondary" data-room-action="edit">Editar</button>' : '') +
          '<button type="button" class="button quiet danger" data-room-action="remove">Remover</button></div>' +
          '<div class="room-delete" hidden><p>Remover a reserva de ' + escapeHTML(label) + '?</p>' +
          '<button type="button" class="button secondary" data-room-action="cancel">Cancelar</button>' +
          '<button type="button" class="button danger" data-room-action="confirm">Confirmar remoção</button></div>' : '') +
        '</article>';
    }

    function render(record, editable = false) {
      const count = record.rooms.length;
      if (!editable && !count) return '<p class="muted">Nenhum camarim configurado.</p>';
      const line = orderedLine(record);
      const artists = line.filter(({ item }) => item[3]);
      const list = orderedRooms(record, line)
        .map(({ room, index }) => card(record, room, index, editable)).join("");
      const toolbar = '<div class="room-toolbar"><span class="muted">' + count + (count === 1 ? ' reserva' : ' reservas') + '</span>' +
        (count ? '<button class="button secondary" type="button" data-room-action="schedule"' +
          (hasUnassigned(record) ? ' disabled' : '') + '>Gerar cronograma</button>' : '') +
        (artists.length ? '<button class="button primary" type="button" data-room-action="add">＋ Adicionar camarim</button>' :
          '<button class="button secondary" type="button" data-room-action="line">Editar line-up</button>') + '</div>';
      const empty = '<div class="room-empty"><h3>Nenhum camarim configurado</h3>' +
        '<p class="muted">Adicione uma reserva para gerar o cronograma. Você também pode fazer isso depois.</p></div>';
      const note = '<p class="room-warning">Marque pelo menos uma atração como headline no line-up para configurar camarins.</p>';
      return '<div data-room-event="' + escapeHTML(record.id) + '">' + (editable ? toolbar : '') +
        (!artists.length ? note : '') + '<div class="room-list">' + (list || empty) + '</div></div>';
    }

    function checkedSpaces() {
      return Array.from(spaceChoices.querySelectorAll("input:checked"), (field) => field.value);
    }

    function updateSpaceOptions() {
      const selected = checkedSpaces();
      for (const field of spaceChoices.querySelectorAll("input")) {
        field.disabled = !field.checked && selected.some((name) => overlap(name, field.value));
      }
    }

    function renderSpaceOptions(selected) {
      const name = fields.roomName.value;
      document.getElementById("roomSharing").hidden = !name;
      const joined = joinedSpaces(name, selected);
      spaceChoices.innerHTML = spaces.filter((space) => !overlap(name, space)).map((space) =>
        '<label class="room-choice"><input type="checkbox" name="joined" value="' + space + '"' +
        (joined.includes(space) ? ' checked' : '') + '><span>' + space + '</span></label>').join("");
      updateSpaceOptions();
    }

    function updateTimes(artist) {
      const show = artist?.[1] || "";
      const delivery = deliveryTime(show);
      fields.showTime.value = show;
      fields.deliveryTime.value = delivery;
      document.getElementById("deliveryNote").textContent = delivery > show
        ? "Entrega automática 2h antes do show, no dia anterior."
        : "Entrega automática 2h antes do show.";
    }

    function updateOccupantHint(artist) {
      fields.scheduleOccupant.placeholder = defaultOccupant(artist, fields.occupant.value) || "Nome e observação";
    }

    function open(record, index) {
      const artists = orderedLine(record).filter(({ item }) => item[3]);
      if (!artists.length) return;
      const room = record.rooms[index];
      editing = { record, index };
      const selected = room?.artistId || (artists.length === 1 ? artists[0].item[4] : "");
      document.getElementById("roomTitle").textContent = room ? "Editar camarim" : "Configurar camarim";
      artistChoices.innerHTML = artists.map(({ item }) =>
        '<label class="room-choice"><input type="radio" required name="roomArtist" value="' + escapeHTML(item[4]) + '"' +
        (item[4] === selected ? ' checked' : '') + '><span>' + escapeHTML(item[0]) + '</span><small>' +
        escapeHTML(item[1].replace(":", "h")) + '</small></label>').join("");
      fields.occupant.value = room?.occupant || "Artista";
      fields.roomName.innerHTML = '<option value="">Selecione o camarim</option>' +
        spaces.map((space) => '<option>' + space + '</option>').join("");
      fields.roomName.value = room?.name || "";
      renderSpaceOptions(room?.joined);
      const artist = headline(record.line, selected);
      updateTimes(artist);
      fields.scheduleOccupant.value = room?.scheduleOccupant || "";
      fields.roomObservation.value = room?.observation || "";
      updateOccupantHint(artist);
      fields.kitchenTime.value = room?.kitchenTime || "";
      error.hidden = true;
      dialog.showModal();
      form.querySelector(".room-dialog-body").scrollTop = 0;
      (artistChoices.querySelector("input:checked") || artistChoices.querySelector("input")).focus({ preventScroll: true });
    }

    function invalid(message, field) {
      error.textContent = message;
      error.hidden = false;
      if (field) field.focus();
    }

    form.addEventListener("input", (event) => {
      error.hidden = true;
      if (event.target.name === "kitchenTime") {
        event.target.value = formatTimeInput(event.target.value);
      }
    });
    form.addEventListener("change", (event) => {
      const field = event.target;
      if (field.name === "roomArtist" || field.name === "occupant") {
        const artist = headline(editing.record.line, artistChoices.querySelector("input:checked")?.value);
        updateOccupantHint(artist);
        if (field.name === "roomArtist") updateTimes(artist);
      }
      if (field.name === "roomName") renderSpaceOptions(checkedSpaces());
      if (field.name === "joined") updateSpaceOptions();
    });
    form.addEventListener("click", (event) => {
      if (event.target.closest("[data-close-room]")) dialog.close();
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!editing || !dialog.open) return;
      const { record, index } = editing;
      const artistId = artistChoices.querySelector("input:checked")?.value;
      const artist = headline(record.line, artistId);
      if (!artist) return invalid("Selecione um headline.", artistChoices.querySelector("input"));
      if (!fields.roomName.value) return invalid("Selecione o camarim.", fields.roomName);
      if (fields.kitchenTime.value && !/^([01]\d|2[0-3]):[0-5]\d$/.test(fields.kitchenTime.value)) {
        return invalid("Informe um horário válido entre 00:00 e 23:59.", fields.kitchenTime);
      }
      const rooms = record.rooms.slice();
      rooms[index] = {
        name: fields.roomName.value, joined: checkedSpaces(), artistId, occupant: fields.occupant.value,
        scheduleOccupant: fields.scheduleOccupant.value.trim(),
        observation: fields.roomObservation.value.trim(),
        kitchenTime: fields.kitchenTime.value, deliveryTime: deliveryTime(artist[1]),
      };
      try {
        if (!await saveRooms(record, rooms)) return;
      } catch (error) {
        return invalid(writeError(error));
      }
      dialog.close();
      content.querySelector('[data-room-index="' + index + '"] [data-room-action="edit"]')?.focus({ preventScroll: true });
    });

    content.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-room-action]");
      if (!button) return;
      const record = getRecord(button.closest("[data-room-event]").dataset.roomEvent);
      if (!record) return;
      const action = button.dataset.roomAction;
      if (action === "schedule") return openSchedule(record);
      if (action === "line") return editLine(record);
      if (action === "add") return open(record, record.rooms.length);
      const article = button.closest("[data-room-index]");
      const index = Number(article.dataset.roomIndex);
      if (action === "edit") return open(record, index);
      if (action === "confirm") {
        try {
          if (await saveRooms(record, record.rooms.filter((_, i) => i !== index))) {
            content.querySelector('.room-toolbar [data-room-action="add"], .room-toolbar [data-room-action="line"]')?.focus({ preventScroll: true });
          }
        } catch (error) {
          const alert = article.querySelector(".room-delete [role=alert]") || document.createElement("p");
          alert.setAttribute("role", "alert");
          alert.textContent = writeError(error);
          article.querySelector(".room-delete").append(alert);
        }
        return;
      }
      article.querySelector(".room-card-actions").hidden = action === "remove";
      article.querySelector(".room-delete").hidden = action !== "remove";
      article.querySelector(action === "remove" ? '[data-room-action="cancel"]' : '[data-room-action="remove"]').focus();
    });

    function hasUnassigned(record) {
      return record.rooms.some((room) => !headline(record.line, room.artistId));
    }

    return {
      render, normalize, hasUnassigned,
      close() {
        if (dialog.open) dialog.close();
        if (scheduleDialog.open) scheduleDialog.close();
      },
    };
  };
})();
