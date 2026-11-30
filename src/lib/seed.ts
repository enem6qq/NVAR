import type Database from "better-sqlite3";

// Demo-Daten, damit das Dashboard beim ersten Start nicht leer ist.
export function seedDemo(db: Database.Database) {
  const day = (offset: number, time = "10:00") => {
    const d = new Date(Date.now() + offset * 86400000);
    return `${d.toISOString().slice(0, 10)}T${time}:00+03:00`;
  };
  const tx = db.transaction(() => {
    const cust = db.prepare(
      "INSERT INTO customers (name, phone, email, address, city) VALUES (?,?,?,?,?)",
    );
    const c = [
      ["Karwan Ahmed", "+964 770 123 4567", null, "Bakhtiari, Str. 12, Haus 4", "Sulaymaniyah"],
      ["Shilan Omer", "+964 750 222 3344", "shilan@example.com", "Raparin, Gasse 3", "Sulaymaniyah"],
      ["Hemin Rasul", "+964 771 555 8811", null, "Salim Street, Gebäude Azadi, 5. OG", "Sulaymaniyah"],
      ["Dilan Aziz", "+964 750 909 1212", null, "Sarchinar, Villa 27", "Sulaymaniyah"],
      ["Soran Kareem", "+964 770 444 0000", null, "Kani Askan, Str. 40", "Sulaymaniyah"],
    ].map((r) => Number(cust.run(...r).lastInsertRowid));

    const order = db.prepare(
      "INSERT INTO orders (number, customer_id, title, address, status, currency, due_date, notes) VALUES (?,?,?,?,?,?,?,?)",
    );
    const o1 = Number(order.run("NV-2026-001", c[0], "Küche + Esstisch Lamellen", "Bakhtiari, Str. 12, Haus 4", "production", "USD", day(12).slice(0, 10), "Esche schwarz gebeizt, Arbeitsplatte Marmor-Optik").lastInsertRowid);
    const o2 = Number(order.run("NV-2026-002", c[1], "Einbauschrank Schlafzimmer", "Raparin, Gasse 3", "quote", "IQD", null, "Kunde wünscht Kaschmir matt, Griffe schwarz").lastInsertRowid);
    const o3 = Number(order.run("NV-2026-003", c[2], "TV-Lowboard + Couchtische", "Salim Street, Gebäude Azadi, 5. OG", "install", "USD", day(2).slice(0, 10), null).lastInsertRowid);
    const o4 = Number(order.run("NV-2026-004", c[3], "Komplette Küche Villa", "Sarchinar, Villa 27", "measure", "USD", null, "Aufmaß am Termin, Wasseranschluss links").lastInsertRowid);
    const o5 = Number(order.run("NV-2025-019", c[4], "Couchtisch-Set Eiche", "Kani Askan, Str. 40", "done", "IQD", day(-20).slice(0, 10), null).lastInsertRowid);

    const meas = db.prepare(
      "INSERT INTO measurements (order_id, room, item_type, width_cm, height_cm, depth_cm, quantity, decor, notes, measured_by) VALUES (?,?,?,?,?,?,?,?,?,?)",
    );
    meas.run(o1, "Küche", "kitchen_base", 360, 90, 60, 1, "ash_black", "Fenster bei 140–260 cm, Spüle unter Fenster", "Aram");
    meas.run(o1, "Küche", "kitchen_wall", 240, 72, 35, 1, "ash_black", "Dunstabzug mittig", "Aram");
    meas.run(o1, "Esszimmer", "table", 200, 76, 100, 1, "ash_black", "Lamellen-Fuß wie Referenz PB2", "Aram");
    meas.run(o2, "Schlafzimmer", "wardrobe", 280, 260, 62, 1, "cashmere", "Decke uneben (±1,5 cm), Steckdose rechts bei 30 cm", "Rebaz");
    meas.run(o3, "Wohnzimmer", "tv_unit", 200, 55, 45, 1, "walnut", null, "Aram");
    meas.run(o3, "Wohnzimmer", "table", 110, 35, 110, 1, "walnut", "Rund, Lamellenfuß", "Aram");

    const qi = db.prepare("INSERT INTO quote_items (order_id, description, qty, unit_price) VALUES (?,?,?,?)");
    qi.run(o1, "Küchenunterschränke inkl. Montage (lfm)", 3.6, 420);
    qi.run(o1, "Hängeschränke (lfm)", 2.4, 300);
    qi.run(o1, "Granitspüle Thorax Pulya", 1, 180);
    qi.run(o1, "Esstisch 200×100, Lamellenfuß, Esche schwarz", 1, 950);
    qi.run(o2, "Einbauschrank 280×260, 4 Türen, Kaschmir matt", 1, 2450000);
    qi.run(o3, "TV-Lowboard 200 cm Nussbaum", 1, 520);
    qi.run(o3, "Couchtisch rund Ø110, Lamellenfuß", 1, 390);
    qi.run(o5, "Couchtisch-Set (3-teilig) Eiche", 1, 1350000);

    const pay = db.prepare("INSERT INTO payments (order_id, amount, method, paid_at, note) VALUES (?,?,?,?,?)");
    pay.run(o1, 1500, "cash", day(-15).slice(0, 10), "Anzahlung 50 %");
    pay.run(o3, 450, "fib", day(-9).slice(0, 10), "Anzahlung");
    pay.run(o5, 1350000, "cash", day(-20).slice(0, 10), "Komplett bei Lieferung");

    const ev = db.prepare("INSERT INTO order_events (order_id, text, at) VALUES (?,?,?)");
    ev.run(o1, "Auftrag angelegt", day(-18).replace("T", " ").slice(0, 19));
    ev.run(o1, "Angebot bestätigt, Anzahlung erhalten", day(-15).replace("T", " ").slice(0, 19));
    ev.run(o1, "Status → In Produktion", day(-10).replace("T", " ").slice(0, 19));

    const inq = db.prepare(
      "INSERT INTO inquiries (name, phone, email, address, category, message, preferred_contact, source, status, config_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
    );
    inq.run("Nazdar Jalal", "+964 750 111 2233", null, "Goizha, Str. 8", "kitchen", "Wir bauen gerade, brauchen eine Küche ca. 4 m L-Form. Wann können Sie messen?", "whatsapp", "web", "new", null, day(0).replace("T", " ").slice(0, 19));
    inq.run("Rebwar Hassan", "+964 771 333 9090", "rebwar@example.com", "Tasluja", "wardrobe", "Konfiguration aus dem Online-Planer.", "phone", "configurator", "new",
      JSON.stringify({ type: "wardrobe", width: 240, height: 250, depth: 60, doors: 4, decor: "walnut", handle: "bar_black" }), day(-1).replace("T", " ").slice(0, 19));
    inq.run("Aveen Mahmud", "+964 770 888 1010", null, "Azadi Park, Haus 2", "table", "Runder Esstisch wie auf Ihrer Seite (Lamellen), Ø 120.", "phone", "phone", "contacted", null, day(-3).replace("T", " ").slice(0, 19));

    const appt = db.prepare(
      "INSERT INTO appointments (order_id, inquiry_id, name, phone, address, starts_at, kind, status, assignee, notes) VALUES (?,?,?,?,?,?,?,?,?,?)",
    );
    appt.run(o4, null, "Dilan Aziz", "+964 750 909 1212", "Sarchinar, Villa 27", day(1, "11:00"), "measure", "confirmed", "Aram", "Laser + Tablet mitnehmen");
    appt.run(o3, null, "Hemin Rasul", "+964 771 555 8811", "Salim Street, Gebäude Azadi, 5. OG", day(2, "09:00"), "install", "confirmed", "Rebaz", "Aufzug vorher reservieren");
    appt.run(null, 1, "Nazdar Jalal", "+964 750 111 2233", "Goizha, Str. 8", day(3, "15:00"), "measure", "requested", null, null);
  });
  tx();
}
