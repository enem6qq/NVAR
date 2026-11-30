# NVAR – Website, 3D-Konfigurator & Firmen-Dashboard

Website für **NVAR** (Möbel nach Maß & Montage, Sulaimaniyya / Region Kurdistan, Irak).

| Bereich | Pfad | Inhalt |
|---|---|---|
| Startseite | `/de` | Hero, Leistungen, Projekte, Ablauf, Materialien, Kontakt |
| Projekte | `/de/projects` | Referenzgalerie mit Filter, „So etwas anfragen“ |
| Konfigurator | `/de/configurator` | 3D-Planer: Schrank, Tisch (Lamellen/Konus/Beine), Küchenzeile mit Spülen aus dem Lieferantenkatalog |
| Kontakt | `/de/contact` | Anfrage oder Terminbuchung (Slots Sa–Do, Freitag geschlossen) |
| Dashboard | `/de/dashboard` | Anfragen, Aufträge, Aufmaß (inkl. Fotos), Angebot, Zahlungen, Termine, Kunden |

Sprachen: `de` und `en` vollständig; `ar` und `ckb` (Sorani) als **Entwurf** mit Rechts-nach-links-Layout.
Fehlende Texte fallen auf Englisch zurück. Alle Texte liegen in `messages/*.json`.

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Werte anpassen
npm run dev                  # http://localhost:3000
```

Im Entwicklungsmodus wird beim ersten Start eine Demo-Datenbank (`data/nvar.db`) angelegt.
Das Dashboard-Passwort ist ohne `DASHBOARD_PASSWORD` in der Entwicklung `nvar`.

## Technik

- Next.js 15 (App Router, Server Actions), TypeScript, Tailwind CSS 4
- next-intl (Sprachen + RTL), three.js / react-three-fiber (Konfigurator)
- SQLite (better-sqlite3), Datei `data/nvar.db`; Aufmaß-Fotos in `data/uploads` (nur eingeloggt abrufbar)
- Schriften selbst gehostet (Archivo, Vazirmatn für Arabisch/Kurdisch) – keine Google-Abhängigkeit

Wichtige Dateien: `src/lib/repo.ts` (Datenzugriff), `src/lib/actions-dashboard.ts` (Dashboard-Aktionen),
`src/lib/catalog.ts` (Dekore, Griffe, Spülen), `src/lib/projects.ts` (Referenzen), `src/components/configurator/`.

## Produktion

Die App braucht **dauerhaften Speicher** (SQLite + Fotos). Empfohlen: kleiner VPS (z. B. Hetzner, ~5 €/Monat)
mit Docker und davor Cloudflare (kostenlos, HTTPS + CDN):

```bash
docker build -t nvar .
docker run -d -p 3000:3000 -v nvar-data:/data \
  -e DASHBOARD_PASSWORD=... -e SESSION_SECRET=$(openssl rand -hex 32) \
  -e NEXT_PUBLIC_PHONE="+964 ..." -e NEXT_PUBLIC_WHATSAPP=964... nvar
```

Vercel eignet sich in dieser Form **nicht** (kein dauerhaftes Dateisystem). Dafür müsste die Datenbank auf
Postgres (z. B. Neon/Supabase) und die Fotos auf einen Objektspeicher umgestellt werden; nötig ist dann nur ein Austausch von `src/lib/db.ts` und `src/lib/repo.ts`.

Pflicht-Variablen in Produktion: `DASHBOARD_PASSWORD`, `SESSION_SECRET`. Demo-Daten nur mit `NVAR_DEMO_DATA=1`.

## Offene Punkte

- Echte Kontaktdaten (Telefon, WhatsApp, E-Mail, Werkstatt-Adresse) über `.env` setzen
- Fotos von **Küchen und Schränken** fehlen noch (aktuell nur Tische/Wohnmöbel) – bis dahin Materialmuster als Platzhalter
- Arabisch & Sorani von Muttersprachlern prüfen und vervollständigen
- Einzelne Mitarbeiter-Logins mit Rollen statt gemeinsamem Passwort
- Offline-Modus (PWA) fürs Aufmaß auf Baustellen ohne Netz
- Impressum/Datenschutz
