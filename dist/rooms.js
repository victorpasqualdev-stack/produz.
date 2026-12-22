(function () {
  "use strict";

  const spaces = ["Camarim Principal", "Camarim 1", "Camarim 2", "Camarim 7", "Camarim 1 e 2"];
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
      artistId: String(room.artistId || ""),
      kitchenTime: String(room.kitchenTime || ""),
      deliveryTime: deliveryTime(headline(line, String(room.artistId || ""))?.[1]),
    }));
  }

  function headline(line, id) {
    return line.find((item) => item[3] && item[4] === id);
  }

  window.ProduzRooms = function ({ content, escapeHTML, orderedLine, formatTimeInput, getRecord, saveRooms, editLine }) {
    const dialog = document.getElementById("roomDialog");
    const form = document.getElementById("roomForm");
    const fields = form.elements;
    const artistChoices = form.querySelector(".room-artists");
    const spaceChoices = form.querySelector(".room-spaces");
    const error = document.getElementById("roomError");
    let editing = null;

    function card(record, room, index, editable) {
      const artist = headline(record.line, room.artistId);
      const delivery = deliveryTime(artist?.[1]);
      const previousDay = delivery && delivery > artist[1];
      const label = [room.name, ...room.joined].join(" + ");
      const hour = (title, value) => '<div><dt>' + title + '</dt><dd>' + escapeHTML(value || "A definir") + '</dd></div>';
      return '<article class="room-card" data-room-index="' + index + '">' +
        '<div class="room-card-head"><h3>' + escapeHTML(label) + '</h3><span class="badge planned">' + room.occupant + '</span></div>' +
        (artist ? '<p class="room-occupant">' + escapeHTML(artist[0]) + '</p>' :
          '<p class="room-warning">A atração saiu dos headlines. Edite o camarim para escolher outro artista ou remova a reserva.</p>') +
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
      const artists = orderedLine(record).filter(({ item }) => item[3]);
      const order = artists.map(({ item }) => item[4]);
      const list = record.rooms.map((room, index) => ({ room, index }))
        .sort((a, b) => order.indexOf(a.room.artistId) - order.indexOf(b.room.artistId))
        .map(({ room, index }) => card(record, room, index, editable)).join("");
      const toolbar = '<div class="room-toolbar"><span class="muted">' + count + (count === 1 ? ' reserva' : ' reservas') + '</span>' +
        (artists.length ? '<button class="button primary" type="button" data-room-action="add">＋ Adicionar camarim</button>' :
          '<button class="button secondary" type="button" data-room-action="line">Editar line-up</button>') + '</div>';
      const empty = '<div class="room-empty"><h3>Nenhum camarim configurado</h3>' +
        '<p class="muted">Reserve um espaço para o artista ou para a equipe. Você pode fazer isso depois.</p></div>';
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
      updateTimes(headline(record.line, selected));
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
      if (field.name === "roomArtist") updateTimes(headline(editing.record.line, field.value));
      if (field.name === "roomName") renderSpaceOptions(checkedSpaces());
      if (field.name === "joined") updateSpaceOptions();
    });
    form.addEventListener("click", (event) => {
      if (event.target.closest("[data-close-room]")) dialog.close();
    });
    form.addEventListener("submit", (event) => {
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
        kitchenTime: fields.kitchenTime.value, deliveryTime: deliveryTime(artist[1]),
      };
      if (!saveRooms(record, rooms)) return invalid("Não foi possível salvar o camarim. Verifique o espaço no navegador.");
      dialog.close();
      content.querySelector('[data-room-index="' + index + '"] [data-room-action="edit"]')?.focus({ preventScroll: true });
    });

    content.addEventListener("click", (event) => {
      const button = event.target.closest("[data-room-action]");
      if (!button) return;
      const record = getRecord(button.closest("[data-room-event]").dataset.roomEvent);
      if (!record) return;
      const action = button.dataset.roomAction;
      if (action === "line") return editLine(record);
      if (action === "add") return open(record, record.rooms.length);
      const article = button.closest("[data-room-index]");
      const index = Number(article.dataset.roomIndex);
      if (action === "edit") return open(record, index);
      if (action === "confirm") {
        if (saveRooms(record, record.rooms.filter((_, i) => i !== index))) {
          content.querySelector(".room-toolbar button")?.focus({ preventScroll: true });
        }
        return;
      }
      article.querySelector(".room-card-actions").hidden = action === "remove";
      article.querySelector(".room-delete").hidden = action !== "remove";
      article.querySelector(action === "remove" ? '[data-room-action="cancel"]' : '[data-room-action="remove"]').focus();
    });

    return {
      render, normalize,
      hasUnassigned: (record) => record.rooms.some((room) => !headline(record.line, room.artistId)),
      close() { if (dialog.open) dialog.close(); },
    };
  };
})();
