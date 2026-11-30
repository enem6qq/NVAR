// Gemeinsame Statuswerte & Auswahllisten (Labels kommen aus messages/*.json)
export const INQUIRY_STATUSES = ["new", "contacted", "scheduled", "converted", "declined"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const ORDER_STATUSES = [
  "measure", // Aufmaß
  "quote", // Angebot
  "confirmed", // Auftrag bestätigt
  "production", // In Produktion
  "install", // Montage
  "done", // Abgeschlossen
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const APPOINTMENT_KINDS = ["measure", "consult", "install", "delivery"] as const;
export const APPOINTMENT_STATUSES = ["requested", "confirmed", "done", "cancelled"] as const;

export const CATEGORIES = ["kitchen", "wardrobe", "table", "living", "bath", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const ITEM_TYPES = [
  "kitchen_base",
  "kitchen_wall",
  "kitchen_tall",
  "worktop",
  "wardrobe",
  "table",
  "tv_unit",
  "shelf",
  "door",
  "wall",
  "window",
  "other",
] as const;

export const PAYMENT_METHODS = ["cash", "fib", "fastpay", "zaincash", "transfer", "other"] as const;
export const CURRENCIES = ["IQD", "USD"] as const;

// Termin-Slots für die öffentliche Buchung (Ortszeit Sulaimaniyya, UTC+3)
export const BOOKING = {
  daysAhead: 21,
  closedWeekdays: [5], // Freitag
  slots: ["09:00", "11:00", "13:00", "15:00", "17:00"],
  durationMin: 90,
};
