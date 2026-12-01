"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import axios from "@/lib/axios";
import { toast } from "sonner";
import { motion } from "framer-motion";

// Import Shadcn UI
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Loader2,
  Sparkles,
  CheckCircle2,
  Flower2,
  Edit2,
} from "lucide-react";

const PHONE_REGEX = /^628\d{7,12}$/;

const normalizePhone = (value: string) => {
  let cleaned = value.replace(/\D/g, "");
  if (cleaned.startsWith("08")) {
    cleaned = "628" + cleaned.slice(2);
  } else if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1);
  } else if (cleaned.startsWith("8")) {
    cleaned = "62" + cleaned;
  }
  return cleaned;
};

function RegisterForm() {
  const searchParams = useSearchParams();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [isPhoneLocked, setIsPhoneLocked] = useState(false);
  const [errors, setErrors] = useState<{ phone?: string; name?: string }>({});
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    const rawPhone = searchParams.get("phone");
    // Deteksi apakah nomor valid (bukan LID internal WhatsApp 15 digit berawalan 250...)
    if (rawPhone && !(rawPhone.length >= 15 && rawPhone.startsWith("250"))) {
      const normalized = normalizePhone(rawPhone);
      setPhone(normalized);
      setIsPhoneLocked(PHONE_REGEX.test(normalized));
    } else {
      setIsPhoneLocked(false);
    }
  }, [searchParams]);

  const handlePhoneChange = (value: string) => {
    const normalized = normalizePhone(value);
    setPhone(normalized);
    if (errors.phone) {
      setErrors((prev) => ({
        ...prev,
        phone:
          normalized && !PHONE_REGEX.test(normalized)
            ? "Nomor WhatsApp harus diawali 628 dan terdiri dari 10–15 digit."
            : undefined,
      }));
    }
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (errors.name) {
      setErrors((prev) => ({
        ...prev,
        name:
          value.trim().length < 3 ? "Nama minimal 3 karakter." : undefined,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const normalizedPhone = normalizePhone(phone);
    const trimmedName = name.trim();
    const newErrors: { phone?: string; name?: string } = {};

    if (!normalizedPhone) {
      newErrors.phone = "Nomor WhatsApp wajib diisi.";
    } else if (!PHONE_REGEX.test(normalizedPhone)) {
      newErrors.phone =
        "Nomor WhatsApp tidak valid. Gunakan format 08... atau 628... (10–15 digit).";
    }

    if (trimmedName.length < 3) {
      newErrors.name = "Nama minimal 3 karakter.";
    }

    if (newErrors.phone || newErrors.name) {
      setErrors(newErrors);
      setPhone(normalizedPhone);
      toast.error(newErrors.phone || newErrors.name);
      return;
    }

    setErrors({});
    setPhone(normalizedPhone);
    setIsLoading(true);
    try {
      await axios.post("/customers", {
        name: trimmedName,
        phoneNumber: normalizedPhone,
      });
      setName(trimmedName);
      toast.success("Selamat! Kamu resmi jadi member My Perfume.");
      setIsSuccess(true);
    } catch (error: any) {
      toast.error(
        error?.response?.data?.error || "Terjadi kesalahan saat pendaftaran.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center space-y-4 p-8 bg-white rounded-3xl shadow-2xl border border-rose-100 max-w-sm mx-auto"
      >
        <div className="flex justify-center">
          <div className="bg-green-100 p-4 rounded-full">
            <CheckCircle2 className="h-12 w-12 text-green-600" />
          </div>
        </div>
        <h2 className="text-2xl font-bold text-slate-800">
          Pendaftaran Berhasil!
        </h2>

        <p className="text-slate-600 leading-relaxed">
          Terima kasih Kak{" "}
          <strong className="text-black font-extrabold">{name}</strong>. <br />
          Sekarang Kakak resmi menjadi bagian dari keluarga <strong>My Perfume</strong>.
        </p>

        <Button
          onClick={() => (window.location.href = "whatsapp://")}
          className="mt-4 bg-slate-800 hover:bg-slate-900 text-white rounded-xl px-8"
        >
          Selesai & Kembali
        </Button>
      </motion.div>
    );
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-rose-50 via-slate-50 to-teal-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <Card className="border-none shadow-[0_20px_50px_rgba(0,0,0,0.1)] backdrop-blur-sm bg-white/90">
          <CardHeader className="space-y-2 pb-6">
            <div className="flex justify-center mb-2">
              <div className="bg-gradient-to-br from-rose-400 to-pink-500 p-3 rounded-2xl shadow-lg rotate-3">
                <Flower2 className="h-8 w-8 text-white" />
              </div>
            </div>
            <CardTitle className="text-3xl font-extrabold text-center bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-slate-500 italic">
              My Perfume
            </CardTitle>
            <CardDescription className="text-center text-slate-500 text-base">
              Eksklusif untuk Kakak. Daftar member dan dapatkan poin di setiap
              semprotan keharuman!
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="phone"
                    className="text-slate-700 font-medium ml-1"
                  >
                    Nomor WhatsApp {isPhoneLocked ? "Terdeteksi" : ""}
                  </Label>
                  {isPhoneLocked && (
                    <button
                      type="button"
                      onClick={() => setIsPhoneLocked(false)}
                      className="text-xs text-rose-500 hover:text-rose-600 font-medium inline-flex items-center gap-1 hover:underline"
                    >
                      <Edit2 className="h-3 w-3" />
                      Ubah Nomor
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="numeric"
                    required
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    readOnly={isPhoneLocked}
                    placeholder="Contoh: 081234567890 (otomatis jadi 628...)"
                    className={`h-12 pl-4 text-base ${
                      isPhoneLocked
                        ? "bg-slate-50/70 border-slate-200 text-slate-600 font-mono cursor-not-allowed italic"
                        : errors.phone
                          ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                          : "border-slate-200 focus:border-rose-300 focus:ring-rose-200"
                    }`}
                  />
                  {isPhoneLocked && (
                    <div className="absolute right-3 top-3.5">
                      <CheckCircle2 className="h-5 w-5 text-green-500 opacity-80" />
                    </div>
                  )}
                </div>
                {errors.phone ? (
                  <p className="text-xs text-red-500 ml-1 font-medium">
                    {errors.phone}
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-400 ml-1 italic">
                    *Awalan 08 otomatis diubah ke 628. Digunakan untuk menyimpan poin Kakak.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="name"
                  className="text-slate-700 font-medium ml-1"
                >
                  Nama Panggilan / Lengkap
                </Label>
                <Input
                  id="name"
                  required
                  minLength={3}
                  placeholder="Contoh: Rehan, Aditya, Arya (min. 3 huruf)"
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className={`h-12 transition-all rounded-lg text-lg ${
                    errors.name
                      ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                      : "border-slate-200 focus:border-rose-300 focus:ring-rose-200"
                  }`}
                />
                {errors.name && (
                  <p className="text-xs text-red-500 ml-1 font-medium">
                    {errors.name}
                  </p>
                )}
              </div>
            </CardContent>

            <CardFooter className="pt-4 pb-8">
              <Button
                type="submit"
                className="w-full h-12 text-lg font-semibold bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 shadow-lg shadow-rose-200 transition-all active:scale-[0.98] rounded-xl gap-2"
                disabled={isLoading || !name.trim() || !phone.trim()}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Sparkles className="h-5 w-5" />
                    Gabung Jadi Member
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        <p className="text-center mt-6 text-slate-400 text-sm">
          &copy; {new Date().getFullYear()} My Perfume Store. All rights
          reserved.
        </p>
      </motion.div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col justify-center items-center min-h-screen bg-slate-50 space-y-4">
          <Loader2 className="h-10 w-10 animate-spin text-rose-500" />
          <p className="text-slate-500 font-medium">Menyiapkan halaman...</p>
        </div>
      }
    >
      <RegisterForm />
    </Suspense>
  );
}
