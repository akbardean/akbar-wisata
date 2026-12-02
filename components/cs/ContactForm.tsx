"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, Send } from "lucide-react";
import { Button, Input, Textarea } from "@/components/ui";
import { sendCsMessage } from "@/lib/actions/cs";
import type { ActionState } from "@/lib/actions/auth";
import { useAuth } from "@/hooks/useAuth";

export function ContactForm() {
  const { user } = useAuth();
  const [state, formAction, pending] = useActionState<ActionState, FormData>(
    sendCsMessage,
    {},
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  const [prevUser, setPrevUser] = useState(user);
  if (user !== prevUser) {
    setPrevUser(user);
    if (user) {
      setName((prev) => prev || user.profile?.full_name || "");
      setEmail((prev) => prev || user.email || "");
      setPhone((prev) => prev || user.profile?.phone || "");
    }
  }

  // Setelah pesan berhasil terkirim, kosongkan isi pesan & subjek.
  const [prevState, setPrevState] = useState(state);
  if (state !== prevState) {
    setPrevState(state);
    if (state.success) {
      setSubject("");
      setMessage("");
    }
  }

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-semibold text-slate-900">
          Kirim Pesan ke Kami
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Isi formulir dan tim customer service akan merespons secepatnya.
        </p>
      </div>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {state.error}
        </div>
      )}
      {state.success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-700"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          {state.success}
        </div>
      )}

      <Input
        label="Nama"
        name="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nama lengkap"
        maxLength={100}
        required
      />
      <Input
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="nama@email.com"
        maxLength={254}
        required
      />
      <Input
        label="Subjek"
        name="subject"
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Ringkasan pertanyaan Anda (opsional)"
        maxLength={150}
      />
      <Input
        label="No. HP / WhatsApp"
        name="phone"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder="08xxxxxxxxxx (opsional, untuk balasan cepat)"
        maxLength={20}
      />
      <Textarea
        label="Pesan"
        name="message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Tuliskan pertanyaan atau keluhan Anda... (minimal 10 karakter)"
        maxLength={2000}
        required
      />

      {/* Honeypot: tidak terlihat manusia, diisi bot (uncontrolled). Jangan dihapus. */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />

      <Button type="submit" loading={pending} className="w-full justify-center">
        <Send className="h-4 w-4" /> Kirim Pesan
      </Button>
    </form>
  );
}
