"use client";

import * as React from "react";
import { Plus, Trash2, X } from "lucide-react";
import { Input } from "@/components/ui";
import { cn } from "@/lib/utils";

export function TagListField({
  label,
  value,
  onChange,
  placeholder = "Tambah item lalu tekan Enter",
  error,
}: {
  label: string;
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  error?: string;
}) {
  const [draft, setDraft] = React.useState("");

  function add() {
    const item = draft.trim();
    if (!item) return;
    if (!value.includes(item)) onChange([...value, item]);
    setDraft("");
  }

  return (
    <div className="w-full space-y-1.5">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-xl border border-primary/30 px-3 text-sm font-semibold text-primary transition hover:bg-primary-50"
        >
          <Plus className="h-4 w-4" /> Tambah
        </button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-1">
          {value.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-800"
            >
              {item}
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== item))}
                aria-label={`Hapus ${item}`}
                className="text-primary-700 hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
    </div>
  );
}

export interface ItineraryRow {
  day: string;
  title: string;
  description?: string;
}

export function ItineraryField({
  value,
  onChange,
}: {
  value: ItineraryRow[];
  onChange: (next: ItineraryRow[]) => void;
}) {
  function update(index: number, patch: Partial<ItineraryRow>) {
    onChange(value.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  return (
    <div className="w-full space-y-3">
      <div className="flex items-center justify-between">
        <span className="block text-sm font-medium text-slate-700">
          Itinerary
        </span>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...value,
              { day: `Hari ${value.length + 1}`, title: "", description: "" },
            ])
          }
          className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
        >
          <Plus className="h-4 w-4" /> Tambah hari
        </button>
      </div>
      {value.length === 0 && (
        <p className="text-xs text-slate-400">Belum ada itinerary.</p>
      )}
      {value.map((row, index) => (
        <div
          key={index}
          className={cn(
            "space-y-3 rounded-xl border border-slate-100 bg-slate-50 p-3",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">
              Baris {index + 1}
            </span>
            <button
              type="button"
              onClick={() => onChange(value.filter((_, i) => i !== index))}
              aria-label="Hapus baris"
              className="text-slate-400 transition hover:text-red-600"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              placeholder="Hari 1"
              value={row.day}
              onChange={(e) => update(index, { day: e.target.value })}
            />
            <Input
              placeholder="Judul kegiatan"
              value={row.title}
              onChange={(e) => update(index, { title: e.target.value })}
            />
          </div>
          <Input
            placeholder="Deskripsi singkat"
            value={row.description ?? ""}
            onChange={(e) => update(index, { description: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
}
