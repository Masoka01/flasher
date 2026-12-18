"use client";
import { useEffect, useRef, useState } from "react";
import { hint, STM32_IDS, Target } from "@/lib/devices";
import { Stm32 } from "@/lib/stm32";
import { downloadFirmware, Firmware, listFirmware } from "@/lib/firmware";
import {
  IconAlert,
  IconArrowRight,
  IconBolt,
  IconBook,
  IconCheck,
  IconChip,
  IconLayers,
  IconTerminal,
  IconUsb,
} from "./icons";

const toBinary = (u8: Uint8Array) => {
  let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return s;
};
const kb = (n: number) => (n / 1024).toFixed(1) + " KB";
const targetLabel = (t: string) => (t === "esp32c3" ? "ESP32-C3" : t === "bluepill" ? "Blue Pill" : t);
const logTone = (line: string) =>
  /^Gagal\b/.test(line) ? "text-copper" : /^(Selesai|Checksum|Terdeteksi)\b/.test(line) ? "text-mint" : "text-[#c3cfcb]";

export default function Flasher() {
  const port = useRef<SerialPort | null>(null);
  const [target, setTarget] = useState<Target>("auto");
  const [hinted, setHinted] = useState<"esp32c3" | "bluepill" | null>(null);
  const [found, setFound] = useState("");
  const [mode, setMode] = useState<"catalog" | "file">("catalog");
  const [items, setItems] = useState<Firmware[]>([]);
  const [listErr, setListErr] = useState("");
  const [selId, setSelId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [address, setAddress] = useState("0x0");
  const [pct, setPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const say = (m: string) => setLog((l) => [...l.slice(-200), m]);
  // Null until mounted so SSR and first client render match (avoids hydration mismatch).
  const [supported, setSupported] = useState<boolean | null>(null);
  const t = target !== "auto" ? target : hinted;
  const visible = items.filter((i) => !t || i.target === t);

  useEffect(() => { listFirmware().then(setItems).catch((e) => setListErr(e.message)); }, []);
  useEffect(() => { setSupported("serial" in navigator); }, []);

  async function connect() {
    try {
      const p = await navigator.serial.requestPort();
      port.current = p;
      const { usbVendorId: v, usbProductId: d } = p.getInfo();
      const h = hint(v, d);
      const id = v !== undefined ? `${v.toString(16)}:${(d ?? 0).toString(16)}` : "tidak diketahui";
      setHinted(h?.target ?? null);
      setFound(h ? `${h.label} [${id}]` : `Perangkat tidak dikenal [${id}]`);
      say(h ? `Terdeteksi: ${h.label}` : "USB ID tidak dikenal, pilih target manual.");
    } catch { say("Pilih perangkat dibatalkan."); }
  }

  async function flash() {
    if (!port.current) return say("Pilih perangkat dulu.");
    if (!t) return say("Target belum jelas. Pilih ESP32-C3 atau Blue Pill.");
    setBusy(true); setPct(0);
    try {
      let data: Uint8Array, addr: number;
      if (mode === "catalog") {
        const fw = items.find((i) => i.id === selId);
        if (!fw) throw new Error("Pilih firmware dari katalog.");
        if (fw.target !== t) throw new Error("Firmware ini untuk " + fw.target + ", bukan " + t + ".");
        say(`Download ${fw.name} v${fw.version}...`);
        data = await downloadFirmware(fw); addr = parseInt(fw.flash_address, 16);
        say("Checksum cocok.");
      } else {
        if (!file) throw new Error("Pilih file .bin dulu.");
        data = new Uint8Array(await file.arrayBuffer()); addr = parseInt(address, 16);
      }
      if (Number.isNaN(addr)) throw new Error("Alamat flash tidak valid.");
      if (t === "esp32c3") await flashEsp(data, addr); else await flashStm(data, addr);
      say("Selesai.");
    } catch (e) { say("Gagal: " + (e as Error).message); }
    setBusy(false);
  }

  async function flashEsp(data: Uint8Array, addr: number) {
    const { ESPLoader, Transport } = await import("esptool-js");
    const transport = new Transport(port.current!, true);
    const terminal = { clean() {}, writeLine: say, write: () => {} };
    const loader = new ESPLoader({ transport, baudrate: 460800, romBaudrate: 115200, terminal });
    const chip = await loader.main();
    say("Chip: " + chip);
    if (!/ESP32-C3/i.test(chip)) throw new Error("Ini bukan ESP32-C3 (" + chip + ")");
    await loader.writeFlash({
      fileArray: [{ data: toBinary(data), address: addr }],
      flashSize: "keep", flashMode: "keep", flashFreq: "keep", eraseAll: false, compress: true,
      reportProgress: (_i: number, w: number, tot: number) => setPct(w / tot),
    } as any);
    await loader.hardReset();
    await transport.disconnect();
  }

  async function flashStm(data: Uint8Array, addr: number) {
    const s = new Stm32(port.current!);
    await s.open();
    try {
      await s.init();
      const id = await s.chipId();
      say("Chip ID 0x" + id.toString(16) + ": " + (STM32_IDS[id] ?? "STM32 tidak dikenal"));
      if (!STM32_IDS[id]?.includes("F103")) throw new Error("Bukan STM32F103, flash dibatalkan.");
      say("Menghapus flash..."); await s.eraseAll();
      say("Menulis " + data.length + " byte..."); await s.write(data, addr, setPct);
      await s.go(addr);
    } finally { await s.close(); }
  }

  const tab = (m: "catalog" | "file", label: string) => (
    <button type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className="seg-btn">{label}</button>
  );

  const progressPct = Math.round(pct * 100);

  return (
    <section className="mt-9 space-y-5" aria-label="Konsol flasher">
      {supported === false && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-copper/30 bg-copper/[0.07] px-4 py-3 text-sm leading-relaxed text-copper-hi">
          <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-copper" />
          <p>Browser ini tidak mendukung Web Serial. Buka di Chrome, Edge, atau Firefox 151+ (desktop).</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 space-y-5 lg:col-span-5">
      {/* Perangkat */}
      <div className="panel">
        <div className="panel-head">
          <span className="head-icon"><IconUsb className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0">
            <h2 className="panel-title">Perangkat</h2>
            <p className="panel-desc">Hubungkan board lewat kabel USB.</p>
          </div>
        </div>
        <div className="panel-body space-y-4">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
            <label className="block sm:flex-1">
              <span className="field-label">Target</span>
              <select value={target} onChange={(e) => setTarget(e.target.value as Target)} className="field select">
                <option value="auto">Target: otomatis</option>
                <option value="esp32c3">ESP32-C3</option>
                <option value="bluepill">STM32 Blue Pill</option>
              </select>
            </label>
            <button type="button" onClick={connect} disabled={busy || !supported} className="btn btn-copper w-full sm:w-auto">
              <IconUsb className="h-4 w-4" />
              Pilih perangkat
            </button>
          </div>
          <div className="readout" role="status">
            <span className={"led " + (found ? "led-ok" : "led-idle")} aria-hidden="true" />
            <span className={"min-w-0 break-words leading-relaxed " + (found ? "text-mint" : "text-muted")}>
              {found || "Belum ada perangkat."}
            </span>
          </div>
        </div>
      </div>

      {/* Firmware */}
      <div className="panel overflow-hidden">
        <div className="panel-head">
          <span className="head-icon"><IconLayers className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="panel-title">Firmware</h2>
            <p className="panel-desc">Pilih dari katalog atau unggah file .bin sendiri.</p>
          </div>
          <div className="seg grid w-full grid-cols-2 sm:inline-flex sm:w-auto">
            {tab("catalog", "Katalog firmware")}
            {tab("file", "Upload file sendiri")}
          </div>
        </div>

        {mode === "catalog" ? (
          listErr ? (
            <div className="panel-body">
              <p role="alert" className="flex items-start gap-2 text-sm leading-relaxed text-copper">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{listErr}</span>
              </p>
            </div>
          ) : visible.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-10 text-center">
              <span className="head-icon"><IconLayers className="h-[18px] w-[18px]" /></span>
              <p className="text-sm text-muted">Belum ada firmware{t ? " untuk target ini" : ""}.</p>
              <a href="/admin" className="inline-flex items-center gap-1 text-xs font-medium text-copper transition-colors duration-150 hover:text-copper-hi">
                Unggah lewat halaman admin
                <IconArrowRight className="h-3 w-3" />
              </a>
            </div>
          ) : (
            <ul className="divide-y divide-line/60 lg:max-h-[360px] lg:overflow-auto">
              {visible.map((fw) => (
                <li key={fw.id}>
                  <button
                    type="button"
                    onClick={() => setSelId(fw.id)}
                    aria-pressed={selId === fw.id}
                    className="fw-row"
                  >
                    <span className="radio" aria-hidden="true">
                      <IconCheck className="h-3 w-3" strokeWidth={2.4} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold tracking-[-0.01em] text-ink">{fw.name}</span>
                        <span className="tag">{targetLabel(fw.target)}</span>
                      </span>
                      {fw.description && (
                        <span className="mt-1 block text-[13px] leading-snug text-muted">{fw.description}</span>
                      )}
                      <span className="mt-1.5 block font-mono text-[11px] leading-relaxed text-muted-dim">
                        v{fw.version} · {kb(fw.size_bytes)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : (
          <div className="panel-body space-y-4">
            <div>
              <span className="field-label">File firmware (.bin)</span>
              <label className="well cursor-pointer">
                <input
                  type="file"
                  accept=".bin"
                  aria-label="File firmware (.bin)"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="file-input"
                />
              </label>
              {file && (
                <p className="mt-2 font-mono text-[11px] leading-relaxed text-muted">
                  Dipilih: <span className="text-ink">{file.name}</span> · {kb(file.size)}
                </p>
              )}
            </div>
            <label className="block sm:max-w-[13rem]">
              <span className="field-label">Alamat flash</span>
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="field font-mono" />
            </label>
          </div>
        )}

        <div className="space-y-3.5 border-t border-line/60 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={flash} disabled={busy} className="btn btn-mint w-full sm:w-auto">
              {busy ? <span className="spinner" aria-hidden="true" /> : <IconBolt className="h-4 w-4" />}
              {busy ? "Sedang flash..." : "Flash firmware"}
            </button>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.13em] text-muted-dim">Progres</span>
              <span className="font-mono text-xl font-medium leading-none tabular-nums text-ink">
                {progressPct}
                <span className="text-xs text-muted">%</span>
              </span>
            </div>
          </div>
          <div
            className={"progress " + (busy ? "is-busy" : "")}
            role="progressbar"
            aria-label="Progres flash"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
          >
            <div className="progress-fill" style={{ width: pct * 100 + "%" }} />
          </div>
        </div>
      </div>
        </div>

        <div className="min-w-0 space-y-5 lg:col-span-7">
      {/* Log */}
      <div className="panel overflow-hidden">
        <div className="panel-head">
          <span className="head-icon"><IconTerminal className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="panel-title">Log</h2>
            <p className="panel-desc">Aktivitas koneksi dan proses flash.</p>
          </div>
          <span className="chip ml-auto">{log.length} baris</span>
        </div>
        <div className="p-3 sm:p-4">
          <div className="log-well h-52 lg:h-[calc(100vh-392px)] lg:min-h-80" role="log" aria-live="polite" aria-label="Log aktivitas">
            {log.length === 0 ? (
              <p className="text-muted-dim">Log muncul di sini.</p>
            ) : (
              log.map((line, i) => (
                <p key={i} className={"whitespace-pre-wrap break-words " + logTone(line)}>{line}</p>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Panduan */}
      <div className="panel overflow-hidden">
        <div className="panel-head">
          <span className="head-icon"><IconBook className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0">
            <h2 className="panel-title">Panduan cepat</h2>
            <p className="panel-desc">Kalau board tidak langsung terdeteksi.</p>
          </div>
        </div>
        <ul className="divide-y divide-line/60">
          <li className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-baseline sm:gap-3 sm:px-5">
            <span className="tag shrink-0 self-start">ESP32-C3</span>
            <span className="text-[13px] leading-relaxed text-muted">
              kalau tidak terdeteksi, tahan tombol BOOT lalu colok USB.
            </span>
          </li>
          <li className="flex flex-col gap-1.5 px-4 py-3.5 sm:flex-row sm:items-baseline sm:gap-3 sm:px-5">
            <span className="tag shrink-0 self-start">Blue Pill</span>
            <span className="text-[13px] leading-relaxed text-muted">
              set BOOT0 ke 1, hubungkan adapter USB-serial (PA9/PA10), tekan reset, baru klik flash.
            </span>
          </li>
        </ul>
      </div>
        </div>
      </div>
    </section>
  );
}
