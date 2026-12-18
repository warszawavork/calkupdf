import type { Metadata } from "next";
import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Kontakt i O nas — CalcuPDF",
  description:
    "Skontaktuj się z zespołem CalcuPDF — darmowe generatory dokumentów PDF/JPG i kalkulatory online.",
  alternates: { canonical: "/kontakt" },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-20 max-w-4xl items-center justify-between px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <FoxLogo className="h-10 w-10" />
            <span className="text-xl font-extrabold">
              Calcu<span className="text-amber-600">PDF</span>
            </span>
          </Link>
          <Link href="/" className="text-sm font-semibold text-slate-600 hover:text-slate-900">
            ← Wróć na stronę główną
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl flex-1 px-4 py-12 sm:px-8">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-5 text-sm text-slate-600 leading-relaxed">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            O nas i Kontakt — CalcuPDF
          </h1>
          <p>
            <strong>CalcuPDF</strong> to szybkie, darmowe studio dokumentów A4
            i kalkulatorów online stworzone dla przedsiębiorców, wykonawców,
            freelancerów i osób planujących remont. Naszym celem jest
            oszczędzanie Twojego czasu bez konieczności zakładania konta.
          </p>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Kontakt e-mail
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              kontakt@calcupdf.com
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Zgłaszaj propozycje nowych kalkulatorów, generatorów dokumentów
              lub uwagi techniczne.
            </p>
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
