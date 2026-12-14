"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { Box } from "lucide-react";

const ModelViewer = dynamic(() => import("./ModelViewer"), { ssr: false });

/** Lädt das 3D-Modell erst auf Klick – spart mobile Daten */
export function ModelCard({ url, title, openLabel, hint, errorText, className = "" }: { url: string; title?: string; openLabel: string; hint?: string; errorText?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <figure className={className}>
      <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-[#ece7de]">
        {open ? (
          <>
            <ModelViewer url={url} errorText={errorText} />
            {hint && <span className="pointer-events-none absolute bottom-2 start-2 rounded-full bg-paper/80 px-3 py-1 text-xs text-muted backdrop-blur">{hint}</span>}
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="group absolute inset-0 grid place-items-center">
            <span className="flex flex-col items-center gap-3 text-ink-2 transition group-hover:scale-105">
              <span className="grid size-16 place-items-center rounded-full bg-ink text-paper"><Box size={26} /></span>
              <span className="text-sm font-semibold">{openLabel}</span>
            </span>
          </button>
        )}
      </div>
      {title && <figcaption className="mt-3 font-medium">{title}</figcaption>}
    </figure>
  );
}
