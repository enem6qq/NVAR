"use client";
import { Printer } from "lucide-react";
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-ghost btn-sm no-print">
      <Printer size={15} /> {label}
    </button>
  );
}
