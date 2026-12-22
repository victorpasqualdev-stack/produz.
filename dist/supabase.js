(function () {
  "use strict";

  const url = "https://hglpywjyfxdimynriajy.supabase.co";
  const key = "sb_publishable_Nih8t1y7ZHsI2FR6aFqN9Q_HKSSqt_r";
  const endpoint = url + "/rest/v1/events";
  const authEndpoint = url + "/auth/v1";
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
    const session = JSON.parse(localStorage.getItem("produz-supabase-session") || "null");
    const response = await fetch(endpoint + path, {
      ...options,
      headers: { ...headers, ...(session?.access_token ? { Authorization: "Bearer " + session.access_token } : {}), ...(options.headers || {}) },
    });
    if (!response.ok) {
      let detail = "";
      try { const body = await response.json(); detail = body.message || body.error_description || body.hint || ""; } catch (_) {}
      throw new Error("Supabase " + response.status + (detail ? ": " + detail : ""));
    }
    return response.status === 204 ? null : response.json();
  }

  window.ProduzCloud = {
    isAuthenticated() {
      return Boolean(localStorage.getItem("produz-supabase-session"));
    },
    async signIn(email, password) {
      const response = await fetch(authEndpoint + "/token?grant_type=password", {
        method: "POST",
        headers: { apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error_description || data.msg || "Não foi possível entrar.");
      localStorage.setItem("produz-supabase-session", JSON.stringify(data));
      return data;
    },
    async signOut() {
      const session = JSON.parse(localStorage.getItem("produz-supabase-session") || "null");
      if (session?.access_token) {
        await fetch(authEndpoint + "/logout", {
          method: "POST",
          headers: { ...headers, Authorization: "Bearer " + session.access_token },
        }).catch(() => {});
      }
      localStorage.removeItem("produz-supabase-session");
    },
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
