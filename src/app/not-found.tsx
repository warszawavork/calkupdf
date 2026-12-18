import Link from "next/link";
import { FoxLogo } from "@/components/FoxLogo";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center px-6 text-center">
      <FoxLogo className="h-16 w-16 mb-5" />
      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 mb-3">
        404
      </span>
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
        Nie znaleziono tej strony
      </h1>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        Adres mógł się zmienić. Wróć na stronę główną CalcuPDF, gdzie czeka 12
        darmowych narzędzi A4 PDF i JPG.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
      >
        ← Wróć na stronę główną
      </Link>
    </div>
  );
}
