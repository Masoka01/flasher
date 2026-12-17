import Admin from "@/components/Admin";
export default function AdminPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Kelola firmware</h1>
      <a href="/" className="text-sm text-copper underline">Kembali ke flasher</a>
      <Admin />
    </main>
  );
}
