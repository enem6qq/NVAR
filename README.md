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

Im Entwicklungsmodus wird beim ersten Start eine lokale Demo-Datenbank (`data/pglite`) angelegt – keine Installation nötig.
Das Dashboard-Passwort ist ohne `DASHBOARD_PASSWORD` in der Entwicklung `nvar`.

## Technik

- Next.js 15 (App Router, Server Actions), TypeScript, Tailwind CSS 4
- next-intl (Sprachen + RTL), three.js / react-three-fiber (Konfigurator)
- **Postgres**: auf Vercel über Neon (`DATABASE_URL`), lokal ohne Einrichtung über eingebettetes PGlite (`data/pglite`)
- **Aufmaß-Fotos**: Vercel Blob (privat, nur eingeloggt über `/uploads/…` abrufbar), lokal `data/uploads`.
  Fotos werden schon im Browser auf max. 1600 px verkleinert.
- Schriften selbst gehostet (Archivo, Vazirmatn für Arabisch/Kurdisch)

Wichtige Dateien: `src/lib/db.ts` (Verbindung + Schema), `src/lib/repo.ts` (Abfragen),
`src/lib/actions-dashboard.ts` (Dashboard-Aktionen), `src/lib/catalog.ts` (Dekore, Griffe, Spülen),
`src/lib/projects.ts` (Referenzen), `src/components/configurator/`.

## Deployment auf Vercel

1. vercel.com → **Add New → Project** → GitHub-Repo `NVAR` importieren (Framework: Next.js, nichts ändern).
2. Im Projekt unter **Storage**:
   - **Neon (Postgres)** anlegen und verbinden → setzt `DATABASE_URL` automatisch
   - **Blob** anlegen und verbinden → setzt `BLOB_READ_WRITE_TOKEN` automatisch
   - als Region jeweils Frankfurt wählen (passt zu `vercel.json` → `fra1`, am nächsten zum Irak)
3. Unter **Settings → Environment Variables**: `DASHBOARD_PASSWORD`, `SESSION_SECRET`, die `NEXT_PUBLIC_*`-Kontaktdaten
   und für Testumgebungen optional `NVAR_DEMO_DATA=1`.
4. **Redeploy**. Die Tabellen legt die App beim ersten Aufruf selbst an.

Danach erzeugt jeder Push automatisch ein Deployment: der `main`-Branch → Produktion, jeder andere Branch → eigene Vorschau-URL.

Alternativ läuft die App per `Dockerfile` auf jedem Server (dann mit `DATABASE_URL` oder eingebettetem PGlite auf einem Volume).

## E-Mail bei neuen Anfragen

Jede Anfrage, Terminbuchung und gesendete Konfiguration wird im Dashboard gespeichert und zusätzlich per E-Mail
verschickt, sobald `RESEND_API_KEY` gesetzt ist (Empfänger: `NOTIFY_EMAIL`).
Ohne verifizierte Domain stellt Resend nur an die Adresse zu, mit der das Resend-Konto angelegt wurde –
das Konto also mit der Empfänger-Adresse anlegen.

## Planer fürs Team

`/de/dashboard/planner`: Küche in Gerade/L/U mit Insel, Schränke einzeln (Typ + Breite, Geräte), freie Farben,
Entwürfe am Auftrag speichern, Bild-Export. Kunden sehen im öffentlichen Konfigurator nur die einfache Variante.

## Dateien & 3D-Modelle (SketchUp)

Pro Auftrag lassen sich Dateien ablegen (`.skp`, `.pdf`, `.dwg`, Bilder … bis 50 MB). Der Browser lädt direkt in
Supabase Storage hoch (signierte Upload-Adresse), dadurch gilt das 4,5-MB-Limit von Vercel nicht.
3D-Modelle im Format `.glb` (aus SketchUp: Datei → Exportieren → 3D-Modell → glTF/GLB) werden im Auftrag drehbar
angezeigt und können mit „Auf Website zeigen“ auf der Projektseite veröffentlicht werden.

## Offene Punkte

- Echte Kontaktdaten (Telefon, WhatsApp, E-Mail, Werkstatt-Adresse) über `.env` setzen
- Fotos von **Küchen und Schränken** fehlen noch (aktuell nur Tische/Wohnmöbel) – bis dahin Materialmuster als Platzhalter
- Arabisch & Sorani von Muttersprachlern prüfen und vervollständigen
- Einzelne Mitarbeiter-Logins mit Rollen statt gemeinsamem Passwort
- Offline-Modus (PWA) fürs Aufmaß auf Baustellen ohne Netz
- Impressum/Datenschutz
