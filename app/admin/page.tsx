import Admin from "@/components/Admin";
import SiteHeader from "@/components/SiteHeader";

export default function AdminPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader admin />
      <main className="shell pb-20 pt-10 sm:pt-14">
        <h1 className="text-[2rem] font-semibold leading-[1.08] tracking-[-0.035em] text-ink sm:text-[2.4rem]">
          Kelola firmware
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
          Unggah dan hapus firmware yang tampil di katalog flasher.
        </p>
        <Admin />
      </main>
    </div>
  );
}
