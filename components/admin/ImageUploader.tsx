"use client";

import * as React from "react";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ui";
import { cn } from "@/lib/utils";

const MAX_SIZE = 2 * 1024 * 1024; // 2 MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function ImageUploader({
  value,
  onChange,
  folder = "umum",
  label = "Foto",
  onUploadingChange,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  folder?: string;
  label?: string;
  onUploadingChange?: (uploading: boolean) => void;
}) {
  const { toast } = useToast();
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  function setBusy(next: boolean) {
    setUploading(next);
    onUploadingChange?.(next);
  }

  async function handleFile(file: File) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast({
        title: "Format tidak didukung",
        description: "Gunakan gambar JPG, PNG, atau WEBP.",
        variant: "error",
      });
      return;
    }
    if (file.size > MAX_SIZE) {
      toast({
        title: "Ukuran terlalu besar",
        description: "Maksimum ukuran gambar adalah 2 MB.",
        variant: "error",
      });
      return;
    }

    const supabase = createClient();
    setBusy(true);
    try {
      const ext = EXT[file.type] ?? "jpg";
      const path = `${folder}/${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}.${ext}`;

      const { error } = await supabase.storage
        .from("admin-uploads")
        .upload(path, file, { upsert: false, contentType: file.type });

      if (error) {
        toast({
          title: "Gagal mengunggah",
          description: error.message,
          variant: "error",
        });
        return;
      }

      const { data } = supabase.storage.from("admin-uploads").getPublicUrl(path);
      onChange(data.publicUrl);
      toast({ title: "Gambar terunggah", variant: "success" });
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="w-full space-y-1.5">
      <span className="block text-sm font-medium text-slate-700">{label}</span>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            "relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50",
          )}
        >
          {uploading ? (
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          ) : value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt={label} className="h-full w-full object-cover" />
          ) : (
            <ImagePlus className="h-6 w-6 text-slate-400" />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-primary/30 px-3 text-sm font-semibold text-primary transition hover:bg-primary-50 disabled:opacity-60"
            >
              {uploading ? "Mengunggah..." : "Pilih Gambar"}
            </button>
            {value && !uploading && (
              <button
                type="button"
                onClick={() => onChange(null)}
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                <Trash2 className="h-4 w-4" /> Hapus
              </button>
            )}
          </div>
          <p className="text-xs text-slate-400">
            JPG, PNG, atau WEBP. Maksimum 2 MB.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />
    </div>
  );
}
