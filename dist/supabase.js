(function () {
  "use strict";

  const url = "https://hglpywjyfxdimynriajy.supabase.co";
  const key = "sb_publishable_Nih8t1y7ZHsI2FR6aFqN9Q_HKSSqt_r";
  const endpoint = url + "/rest/v1/events";
  const headers = {
    apikey: key,
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
  };

  function rowFor(record) {
    return {
      name: record.name || "Evento sem nome",
      event_date: record.date || null,
      start_time: record.start || null,
      end_time: record.end || null,
      location: record.place || "",
      producer: record.producer || "",
      producer_phone: record.phone || "",
      whatsapp_group_url: record.group || "",
      status: record.status || "Em planejamento",
      data: record,
    };
  }

  async function request(path, options = {}) {
    const response = await fetch(endpoint + path, { ...options, headers: { ...headers, ...(options.headers || {}) } });
    if (!response.ok) throw new Error("Supabase " + response.status);
    return response.status === 204 ? null : response.json();
  }

  window.ProduzCloud = {
    async pull() {
      const rows = await request("?select=data&order=created_at.asc");
      return rows.map((row) => row.data).filter((record) => record && record.id);
    },
    async save(record) {
      const filter = "?data->>id=eq." + encodeURIComponent(record.id);
      const existing = await request(filter + "&select=id");
      const payload = JSON.stringify(rowFor(record));
      if (existing.length) {
        await request(filter, { method: "PATCH", body: payload });
      } else {
        await request("", { method: "POST", headers: { Prefer: "return=minimal" }, body: payload });
      }
    },
    async remove(recordId) {
      await request("?data->>id=eq." + encodeURIComponent(recordId), { method: "DELETE" });
    },
  };
})();
