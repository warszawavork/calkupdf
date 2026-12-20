import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-luxury-mesh text-slate-900 dark:text-[#F4F5F7] flex flex-col items-center justify-center px-6 text-center">
      <FoxLogo className="h-16 w-16 mb-5" />
      <span className="text-xs font-bold tracking-[0.2em] text-amber-700 dark:text-[#E4AB52] mb-2">
        404
      </span>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-[#F6F5F2]">
        Nie znaleziono tej strony
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-[#A7B1C2]">
        Adres mógł się zmienić. Wróć na stronę główną CalcuPDF, gdzie czeka pełen zestaw
        darmowych generatorów A4 PDF, JPG i KSeF XML.
      </p>
      <Link
        href="/"
        className="premium-cta mt-6 rounded-xl bg-slate-950 dark:bg-gradient-to-r dark:from-[#E9C37E] dark:to-[#C98930] px-5 py-2.5 text-sm font-bold text-white dark:text-[#090B0F] hover:bg-slate-800 dark:hover:brightness-105"
      >
        ← Wróć na stronę główną
      </Link>
    </div>
  );
}
