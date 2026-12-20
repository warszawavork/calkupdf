"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Plus, Search, Trash2, X } from "lucide-react";
import {
  CatalogItem,
  filterCatalogItems,
  saveCatalogItems,
  upsertCatalogItem,
} from "@/lib/catalog";

interface CatalogPickerModalProps {
  open: boolean;
  onClose: () => void;
  items: CatalogItem[];
  onItemsChange: (next: CatalogItem[]) => void;
  onInsert: (item: CatalogItem) => void;
  currency?: string;
}

export function CatalogPickerModal({
  open,
  onClose,
  items,
  onItemsChange,
  onInsert,
  currency = "zł",
}: CatalogPickerModalProps) {
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newUnit, setNewUnit] = useState("szt.");
  const [newPrice, setNewPrice] = useState("");
  const [newVat, setNewVat] = useState<string>("23");

  const filtered = useMemo(() => filterCatalogItems(items, query), [items, query]);

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const price = Number(newPrice.replace(",", "."));
    const vatRate: number | "zw" = newVat === "zw" ? "zw" : Number(newVat) || 23;
    const next = upsertCatalogItem(items, {
      name: newName,
      description: newDesc,
      unit: newUnit || "szt.",
      netPrice: Number.isFinite(price) && price >= 0 ? price : 0,
      vatRate,
    });
    onItemsChange(next);
    saveCatalogItems(next);
    setNewName("");
    setNewDesc("");
    setNewPrice("");
  };

  const handleDelete = (id: string) => {
    const next = items.filter((i) => i.id !== id);
    onItemsChange(next);
    saveCatalogItems(next);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Katalog produktów i usług"
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#10141B] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-[#DFB36B]/15 text-amber-800 dark:text-[#F5DCAB]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-[#F6F5F2]">
                Katalog produktów i usług
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-[#9CA6B8]">
                Zapisywany lokalnie w przeglądarce — wstawiaj pozycje jednym kliknięciem
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij katalog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <form
            onSubmit={handleAdd}
            className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#141923] p-3.5 space-y-2.5"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#DFB36B]">
              Dodaj pozycję do katalogu
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nazwa towaru / usługi"
                className="sm:col-span-5 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0C1016] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                placeholder="j.m."
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0C1016] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
              <input
                type="text"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder={`Netto (${currency})`}
                className="sm:col-span-3 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0C1016] px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:text-[#F4F5F7] focus:border-amber-500 focus:outline-none"
              />
              <select
                value={newVat}
                onChange={(e) => setNewVat(e.target.value)}
                aria-label="Stawka VAT pozycji katalogowej"
                className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0C1016] px-2 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7]"
              >
                <option value="23">23%</option>
                <option value="8">8%</option>
                <option value="5">5%</option>
                <option value="0">0%</option>
                <option value="zw">zw</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Krótki opis (opcjonalnie)"
                className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-white/12 bg-white dark:bg-[#0C1016] px-2.5 py-1.5 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 dark:bg-[#DFA44C] px-3 py-1.5 text-xs font-bold text-white dark:text-[#0B0D11] hover:bg-amber-600 dark:hover:bg-[#EBB661] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Zapisz w katalogu
              </button>
            </div>
          </form>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj w katalogu..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/12 bg-white dark:bg-[#141923] pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-[#F4F5F7] placeholder:text-slate-400 focus:border-amber-500 focus:outline-none"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-[#9CA6B8]">
                {items.length === 0
                  ? "Katalog jest pusty. Dodaj pierwszą usługę lub produkt powyżej."
                  : "Brak pozycji pasujących do wyszukiwania."}
              </p>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141923] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-[#F4F5F7]">
                      {item.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-[#9CA6B8] tabular-nums">
                      {item.netPrice.toLocaleString("pl-PL", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{" "}
                      {currency} netto / {item.unit} · VAT {item.vatRate === "zw" ? "zw" : `${item.vatRate}%`}
                      {item.description ? ` · ${item.description}` : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onInsert(item);
                        onClose();
                      }}
                      className="rounded-lg bg-slate-900 dark:bg-[#DFA44C] px-2.5 py-1.5 text-[11px] font-bold text-white dark:text-[#0B0D11] hover:bg-amber-600 dark:hover:bg-[#EBB661] cursor-pointer"
                    >
                      Wstaw
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Usuń pozycję ${item.name}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 dark:hover:bg-red-500/15 hover:text-red-600 dark:hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
