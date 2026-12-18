"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Firmware, listFirmware, sha256 } from "@/lib/firmware";
import { IconAlert, IconLayers, IconLock, IconTrash, IconUpload } from "./icons";

const targetLabel = (t: string) => (t === "esp32c3" ? "ESP32-C3" : t === "bluepill" ? "Blue Pill" : t);

export default function Admin() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [items, setItems] = useState<Firmware[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => listFirmware().then(setItems).catch((e) => setMsg(e.message)), []);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase || !session) { setIsAdmin(false); return; }
    supabase.from("admins").select("user_id").maybeSingle().then(({ data }) => setIsAdmin(!!data));
    refresh();
  }, [session, refresh]);

  if (!supabase) return (
    <div role="alert" className="mt-8 flex items-start gap-3 rounded-xl border border-copper/30 bg-copper/[0.07] px-4 py-3 text-sm leading-relaxed text-copper-hi">
      <IconAlert className="mt-0.5 h-4 w-4 shrink-0 text-copper" />
      <p>Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.</p>
    </div>
  );

  async function login(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const { error } = await supabase!.auth.signInWithPassword({ email: f.get("email") as string, password: f.get("password") as string });
    setMsg(error ? "Login gagal: " + error.message : "");
  }

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, f = new FormData(form);
    const file = f.get("file") as File;
    if (!file?.size) return setMsg("Pilih file .bin.");
    const addr = (f.get("flash_address") as string).trim();
    if (Number.isNaN(parseInt(addr, 16))) return setMsg("Alamat flash harus hex, contoh 0x08000000.");
    setBusy(true); setMsg("Mengunggah...");
    const buf = await file.arrayBuffer();
    const target = f.get("target") as string;
    const path = `${target}/${crypto.randomUUID()}.bin`;
    const up = await supabase!.storage.from("firmware").upload(path, buf, { contentType: "application/octet-stream" });
    if (up.error) { setBusy(false); return setMsg("Upload gagal: " + up.error.message); }
    const ins = await supabase!.from("firmware").insert({
      name: f.get("name"), description: f.get("description") || null, target,
      version: f.get("version"), flash_address: addr, file_path: path,
      size_bytes: file.size, sha256: await sha256(buf),
    });
    if (ins.error) { await supabase!.storage.from("firmware").remove([path]); setMsg("Simpan gagal: " + ins.error.message); }
    else { setMsg("Firmware tersimpan."); form.reset(); refresh(); }
    setBusy(false);
  }

  async function remove(fw: Firmware) {
    if (!confirm(`Hapus ${fw.name} v${fw.version}?`)) return;
    const del = await supabase!.from("firmware").delete().eq("id", fw.id);
    if (del.error) return setMsg("Hapus gagal: " + del.error.message);
    await supabase!.storage.from("firmware").remove([fw.file_path]);
    refresh();
  }

  if (!session) return (
    <form onSubmit={login} className="panel mt-9 max-w-sm overflow-hidden">
      <div className="panel-head">
        <span className="head-icon"><IconLock className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0">
          <h2 className="panel-title">Masuk admin</h2>
          <p className="panel-desc">Pakai akun yang terdaftar di tabel admins.</p>
        </div>
      </div>
      <div className="panel-body space-y-3">
        <input name="email" type="email" placeholder="Email admin" autoComplete="email" required className="field" />
        <input name="password" type="password" placeholder="Password" autoComplete="current-password" required className="field" />
        <button className="btn btn-copper w-full">Masuk</button>
        {msg && (
          <p role="alert" className="flex items-start gap-2 text-xs leading-relaxed text-copper">
            <IconAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{msg}</span>
          </p>
        )}
      </div>
    </form>
  );

  if (!isAdmin) return (
    <div className="panel mt-9 max-w-lg overflow-hidden">
      <div className="panel-head">
        <span className="head-icon text-copper"><IconAlert className="h-[18px] w-[18px]" /></span>
        <div className="min-w-0">
          <h2 className="panel-title">Akses ditolak</h2>
          <p className="panel-desc">Halaman ini hanya untuk admin.</p>
        </div>
      </div>
      <div className="panel-body flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-relaxed text-copper">
          Akun {session.user.email} belum terdaftar di tabel admins.
        </p>
        <button onClick={() => supabase!.auth.signOut()} className="btn btn-ghost btn-sm self-start sm:self-auto">Keluar</button>
      </div>
    </div>
  );

  return (
    <div className="mt-9 space-y-5">
      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
      <form onSubmit={upload} className="panel min-w-0 overflow-hidden lg:col-span-5">
        <div className="panel-head">
          <span className="head-icon"><IconUpload className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0">
            <h2 className="panel-title">Unggah firmware</h2>
            <p className="panel-desc">File .bin masuk ke storage dan tercatat di katalog.</p>
          </div>
        </div>
        <div className="panel-body space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <input name="name" placeholder="Nama (mis. Simulasi A)" required className="field sm:col-span-2" />
            <textarea name="description" placeholder="Deskripsi singkat" className="field min-h-[76px] resize-y sm:col-span-2" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select name="target" aria-label="Target" className="field select">
              <option value="esp32c3">ESP32-C3</option>
              <option value="bluepill">STM32 Blue Pill</option>
            </select>
            <input name="version" placeholder="Versi (1.0.0)" required className="field" />
            <input name="flash_address" defaultValue="0x08000000" required className="field font-mono" />
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Alamat: Blue Pill 0x08000000. ESP32-C3 0x0 (merged) atau 0x10000 (app saja).
          </p>
          <div>
            <span className="field-label">File firmware (.bin)</span>
            <label className="well cursor-pointer">
              <input name="file" type="file" accept=".bin" required aria-label="File firmware (.bin)" className="file-input" />
            </label>
          </div>
          <div className="flex flex-col gap-3 border-t border-line/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button type="submit" disabled={busy} className="btn btn-mint w-full sm:w-auto">
              {busy ? <span className="spinner" aria-hidden="true" /> : <IconUpload className="h-4 w-4" />}
              {busy ? "Mengunggah..." : "Unggah firmware"}
            </button>
            {msg && (
              <p
                role="status"
                className={
                  "text-xs leading-relaxed " +
                  (/tersimpan/i.test(msg) ? "text-mint" : /gagal|harus|pilih/i.test(msg) ? "text-copper" : "text-muted")
                }
              >
                {msg}
              </p>
            )}
          </div>
        </div>
      </form>

      <div className="panel min-w-0 overflow-hidden lg:col-span-7">
        <div className="panel-head">
          <span className="head-icon"><IconLayers className="h-[18px] w-[18px]" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="panel-title">Firmware terdaftar</h2>
            <p className="panel-desc">Daftar yang tampil di katalog flasher.</p>
          </div>
          <span className="chip ml-auto">{items.length} item</span>
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-10 text-center">
            <span className="head-icon"><IconLayers className="h-[18px] w-[18px]" /></span>
            <p className="text-sm text-muted">Belum ada firmware yang diunggah.</p>
          </div>
        ) : (
          <ul className="max-h-[420px] divide-y divide-line/60 overflow-auto lg:max-h-[560px]">
            {items.map((fw) => (
              <li key={fw.id} className="flex items-start gap-3 px-4 py-3.5 transition-colors duration-150 hover:bg-white/[0.02] sm:items-center sm:px-5">
                <span className="tag mt-0.5 hidden shrink-0 sm:mt-0 sm:inline-flex">{targetLabel(fw.target)}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-sm font-semibold tracking-[-0.01em] text-ink">{fw.name}</span>
                    <span className="tag sm:hidden">{targetLabel(fw.target)}</span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] leading-relaxed text-muted-dim">
                    v{fw.version} · {fw.target} · {fw.flash_address}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => remove(fw)}
                  aria-label={`Hapus ${fw.name} v${fw.version}`}
                  className="btn btn-quiet btn-sm shrink-0"
                >
                  <IconTrash className="h-3.5 w-3.5" />
                  Hapus
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      </div>

      <div className="flex justify-end">
        <button onClick={() => supabase!.auth.signOut()} className="btn btn-ghost btn-sm">Keluar</button>
      </div>
    </div>
  );
}
