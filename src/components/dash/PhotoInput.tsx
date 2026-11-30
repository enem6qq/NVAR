"use client";
// Verkleinert Fotos vor dem Upload (max. 1600 px, JPEG) – schneller auf Baustellen
// und unter dem 4,5-MB-Limit von Vercel.
const MAX = 1600;

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.82));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // z. B. HEIC in Browsern ohne Unterstützung → Original
  }
}

export function PhotoInput({ className = "", capture = false }: { className?: string; capture?: boolean }) {
  return (
    <input
      name="photos"
      type="file"
      accept="image/*"
      multiple
      {...(capture ? { capture: "environment" as const } : {})}
      className={className}
      onChange={async (e) => {
        const input = e.currentTarget;
        const files = Array.from(input.files ?? []);
        if (!files.length) return;
        const dt = new DataTransfer();
        for (const f of await Promise.all(files.map(shrink))) dt.items.add(f);
        input.files = dt.files;
      }}
    />
  );
}
