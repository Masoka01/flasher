"use client";
import { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Firmware, listFirmware, sha256 } from "@/lib/firmware";

const input = "w-full rounded border border-line bg-bench px-3 py-2";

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

  if (!supabase) return <p className="mt-6 text-copper">Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY di .env.local.</p>;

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
    <form onSubmit={login} className="mt-6 max-w-sm space-y-3">
      <input name="email" type="email" placeholder="Email admin" required className={input} />
      <input name="password" type="password" placeholder="Password" required className={input} />
      <button className="rounded bg-copper px-4 py-2 font-medium text-bench">Masuk</button>
      {msg && <p className="text-sm text-copper">{msg}</p>}
    </form>
  );

  if (!isAdmin) return (
    <div className="mt-6 space-y-3">
      <p className="text-copper">Akun {session.user.email} belum terdaftar di tabel admins.</p>
      <button onClick={() => supabase!.auth.signOut()} className="rounded border border-line px-3 py-1">Keluar</button>
    </div>
  );

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={upload} className="space-y-3 rounded-lg border border-line bg-panel p-4">
        <input name="name" placeholder="Nama (mis. Simulasi A)" required className={input} />
        <textarea name="description" placeholder="Deskripsi singkat" className={input} />
        <div className="flex flex-wrap gap-3">
          <select name="target" className={input + " sm:w-auto"}><option value="esp32c3">ESP32-C3</option><option value="bluepill">STM32 Blue Pill</option></select>
          <input name="version" placeholder="Versi (1.0.0)" required className={input + " sm:w-40"} />
          <input name="flash_address" defaultValue="0x08000000" required className={input + " font-mono sm:w-44"} />
        </div>
        <p className="text-xs text-stone-400">Alamat: Blue Pill 0x08000000. ESP32-C3 0x0 (merged) atau 0x10000 (app saja).</p>
        <input name="file" type="file" accept=".bin" required className="block w-full text-sm" />
        <button disabled={busy} className="rounded bg-mint px-4 py-2 font-medium text-bench disabled:opacity-40">Unggah firmware</button>
        {msg && <p className="text-sm text-stone-300">{msg}</p>}
      </form>

      <ul className="space-y-2">
        {items.map((fw) => (
          <li key={fw.id} className="flex items-center justify-between rounded border border-line p-3">
            <span>{fw.name} <span className="font-mono text-xs text-stone-400">v{fw.version} · {fw.target} · {fw.flash_address}</span></span>
            <button onClick={() => remove(fw)} className="text-sm text-copper">Hapus</button>
          </li>
        ))}
      </ul>
      <button onClick={() => supabase!.auth.signOut()} className="rounded border border-line px-3 py-1 text-sm">Keluar</button>
    </div>
  );
}
