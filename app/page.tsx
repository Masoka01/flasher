import Flasher from "@/components/Flasher";
export default function Page() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Flash firmware dari browser</h1>
      <p className="mt-2 text-sm text-stone-400">
        Colok board, pilih file firmware, klik flash. Pakai Chrome atau Edge.
      </p>
      <Flasher />
    </main>
  );
}
