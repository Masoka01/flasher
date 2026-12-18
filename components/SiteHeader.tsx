import { IconArrowLeft, IconArrowRight, IconChip } from "./icons";

function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-copper/30 bg-copper/10 text-copper shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <IconChip className="h-[18px] w-[18px]" />
      </span>
      <span className="text-sm font-semibold tracking-[-0.01em] text-ink">Web Flasher</span>
      <span className="hidden font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-muted-dim sm:inline">
        ESP32-C3 / Blue Pill
      </span>
    </span>
  );
}

export default function SiteHeader({ admin = false }: { admin?: boolean }) {
  const link =
    "inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-muted transition-colors duration-150 hover:text-copper";

  return (
    <header className="border-b border-line/70">
      <div className="shell flex h-14 items-center justify-between gap-4">
        {admin ? (
          <a href="/" className="rounded-lg" aria-label="Kembali ke halaman flasher">
            <Brand />
          </a>
        ) : (
          <Brand />
        )}

        {admin ? (
          <a href="/" className={link}>
            <IconArrowLeft className="h-3.5 w-3.5" />
            Kembali ke flasher
          </a>
        ) : (
          <a href="/admin" className={link}>
            Kelola firmware
            <IconArrowRight className="h-3.5 w-3.5" />
          </a>
        )}
      </div>
    </header>
  );
}
