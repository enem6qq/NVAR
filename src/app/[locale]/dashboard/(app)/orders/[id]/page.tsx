import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Phone, MessageCircle, MapPin, Trash2, Box, Camera } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { repo } from "@/lib/repo";
import { money, dateOnly, dateTime, num } from "@/lib/format";
import { telHref, waHref } from "@/lib/site";
import { DECORS } from "@/lib/catalog";
import { encodeConfig, fromMeasurement } from "@/lib/configurator";
import { APPOINTMENT_KINDS, CURRENCIES, ITEM_TYPES, ORDER_STATUSES, PAYMENT_METHODS } from "@/lib/constants";
import {
  addMeasurement, addOrderPhotos, addPayment, addQuoteItem, createAppointment,
  deleteDesign, deleteFile, deleteMeasurement, setFilePublic, unpublishFile, deletePayment, deleteQuoteItem, setAppointmentStatus, updateOrder, updateOrderStatus,
} from "@/lib/actions-dashboard";
import { Badge, Card, Disclosure, Empty } from "@/components/dash/ui";
import { DecorSwatch } from "@/components/DecorSwatch";
import { PrintButton } from "@/components/dash/PrintButton";
import { PhotoInput } from "@/components/dash/PhotoInput";
import { ConfigSummary } from "@/components/dash/ConfigSummary";
import { FileUpload } from "@/components/dash/FileUpload";
import { ModelCard } from "@/components/ModelCard";
import { FILE_EXTENSIONS } from "@/lib/storage";

function DelBtn({ action, id, label }: { action: (fd: FormData) => Promise<void>; id: number; label: string }) {
  return (
    <form action={action} className="no-print">
      <input type="hidden" name="id" value={id} />
      <button aria-label={label} title={label} className="rounded p-1 text-muted hover:bg-bad/10 hover:text-bad"><Trash2 size={15} /></button>
    </form>
  );
}

