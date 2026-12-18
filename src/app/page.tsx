export default function Home() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-6 py-16">
      <div className="max-w-2xl w-full text-center space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm font-medium text-emerald-300">
          CalkuPDF · Wersja startowa
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
          CalkuPDF
        </h1>
        <p className="text-lg text-slate-300 leading-relaxed">
          Kalkulatory z natychmiastowym eksportem do{" "}
          <span className="text-white font-semibold">PDF i JPG</span> oraz
          generator ofert z własnym logo, stylistyką i znakiem wodnym — 100% w
          Twojej przeglądarce.
        </p>

        <div className="grid sm:grid-cols-2 gap-4 pt-4 text-left">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="font-semibold text-white mb-1">
              1. Generator Ofert PDF / JPG
            </h2>
            <p className="text-sm text-slate-400">
              Własne logo, kolory, znak wodny i zapis stylu w przeglądarce
              (localStorage).
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="font-semibold text-white mb-1">
              2. Kalkulatory → PDF
            </h2>
            <p className="text-sm text-slate-400">
              Kalkulator płytek i kolejne narzędzia z bezpośrednim eksportem do
              PDF/JPG lub do oferty.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
