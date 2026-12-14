"use client";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { prepareFileUpload, registerFile } from "@/lib/actions-dashboard";

function put(url: string, file: File, onProgress: (p: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "true");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`${xhr.status} ${xhr.responseText.slice(0, 120)}`)));
    xhr.onerror = () => reject(new Error("network"));
    xhr.send(file);
  });
}

/** Lädt Dateien direkt vom Browser in den Speicher (umgeht das 4,5-MB-Limit von Vercel) */
export function FileUpload({ orderId, accept }: { orderId: number; accept: string }) {
  const t = useTranslations("dashboard.files");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    for (const file of Array.from(files)) {
      try {
        setStatus(`${file.name} …`);
        const prep = await prepareFileUpload(orderId, file.name, file.size);
        if ("error" in prep) {
          setError(`${file.name}: ${t(`errors.${prep.error}`)}`);
          continue;
        }
        await put(prep.url, file, (p) => setStatus(`${file.name} ${Math.round(p * 100)} %`));
        await registerFile(orderId, file.name, prep.path, file.size);
      } catch (e) {
        setError(`${file.name}: ${t("errors.upload")} (${e instanceof Error ? e.message : ""})`);
      }
    }
    setStatus(null);
    if (input.current) input.current.value = "";
    router.refresh();
  }

  return (
    <div className="no-print">
      <input ref={input} type="file" multiple accept={accept} onChange={(e) => onFiles(e.target.files)} className="hidden" />
      <button type="button" disabled={!!status} onClick={() => input.current?.click()} className="btn btn-ghost btn-sm disabled:opacity-60">
        <Upload size={14} /> {status ?? t("upload")}
      </button>
      {error && <p className="mt-2 rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">{error}</p>}
    </div>
  );
}