export default async function OrderPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const o = await repo.order(Number(id));
  if (!o) notFound();
  const t = await getTranslations();
  const td = (k: string, v?: Record<string, string | number>) => t(`dashboard.${k}`, v);
  const [customer, meas, photos, items, pays, appts, events, designs, files] = await Promise.all([
    // (Reihenfolge wie unten)
    repo.customer(o.customer_id).then((c) => c!),
    repo.measurements(o.id),
    repo.photos(o.id),
    repo.quoteItems(o.id),
    repo.payments(o.id),
    repo.appointmentsForOrder(o.id),
    repo.events(o.id),
    repo.designs(o.id),
    repo.files(o.id),
  ]);
  const rooms = Array.from(new Set(meas.map((m) => m.room)));
  const subtotal = items.reduce((s, i) => s + i.qty * i.unit_price, 0);
  const m$ = (n: number) => money(n, o.currency, locale);
  const stepIdx = ORDER_STATUSES.indexOf(o.status as (typeof ORDER_STATUSES)[number]);
  const today = new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);

  return (
    <>
      {/* Kopf */}
      <div className="mb-6">
        <Link href="/dashboard/orders" className="no-print text-sm text-muted hover:text-ink">← {td("orders.title")}</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-muted">{o.number}</p>
            <h1 className="font-display text-3xl font-bold">{o.title}</h1>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <span className="font-semibold">{customer.name}</span>
              <a href={telHref(customer.phone)} className="inline-flex items-center gap-1.5 hover:underline" dir="ltr"><Phone size={14} /> {customer.phone}</a>
              <a href={waHref(`Hallo ${customer.name}, hier ist NVAR (${o.number}) …`, customer.phone)} target="_blank" rel="noopener" className="no-print inline-flex items-center gap-1.5 text-[#128C7E] hover:underline"><MessageCircle size={14} /> WhatsApp</a>
              {o.address && (
                <a href={`https://maps.google.com/?q=${encodeURIComponent(o.address + ", Sulaymaniyah")}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1.5 text-muted hover:underline"><MapPin size={14} /> {o.address}</a>
              )}
            </div>
          </div>
          <PrintButton label={td("measure.print")} />
        </div>

        {/* Status-Leiste */}
        <div className="no-print mt-5 flex gap-1 overflow-x-auto pb-1">
          {ORDER_STATUSES.map((s, i) => (
            <form key={s} action={updateOrderStatus}>
              <input type="hidden" name="id" value={o.id} />
              <input type="hidden" name="status" value={s} />
              <input type="hidden" name="label" value={td(`orderStatus.${s}`)} />
              <button
                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  s === o.status ? (s === "cancelled" ? "bg-bad text-white" : "bg-ink text-paper") : i < stepIdx && o.status !== "cancelled" ? "bg-ink/10 text-ink" : "border border-line text-muted hover:border-ink hover:text-ink"
                }`}
              >
                {i < stepIdx && o.status !== "cancelled" && s !== "cancelled" ? "✓ " : ""}{td(`orderStatus.${s}`)}
              </button>
            </form>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* AUFMASS */}
          <Card title={td("measure.title")} action={<span className="text-xs text-muted">{meas.length}</span>}>
            <p className="no-print mb-4 text-sm text-muted">{td("measure.hint")}</p>
            {meas.length === 0 && <Empty>{td("measure.empty")}</Empty>}
            {rooms.map((room) => (
              <div key={room} className="mb-5">
                <h3 className="eyebrow mb-2">{room}</h3>
                <ul className="divide-y divide-line rounded-xl border border-line">
                  {meas.filter((m) => m.room === room).map((m) => {
                    const cfg = fromMeasurement(m);
                    const mPhotos = photos.filter((p) => p.measurement_id === m.id);
                    return (
                      <li key={m.id} className="p-3">
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="font-semibold">{t(`itemTypes.${m.item_type}`)}{m.quantity > 1 && ` ×${m.quantity}`}</span>
                          <span className="font-mono text-sm tabular-nums" dir="ltr">
                            B {num(m.width_cm)} · H {num(m.height_cm)} · T {num(m.depth_cm)} cm
                          </span>
                          {m.decor && <span className="inline-flex items-center gap-1.5 text-sm"><DecorSwatch id={m.decor} className="size-3.5 rounded-full" />{t(`decors.${m.decor}`)}</span>}
                          <span className="ms-auto flex items-center gap-1">
                            {cfg && (
                              <Link href={`/dashboard/planner?order=${o.id}&from=measure&c=${encodeConfig(cfg)}`} className="no-print inline-flex items-center gap-1 rounded-full bg-paper-2 px-2.5 py-1 text-xs font-semibold hover:bg-accent">
                                <Box size={13} /> {td("measure.open3d")}
                              </Link>
                            )}
                            <DelBtn action={deleteMeasurement} id={m.id} label={t("common.delete")} />
                          </span>
                        </div>
                        {m.notes && <p className="mt-1 text-sm text-ink-2">{m.notes}</p>}
                        {mPhotos.length > 0 && (
                          <div className="mt-2 flex gap-2 overflow-x-auto">
                            {mPhotos.map((p) => (
                              <a key={p.id} href={`/uploads/${p.file}`} target="_blank" rel="noopener">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={`/uploads/${p.file}`} alt="" className="size-20 rounded-lg object-cover" loading="lazy" />
                              </a>
                            ))}
                          </div>
                        )}
                        <p className="mt-1 text-xs text-muted">{m.measured_by} · {dateTime(m.created_at, locale)}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <div className="no-print">
              <Disclosure label={td("measure.add")} open={meas.length === 0}>
                <form action={addMeasurement} className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <input type="hidden" name="order_id" value={o.id} />
                  <div className="col-span-2 sm:col-span-3">
                    <label className="label">{td("measure.room")}</label>
                    <input name="room" required list="rooms" defaultValue={rooms.at(-1) ?? ""} className="field" />
                    <datalist id="rooms">
                      {Array.from(new Set(["Küche", "Wohnzimmer", "Schlafzimmer", "Kinderzimmer", "Esszimmer", "Bad", "Flur", ...rooms])).map((r) => <option key={r} value={r} />)}
                    </datalist>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="label">{td("measure.type")}</label>
                    <select name="item_type" className="field">{ITEM_TYPES.map((it) => <option key={it} value={it}>{t(`itemTypes.${it}`)}</option>)}</select>
                  </div>
                  {(["width_cm", "height_cm", "depth_cm"] as const).map((k) => (
                    <div key={k} className="sm:col-span-2">
                      <label className="label">{t(`common.${k.split("_")[0]}`)} (cm)</label>
                      <input name={k} type="number" step="0.1" min="0" inputMode="decimal" className="field text-lg font-semibold tabular-nums" dir="ltr" />
                    </div>
                  ))}
                  <div className="sm:col-span-1">
                    <label className="label">{td("measure.qty")}</label>
                    <input name="quantity" type="number" min="1" defaultValue={1} inputMode="numeric" className="field" dir="ltr" />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="label">{td("measure.decor")}</label>
                    <select name="decor" className="field">
                      <option value="">—</option>
                      {DECORS.map((d) => <option key={d.id} value={d.id}>{t(`decors.${d.id}`)}</option>)}
                    </select>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <label className="label"><Camera size={13} className="inline" /> {td("measure.photos")}</label>
                    <PhotoInput capture className="field !py-2 text-sm" />
                  </div>
                  <div className="col-span-2 sm:col-span-6">
                    <label className="label">{td("measure.notes")}</label>
                    <textarea name="notes" rows={2} className="field" />
                  </div>
                  <button className="btn btn-primary col-span-2 sm:col-span-6 sm:justify-self-end">{td("measure.add")}</button>
                </form>
              </Disclosure>
            </div>
            {photos.filter((p) => !p.measurement_id).length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {photos.filter((p) => !p.measurement_id).map((p) => (
                  <a key={p.id} href={`/uploads/${p.file}`} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/uploads/${p.file}`} alt="" className="size-24 rounded-lg object-cover" loading="lazy" />
                  </a>
                ))}
              </div>
            )}
            <form action={addOrderPhotos} className="no-print mt-3 flex flex-wrap items-center gap-2">
              <input type="hidden" name="order_id" value={o.id} />
              <PhotoInput className="text-sm" />
              <button className="btn btn-ghost btn-sm"><Camera size={14} /> {td("measure.addPhotos")}</button>
            </form>
          </Card>

          {/* 3D-ENTWÜRFE */}
          <Card
            title={td("planner.designs")}
            action={<Link href={`/dashboard/planner?order=${o.id}`} className="no-print btn btn-ghost btn-sm"><Box size={14} /> {td("planner.newDesign")}</Link>}
          >
            {designs.length === 0 ? (
              <Empty>{td("planner.empty")}</Empty>
            ) : (
              <ul className="space-y-2">
                {designs.map((d) => (
                  <li key={d.id}>
                    <div className="mb-1 flex items-center gap-2 text-sm">
                      <strong className="flex-1">{d.name}</strong>
                      <span className="text-xs text-muted">{d.created_by} · {dateTime(d.updated_at, locale)}</span>
                      <DelBtn action={deleteDesign} id={d.id} label={t("common.delete")} />
                    </div>
                    <ConfigSummary json={d.config_json} href={`/dashboard/planner?design=${d.id}`} linkLabel={td("planner.open")} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* DATEIEN & 3D-MODELLE */}
          <Card title={td("files.title")} action={<FileUpload orderId={o.id} accept={FILE_EXTENSIONS.map((e) => `.${e}`).join(",")} />} className="no-print">
            <p className="mb-3 text-sm text-muted">{td("files.hint")}</p>
            {files.length === 0 ? (
              <Empty>{td("files.empty")}</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {files.map((f) => {
                  const glb = f.name.toLowerCase().endsWith(".glb");
                  return (
                    <li key={f.id} className="py-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <a href={`/files/${f.id}`} target="_blank" rel="noopener" className="font-semibold underline-offset-4 hover:underline">{f.name}</a>
                        <span className="text-xs text-muted" dir="ltr">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                        <span className="text-xs text-muted">{f.created_by} · {dateTime(f.created_at, locale)}</span>
                        {!!f.is_public && <Badge status="confirmed">{td("files.public")}</Badge>}
                        <span className="ms-auto"><DelBtn action={deleteFile} id={f.id} label={t("common.delete")} /></span>
                      </div>
                      {glb && (
                        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                          <ModelCard url={`/files/${f.id}`} openLabel={td("files.view3d")} hint={t("configurator.dragHint")} errorText={td("files.errors.model")} />
                          <form action={setFilePublic} className="space-y-2 self-start">
                            <input type="hidden" name="id" value={f.id} />
                            <label className="label">{td("files.publicTitle")}</label>
                            <input name="title" defaultValue={f.public_title ?? f.name.replace(/\.glb$/i, "")} className="field" />
                            {f.is_public ? (
                              <div className="flex gap-2">
                                <button className="btn btn-ghost btn-sm">{t("common.save")}</button>
                                <button formAction={unpublishFile} className="btn btn-ghost btn-sm">{td("files.unpublish")}</button>
                              </div>
                            ) : (
                              <button className="btn btn-primary btn-sm">{td("files.publish")}</button>
                            )}
                            <p className="text-xs text-muted">{td("files.publishHint")}</p>
                          </form>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {/* ANGEBOT */}
          <Card title={td("quote.title")} action={<Link href={`/dashboard/orders/${o.id}/quote`} className="no-print btn btn-ghost btn-sm">{td("quote.pdf")}</Link>}>
            {items.length === 0 ? (
              <Empty>{td("quote.empty")}</Empty>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-xs text-muted">
                  <tr className="border-b border-line">
                    <th className="pb-2 text-start font-medium">{td("quote.position")}</th>
                    <th className="pb-2 text-end font-medium">{td("quote.qty")}</th>
                    <th className="hidden pb-2 text-end font-medium sm:table-cell">{td("quote.unitPrice")}</th>
                    <th className="pb-2 text-end font-medium">{td("quote.sum")}</th>
                    <th className="w-8" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2.5 pe-2">{i.description}</td>
                      <td className="py-2.5 text-end tabular-nums">{num(i.qty)}</td>
                      <td className="hidden py-2.5 text-end tabular-nums sm:table-cell" dir="ltr">{m$(i.unit_price)}</td>
                      <td className="py-2.5 text-end font-medium tabular-nums" dir="ltr">{m$(i.qty * i.unit_price)}</td>
                      <td className="py-2.5 text-end"><DelBtn action={deleteQuoteItem} id={i.id} label={t("common.delete")} /></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="text-sm">
                  {o.discount > 0 && (
                    <tr><td colSpan={3} className="pt-3 text-end text-muted">{td("quote.discount")}</td><td className="pt-3 text-end tabular-nums" dir="ltr">−{m$(o.discount)}</td><td /></tr>
                  )}
                  <tr className="text-base">
                    <td colSpan={3} className="pt-2 text-end font-semibold">{td("quote.total")}</td>
                    <td className="pt-2 text-end font-bold tabular-nums" dir="ltr">{m$(subtotal - o.discount)}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            )}
            <div className="no-print mt-4">
              <Disclosure label={td("quote.add")}>
                <form action={addQuoteItem} className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <input type="hidden" name="order_id" value={o.id} />
                  <input name="description" required placeholder={td("quote.position")} className="field col-span-2 sm:col-span-6" />
                  <input name="qty" type="number" step="0.01" defaultValue={1} placeholder={td("quote.qty")} className="field sm:col-span-2" dir="ltr" />
                  <input name="unit_price" type="number" step="1" required placeholder={`${td("quote.unitPrice")} (${o.currency})`} className="field sm:col-span-2" dir="ltr" />
                  <button className="btn btn-primary col-span-2 sm:col-span-2">{t("common.save")}</button>
                </form>
              </Disclosure>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          {/* ZAHLUNGEN */}
          <Card title={td("payments.title")}>
            <dl className="divide-y divide-line rounded-xl bg-paper-2/70 px-3">
              {[
                [td("orders.total"), o.total, ""],
                [td("orders.paid"), o.paid, "text-ok"],
                [td("payments.remaining"), o.total - o.paid, o.total - o.paid > 0 ? "text-bad" : "text-ok"],
              ].map(([l, v, c]) => (
                <div key={l as string} className="flex items-center justify-between gap-3 py-2">
                  <dt className="text-sm text-muted">{l}</dt>
                  <dd className={`font-bold tabular-nums ${c}`} dir="ltr">{m$(v as number)}</dd>
                </div>
              ))}
            </dl>
            {o.total > 0 && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-2">
                <div className="h-full rounded-full bg-ok" style={{ width: `${Math.min(100, (o.paid / o.total) * 100)}%` }} />
              </div>
            )}
            <ul className="mt-4 divide-y divide-line text-sm">
              {pays.map((p) => (
                <li key={p.id} className="flex items-center gap-3 py-2">
                  <span className="w-20 text-muted">{dateOnly(p.paid_at, locale)}</span>
                  <span className="flex-1">{td(`methods.${p.method}`)}{p.note && <span className="block text-xs text-muted">{p.note}</span>}</span>
                  <span className="font-semibold tabular-nums" dir="ltr">{m$(p.amount)}</span>
                  <DelBtn action={deletePayment} id={p.id} label={t("common.delete")} />
                </li>
              ))}
            </ul>
            <div className="no-print mt-3">
              <Disclosure label={td("payments.add")}>
                <form action={addPayment} className="grid grid-cols-2 gap-3">
                  <input type="hidden" name="order_id" value={o.id} />
                  <input name="amount" type="number" required min="1" placeholder={`${td("payments.amount")} (${o.currency})`} className="field col-span-2" dir="ltr" />
                  <select name="method" className="field">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{td(`methods.${m}`)}</option>)}</select>
                  <input name="paid_at" type="date" defaultValue={today} className="field" />
                  <input name="note" placeholder={td("payments.note")} className="field col-span-2" />
                  <button className="btn btn-primary col-span-2">{t("common.save")}</button>
                </form>
              </Disclosure>
            </div>
          </Card>

          {/* TERMINE */}
          <Card title={td("calendar.title")}>
            <ul className="space-y-2 text-sm">
              {appts.map((a) => (
                <li key={a.id} className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums" dir="ltr">{dateTime(a.starts_at, locale)}</span>
                  <span className="flex-1 text-muted">{td(`apptKind.${a.kind}`)}{a.assignee && ` · ${a.assignee}`}</span>
                  <Badge status={a.status}>{td(`apptStatus.${a.status}`)}</Badge>
                  {a.status === "requested" && (
                    <form action={setAppointmentStatus} className="no-print">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="status" value="confirmed" />
                      <button className="text-xs font-semibold underline">{td("calendar.confirm")}</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
            <div className="no-print mt-3">
              <Disclosure label={td("calendar.new")}>
                <form action={createAppointment} className="grid grid-cols-2 gap-3">
                  <input type="hidden" name="order_id" value={o.id} />
                  <input type="hidden" name="name" value={customer.name} />
                  <input type="hidden" name="phone" value={customer.phone} />
                  <input type="hidden" name="address" value={o.address ?? ""} />
                  <input name="starts_at" type="datetime-local" required className="field col-span-2" />
                  <select name="kind" className="field">{APPOINTMENT_KINDS.map((k) => <option key={k} value={k}>{td(`apptKind.${k}`)}</option>)}</select>
                  <input name="assignee" placeholder={td("calendar.assignee")} className="field" />
                  <button className="btn btn-primary col-span-2">{t("common.save")}</button>
                </form>
              </Disclosure>
            </div>
          </Card>

          {/* DETAILS */}
          <Card title={td("orders.details")} className="no-print">
            <form action={updateOrder} className="grid grid-cols-2 gap-3">
              <input type="hidden" name="id" value={o.id} />
              <div className="col-span-2"><label className="label">{td("orders.titleField")}</label><input name="title" defaultValue={o.title} className="field" /></div>
              <div className="col-span-2"><label className="label">{t("common.address")}</label><input name="address" defaultValue={o.address ?? ""} className="field" /></div>
              <div><label className="label">{td("orders.currency")}</label><select name="currency" defaultValue={o.currency} className="field">{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div><label className="label">{td("quote.discount")}</label><input name="discount" type="number" min="0" defaultValue={o.discount} className="field" dir="ltr" /></div>
              <div className="col-span-2"><label className="label">{td("orders.due")}</label><input name="due_date" type="date" defaultValue={o.due_date ?? ""} className="field" /></div>
              <div className="col-span-2"><label className="label">{td("orders.notes")}</label><textarea name="notes" rows={4} defaultValue={o.notes ?? ""} className="field" /></div>
              <button className="btn btn-primary col-span-2">{t("common.save")}</button>
            </form>
          </Card>

          {/* VERLAUF */}
          <Card title={td("orders.timeline")}>
            <ol className="space-y-3 border-s border-line ps-4 text-sm">
              {events.map((e) => (
                <li key={e.id} className="relative">
                  <span className="absolute -start-[1.32rem] top-1.5 size-2 rounded-full bg-ink" />
                  <p>{e.text}</p>
                  <p className="text-xs text-muted">{dateTime(e.at, locale)}</p>
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}
