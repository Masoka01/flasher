import Flasher from "@/components/Flasher";
import SiteHeader from "@/components/SiteHeader";

export default function Page() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="shell pb-20 pt-10 sm:pt-14">
        <h1 className="max-w-xl text-balance text-[2rem] font-semibold leading-[1.06] tracking-[-0.035em] text-ink sm:text-[2.6rem]">
          Flash firmware dari browser
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-muted">
          Colok board, pilih file firmware, klik flash. Pakai Chrome, Edge, atau Firefox 151+ di desktop.
        </p>
        <Flasher />
      </main>
    </div>
  );
}
