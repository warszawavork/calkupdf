"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Plus, Search, Trash2, X } from "lucide-react";
import {
  CatalogItem,
  filterCatalogItems,
  saveCatalogItems,
  upsertCatalogItem,
} from "@/lib/catalog";
import { STUDIO_INPUT_CLS } from "@/components/ui/StudioPrimitives";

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
  const titleId = useId();
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);

  const filtered = useMemo(() => filterCatalogItems(items, query), [items, query]);

  useEffect(() => {
    if (!open) return;
    lastFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    const focusTimer = window.setTimeout(() => closeBtnRef.current?.focus(), 0);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKey);
      if (lastFocusedRef.current && document.contains(lastFocusedRef.current)) {
        lastFocusedRef.current.focus();
      }
    };
  }, [open, onClose]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#20252B]/60 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-[#D8D1C6] bg-[#FAF8F4] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5E0D8] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#FDF2E7] text-[#A94D0E]">
              <BookOpen className="h-4 w-4" />
            </span>
            <div>
              <h3 id={titleId} className="text-sm font-bold text-[#20252B]">
                Katalog produktów i usług
              </h3>
              <p className="text-[11.5px] text-[#5A626C]">
                Zapisywany lokalnie w przeglądarce - wstawiaj pozycje jednym kliknięciem
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Zamknij katalog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#5A626C] transition-colors hover:bg-[#F3EFE8] hover:text-[#20252B] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <form
            onSubmit={handleAdd}
            className="space-y-2.5 rounded-xl border border-[#E5E0D8] bg-white p-3.5"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#A94D0E]">
              Dodaj pozycję do katalogu
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                aria-label="Nazwa towaru lub usługi"
                placeholder="Nazwa towaru / usługi"
                className={`${STUDIO_INPUT_CLS} sm:col-span-5`}
              />
              <input
                type="text"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                aria-label="Jednostka miary"
                placeholder="j.m."
                className={`${STUDIO_INPUT_CLS} sm:col-span-2`}
              />
              <input
                type="text"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                aria-label={`Cena netto (${currency})`}
                placeholder={`Netto (${currency})`}
                className={`${STUDIO_INPUT_CLS} tabular-nums sm:col-span-3`}
              />
              <select
                value={newVat}
                onChange={(e) => setNewVat(e.target.value)}
                aria-label="Stawka VAT pozycji katalogowej"
                className={`${STUDIO_INPUT_CLS} sm:col-span-2`}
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
                aria-label="Krótki opis (opcjonalnie)"
                placeholder="Krótki opis (opcjonalnie)"
                className={`${STUDIO_INPUT_CLS} min-w-[200px] flex-1`}
              />
              <button
                type="submit"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#20252B] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#313840] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-[#E98636]" />
                Zapisz w katalogu
              </button>
            </div>
          </form>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#646C76]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Szukaj w katalogu"
              placeholder="Szukaj w katalogu..."
              className={`${STUDIO_INPUT_CLS} pl-9`}
            />
          </div>

          <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-xs font-medium text-[#5A626C]">
                {items.length === 0
                  ? "Katalog jest pusty. Dodaj pierwszą usługę lub produkt powyżej."
                  : "Brak pozycji pasujących do wyszukiwania."}
              </p>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E0D8] bg-white px-3.5 py-2.5 transition-colors hover:border-[#D8D1C6]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#20252B]">
                      {item.name}
                    </div>
                    <div className="truncate text-[11px] text-[#5A626C] tabular-nums">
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
                      className="min-h-[34px] rounded-xl bg-[#E98636] px-3 py-1.5 text-[11.5px] font-bold text-[#20252B] transition-colors hover:bg-[#DC7524] cursor-pointer"
                    >
                      Wstaw
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Usuń pozycję ${item.name}`}
                      className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-xl text-[#646C76] transition-colors hover:bg-[#FBEAE8] hover:text-[#9A2C22] cursor-pointer"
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
