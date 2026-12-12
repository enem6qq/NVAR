export const SITE = {
  name: "NVAR",
  phone: process.env.NEXT_PUBLIC_PHONE ?? "+964 770 159 7871",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP ?? "9647701597871",
  email: process.env.NEXT_PUBLIC_EMAIL ?? "ayarrashid80@gmail.com",
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000"),
  instagram: "https://instagram.com/",
};

export const telHref = (p = SITE.phone) => `tel:${p.replace(/[^\d+]/g, "")}`;
export const waHref = (text?: string, n = SITE.whatsapp) =>
  `https://wa.me/${n.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
