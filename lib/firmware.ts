import { supabase } from "./supabase";

export type Firmware = {
  id: string; name: string; description: string | null;
  target: "esp32c3" | "bluepill"; version: string; flash_address: string;
  file_path: string; size_bytes: number; sha256: string; created_at: string;
};

export async function sha256(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function listFirmware(): Promise<Firmware[]> {
  if (!supabase) throw new Error("Supabase belum dikonfigurasi (.env.local).");
  const { data, error } = await supabase.from("firmware").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data as Firmware[];
}

export async function downloadFirmware(fw: Firmware): Promise<Uint8Array> {
  const { data } = supabase!.storage.from("firmware").getPublicUrl(fw.file_path);
  const res = await fetch(data.publicUrl);
  if (!res.ok) throw new Error("Gagal download firmware (" + res.status + ")");
  const buf = await res.arrayBuffer();
  if ((await sha256(buf)) !== fw.sha256) throw new Error("Checksum tidak cocok, file rusak atau berubah.");
  return new Uint8Array(buf);
}
