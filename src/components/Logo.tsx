import Image from "next/image";

export function Logo({ light = false, size = 34, withText = true }: { light?: boolean; size?: number; withText?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" dir="ltr">
      <Image
        src={light ? "/brand/logo-mark-light.png" : "/brand/logo-mark.png"}
        alt="NVAR"
        width={size}
        height={size}
        priority
      />
      {withText && (
        <span className={`font-display text-xl font-extrabold tracking-tight ${light ? "text-paper" : "text-ink"}`} style={{ fontStretch: "125%" }}>
          NVAR
        </span>
      )}
    </span>
  );
}
