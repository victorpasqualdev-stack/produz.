(function () {
  "use strict";

  const url = "https://hglpywjyfxdimynriajy.supabase.co";
  const key = "sb_publishable_Nih8t1y7ZHsI2FR6aFqN9Q_HKSSqt_r";
  const client = window.supabase.createClient(url, key, {
    auth: {
      storageKey: "produz-supabase-session",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
    global: {
      fetch(input, init) {
        // An expired session must never turn an event request into anonymous access.
        if (String(input).startsWith(url + "/rest/v1/")) {
          const token = new Headers(init.headers).get("Authorization");
          if (!token || token === "Bearer " + key) throw new Error("Session required");
          return fetch(input, { ...init, cache: "no-store" });
        }
        return fetch(input, init);
      },
    },
  });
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

  function fromRow(row) {
    return { ...row.data, dbId: row.id };
  }

  function currentRow(query, record) {
    // Atomic comparison also covers events created before revisions existed.
    const byId = query.eq("id", record.dbId);
    return record.revision
      ? byId.eq("data->>revision", record.revision)
      : byId.is("data->>revision", null);
  }

  async function commit(query) {
    const { data, error } = await query.select("id,data").abortSignal(AbortSignal.timeout(20000));
    if (error) throw error;
    if (data?.length !== 1) throw new Error("conflict");
    return fromRow(data[0]);
  }

  const feeColumns = "id,house,fee_date,description,amount_cents,received,revision";

  window.ProduzCloud = {
    onSession(listener) {
      client.auth.onAuthStateChange((event, session) => {
        // Leave the auth lock before starting queries or subscriptions.
        setTimeout(() => listener(session?.user?.id || null), 0);
      });
    },

    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },

    async signOut() {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    },

    subscribe(refresh, table = "events") {
      let stopped = false;
      let pending;
      let fallback;
      const changed = () => {
        if (stopped || pending) return;
        pending = setTimeout(() => {
          pending = null;
          if (!stopped) refresh();
        }, 100);
      };
      const reconcile = (connected) => {
        clearInterval(fallback);
        // Recover a missed change after a network interruption or a sleeping tab.
        fallback = setInterval(() => {
          if (document.visibilityState === "visible") changed();
        }, connected ? 60000 : 5000);
      };
      reconcile(false);
      // Never apply socket payloads to the UI. Re-read the authorized rows,
      // including when the last event was deleted on another device.
      const database = client.channel("produz:postgres:" + table)
        .on("postgres_changes", { event: "*", schema: "public", table }, changed)
        .subscribe((state) => {
          if (stopped) return;
          reconcile(state === "SUBSCRIBED");
          if (state === "SUBSCRIBED") changed();
        });
      return () => {
        stopped = true;
        clearTimeout(pending);
        clearInterval(fallback);
        client.removeChannel(database);
      };
    },

    async pull() {
      const events = [];
      const size = 500;
      for (let start = 0; ; start += size) {
        const { data, error } = await client.from("events").select("id,data")
          .order("created_at").order("id").range(start, start + size - 1)
          .abortSignal(AbortSignal.timeout(15000));
        if (error) throw error;
        events.push(...data.filter(row => row.data?.id).map(fromRow));
        if (data.length < size) return events;
      }
    },

    save(record) {
      const { dbId, ...data } = record;
      const payload = rowFor({ ...data, revision: crypto.randomUUID() });
      const events = client.from("events");
      if (dbId) return commit(currentRow(events.update(payload), record));
      // Reuse the same primary key on retries, including after a lost response.
      return commit(events.insert({ ...payload, id: record.id.slice(2) }));
    },

    remove(record) {
      return commit(currentRow(client.from("events").delete(), record));
    },

    async pullFees(userId) {
      const fees = [];
      const size = 500;
      for (let start = 0; ; start += size) {
        const { data, error } = await client.from("personal_fees").select(feeColumns)
          .eq("owner_id", userId).order("fee_date", { ascending: false }).order("id")
          .range(start, start + size - 1).abortSignal(AbortSignal.timeout(15000));
        if (error) throw error;
        fees.push(...data);
        if (data.length < size) return fees;
      }
    },

    async writeFee(userId, { id, revision }, values) {
      const fees = client.from("personal_fees");
      let query;
      if (revision) {
        const change = values === null ? fees.delete() : fees.update({ ...values, revision: crypto.randomUUID() });
        query = change.eq("owner_id", userId).eq("id", id).eq("revision", revision);
      } else {
        if (!values) throw new Error("conflict");
        query = fees.insert({ ...values, id, owner_id: userId });
      }
      const { data, error } = await query.select(feeColumns).abortSignal(AbortSignal.timeout(20000));
      if (error) throw error;
      if (data?.length !== 1) throw new Error("conflict");
      return data[0];
    },
  };
})();
