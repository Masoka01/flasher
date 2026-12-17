"use client";
import { useEffect, useRef, useState } from "react";
import { hint, STM32_IDS, Target } from "@/lib/devices";
import { Stm32 } from "@/lib/stm32";
import { downloadFirmware, Firmware, listFirmware } from "@/lib/firmware";

const toBinary = (u8: Uint8Array) => {
  let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return s;
};
const kb = (n: number) => (n / 1024).toFixed(1) + " KB";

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
  const supported = typeof navigator !== "undefined" && "serial" in navigator;
  const t = target !== "auto" ? target : hinted;
  const visible = items.filter((i) => !t || i.target === t);

  useEffect(() => { listFirmware().then(setItems).catch((e) => setListErr(e.message)); }, []);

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
    <button onClick={() => setMode(m)} className={"rounded px-3 py-1 text-sm " + (mode === m ? "bg-copper text-bench" : "border border-line")}>{label}</button>
  );

  return (
    <section className="mt-8 space-y-6">
      {!supported && <p className="rounded border border-copper p-3 text-copper">Browser ini tidak mendukung Web Serial. Buka di Chrome atau Edge.</p>}

      <div className="rounded-lg border border-line bg-panel p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={connect} disabled={busy || !supported} className="rounded bg-copper px-4 py-2 font-medium text-bench disabled:opacity-40">Pilih perangkat</button>
          <select value={target} onChange={(e) => setTarget(e.target.value as Target)} className="rounded border border-line bg-bench px-3 py-2">
            <option value="auto">Target: otomatis</option>
            <option value="esp32c3">ESP32-C3</option>
            <option value="bluepill">STM32 Blue Pill</option>
          </select>
        </div>
        <p className="mt-3 text-sm text-mint">{found || "Belum ada perangkat."}</p>
      </div>

      <div className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <div className="flex gap-2">{tab("catalog", "Katalog firmware")}{tab("file", "Upload file sendiri")}</div>

        {mode === "catalog" ? (
          listErr ? <p className="text-sm text-copper">{listErr}</p> :
          visible.length === 0 ? <p className="text-sm text-stone-400">Belum ada firmware{t ? " untuk target ini" : ""}.</p> :
          <ul className="space-y-2">
            {visible.map((fw) => (
              <li key={fw.id}>
                <button onClick={() => setSelId(fw.id)} aria-pressed={selId === fw.id}
                  className={"w-full rounded border p-3 text-left " + (selId === fw.id ? "border-mint bg-bench" : "border-line")}>
                  <span className="font-medium">{fw.name}</span>
                  <span className="ml-2 font-mono text-xs text-stone-400">v{fw.version} · {fw.target} · {kb(fw.size_bytes)}</span>
                  {fw.description && <span className="mt-1 block text-sm text-stone-400">{fw.description}</span>}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <input type="file" accept=".bin" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm" />
            <label className="block text-sm">Alamat flash
              <input value={address} onChange={(e) => setAddress(e.target.value)} className="ml-2 w-40 rounded border border-line bg-bench px-2 py-1 font-mono" />
            </label>
          </>
        )}

        <button onClick={flash} disabled={busy} className="rounded bg-mint px-4 py-2 font-medium text-bench disabled:opacity-40">{busy ? "Sedang flash..." : "Flash firmware"}</button>
        <div className="h-2 overflow-hidden rounded bg-bench"><div className="h-full bg-mint transition-all" style={{ width: pct * 100 + "%" }} /></div>
      </div>

      <pre className="h-48 overflow-auto rounded-lg border border-line bg-black/40 p-3 font-mono text-xs text-stone-300">{log.join("\n") || "Log muncul di sini."}</pre>

      <ul className="list-disc space-y-1 pl-5 text-sm text-stone-400">
        <li>ESP32-C3: kalau tidak terdeteksi, tahan tombol BOOT lalu colok USB.</li>
        <li>Blue Pill: set BOOT0 ke 1, hubungkan adapter USB-serial (PA9/PA10), tekan reset, baru klik flash.</li>
      </ul>
    </section>
  );
}
