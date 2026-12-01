// frontend/src/components/pos/payment-modal.tsx
"use client";

import { useState, useEffect, FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowLeftRight,
  Banknote,
  Check,
  CreditCard,
  Loader2,
  Printer,
  QrCode,
  Tag,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface PaymentMethodOption {
  id: number;
  name: string;
}

type PaymentMethodKey = "tunai" | "qris" | "transfer";

const PAYMENT_OPTIONS: {
  key: PaymentMethodKey;
  label: string;
  matcher: RegExp;
  icon: typeof Banknote;
}[] = [
  { key: "tunai", label: "Tunai", matcher: /tunai|cash/i, icon: Banknote },
  { key: "qris", label: "QRIS", matcher: /qris/i, icon: QrCode },
  {
    key: "transfer",
    label: "Transfer",
    matcher: /transfer|bank|bca|bri|mandiri/i,
    icon: ArrowLeftRight,
  },
];

interface PaymentModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  totalAmount: number;
  cashPaid: string;
  onCashPaidChange: (value: string) => void;
  onSubmit: (
    cashPaid: number,
    change: number,
    options?: { printReceipt?: boolean; paymentMethodLabel?: string },
  ) => void;
  isSubmitting: boolean;
  paymentMethods: PaymentMethodOption[];
  selectedMethodId: number | null;
  onSelectMethod: (id: number | null) => void;
  // Voucher props (khusus di dalam modal pembayaran)
  voucherCode: string;
  onVoucherCodeChange: (val: string) => void;
  onCheckVoucher: () => void;
  onRemoveVoucher: () => void;
  appliedVoucher: { id: number; code: string; discount: number } | null;
  isCheckingVoucher: boolean;
}

export function PaymentModal({
  isOpen,
  onOpenChange,
  totalAmount,
  cashPaid,
  onCashPaidChange,
  onSubmit,
  isSubmitting,
  paymentMethods,
  selectedMethodId,
  onSelectMethod,
  voucherCode,
  onVoucherCodeChange,
  onCheckVoucher,
  onRemoveVoucher,
  appliedVoucher,
  isCheckingVoucher,
}: PaymentModalProps) {
  const [selectedKey, setSelectedKey] = useState<PaymentMethodKey>("tunai");
  const [showVoucherInput, setShowVoucherInput] = useState(false);

  // Sinkronkan tombol aktif saat modal dibuka
  useEffect(() => {
    if (!isOpen) return;

    const currentMethod = paymentMethods.find((m) => m.id === selectedMethodId);
    let matchedKey: PaymentMethodKey = "tunai";
    if (currentMethod) {
      const found = PAYMENT_OPTIONS.find((opt) =>
        opt.matcher.test(currentMethod.name),
      );
      if (found) matchedKey = found.key;
    } else {
      const defaultCash =
        paymentMethods.find((m) => /tunai|cash/i.test(m.name)) ||
        paymentMethods[0];
      if (defaultCash) onSelectMethod(defaultCash.id);
    }

    setSelectedKey(matchedKey);
    setShowVoucherInput(Boolean(appliedVoucher));
  }, [isOpen]);

  // Jika QRIS/Transfer aktif dan totalAmount berubah (mis. karena voucher), sesuaikan Nominal Diterima otomatis
  useEffect(() => {
    if (!isOpen) return;
    if (selectedKey !== "tunai") {
      onCashPaidChange(totalAmount.toString());
    }
  }, [isOpen, selectedKey, totalAmount]);

  const handleSelectPaymentOption = (key: PaymentMethodKey) => {
    setSelectedKey(key);
    const option = PAYMENT_OPTIONS.find((o) => o.key === key);
    const matchedMethod = option
      ? paymentMethods.find((m) => option.matcher.test(m.name))
      : undefined;

    if (matchedMethod) {
      onSelectMethod(matchedMethod.id);
    } else if (key === "tunai" && paymentMethods[0]) {
      onSelectMethod(paymentMethods[0].id);
    } else {
      onSelectMethod(null);
    }

    if (key === "tunai") {
      onCashPaidChange("");
    } else {
      onCashPaidChange(totalAmount.toString());
    }
  };

  const cashAmount = Number(cashPaid) || 0;
  const rawDifference = cashAmount - totalAmount;
  const change = rawDifference > 0 ? rawDifference : 0;
  const isCashInsufficient = cashAmount < totalAmount;

  const activeLabel =
    PAYMENT_OPTIONS.find((o) => o.key === selectedKey)?.label || "Tunai";

  const triggerSubmit = (printReceipt: boolean) => {
    if (isCashInsufficient) {
      toast.error("Nominal diterima kurang dari total pembayaran.");
      return;
    }
    onSubmit(cashAmount, change, {
      printReceipt,
      paymentMethodLabel: activeLabel,
    });
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    triggerSubmit(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-[440px] p-0 overflow-hidden rounded-2xl border-neutral-200 gap-0"
      >
        {/* Header Pembayaran */}
        <DialogHeader className="px-5 py-4 flex-row items-center justify-between space-y-0 border-b border-dashed border-neutral-200">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-neutral-900" />
            <DialogTitle className="text-lg font-bold text-neutral-950">
              Pembayaran
            </DialogTitle>
          </div>
          <DialogDescription className="sr-only">
            Pilih metode pembayaran, masukkan nominal diterima, atau terapkan
            kode voucher.
          </DialogDescription>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-8 w-8 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 flex items-center justify-center transition-colors"
            aria-label="Tutup modal pembayaran"
          >
            <X className="h-4 w-4" />
          </button>
        </DialogHeader>

        <form onSubmit={handleFormSubmit} className="px-5 py-4 space-y-4">
          {/* Total Pembayaran */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-neutral-600">Total Pembayaran:</span>
            <span className="text-2xl font-extrabold text-neutral-950">
              Rp {totalAmount.toLocaleString("id-ID")}
            </span>
          </div>

          {/* Metode Pembayaran: Tunai, QRIS, Transfer */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-neutral-900">
              Metode Pembayaran:
            </Label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isActive = selectedKey === option.key;
                return (
                  <button
                    key={option.key}
                    type="button"
                    onClick={() => handleSelectPaymentOption(option.key)}
                    className={`h-11 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      isActive
                        ? "bg-neutral-950 text-white border-neutral-950 shadow-sm"
                        : "bg-white text-neutral-800 border-neutral-200 hover:bg-neutral-50"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nominal Diterima */}
          <div className="space-y-2.5">
            <Label
              htmlFor="cash-paid"
              className="text-sm font-semibold text-neutral-900"
            >
              Nominal Diterima:
            </Label>
            <Input
              id="cash-paid"
              type="number"
              inputMode="numeric"
              min={0}
              value={cashPaid}
              onChange={(e) => onCashPaidChange(e.target.value)}
              placeholder="0"
              className="h-12 text-center text-xl font-bold rounded-xl border-neutral-200 focus-visible:ring-neutral-900"
              autoFocus
            />

            {/* Quick Cash Buttons */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCashPaidChange(totalAmount.toString())}
                className="h-8 px-3 rounded-lg border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
              >
                Uang Pas
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCashPaidChange("50000")}
                className="h-8 px-3 rounded-lg border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
              >
                50k
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onCashPaidChange("100000")}
                className="h-8 px-3 rounded-lg border-neutral-200 text-xs font-medium text-neutral-800 hover:bg-neutral-100"
              >
                100k
              </Button>
            </div>
          </div>

          {/* Kotak Kembalian */}
          <div className="rounded-xl bg-neutral-100/90 border border-neutral-200/80 py-4 px-3 text-center space-y-1">
            <p className="text-xs font-medium text-neutral-500">Kembalian</p>
            <p
              className={`text-2xl font-extrabold ${
                rawDifference < 0 ? "text-red-700" : "text-neutral-950"
              }`}
            >
              {rawDifference < 0
                ? `-Rp ${Math.abs(rawDifference).toLocaleString("id-ID")}`
                : `Rp ${change.toLocaleString("id-ID")}`}
            </p>
          </div>

          {/* + Voucher Promo (Hanya di Modal Pembayaran) */}
          <div className="space-y-2">
            {!showVoucherInput && !appliedVoucher ? (
              <button
                type="button"
                onClick={() => setShowVoucherInput(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-neutral-950 transition-colors"
              >
                <Tag className="h-3.5 w-3.5" />
                <span>+ Voucher promo</span>
              </button>
            ) : (
              <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-neutral-700 inline-flex items-center gap-1.5">
                    <Tag className="h-3.5 w-3.5" />
                    Kode Voucher
                  </span>
                  {!appliedVoucher && (
                    <button
                      type="button"
                      onClick={() => setShowVoucherInput(false)}
                      className="text-xs text-neutral-400 hover:text-neutral-700"
                    >
                      Tutup
                    </button>
                  )}
                </div>

                {appliedVoucher ? (
                  <div className="flex items-center justify-between bg-white border border-neutral-200 rounded-lg px-3 py-2 text-xs">
                    <div>
                      <span className="font-bold text-neutral-950">
                        {appliedVoucher.code}
                      </span>
                      <span className="ml-2 text-neutral-600">
                        (-Rp {appliedVoucher.discount.toLocaleString("id-ID")})
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={onRemoveVoucher}
                      className="h-6 w-6 text-neutral-500 hover:text-neutral-950"
                      title="Hapus voucher"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex gap-1.5">
                    <Input
                      placeholder="Masukkan kode voucher..."
                      className="h-9 text-xs bg-white border-neutral-200"
                      value={voucherCode}
                      onChange={(e) =>
                        onVoucherCodeChange(e.target.value.toUpperCase())
                      }
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={onCheckVoucher}
                      disabled={isCheckingVoucher || !voucherCode.trim()}
                      className="h-9 px-3 bg-neutral-950 hover:bg-neutral-800 text-white text-xs"
                    >
                      {isCheckingVoucher ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Pakai"
                      )}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2 Tombol Footer: Proses Saja & Selesai & Cetak */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Button
              type="submit"
              variant="outline"
              disabled={isSubmitting || isCashInsufficient}
              className="h-11 rounded-xl border-neutral-300 bg-white text-neutral-900 hover:bg-neutral-100 text-xs sm:text-sm font-semibold gap-1.5"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              <span>Proses Saja</span>
            </Button>

            <Button
              type="button"
              onClick={() => triggerSubmit(true)}
              disabled={isSubmitting || isCashInsufficient}
              className="h-11 rounded-xl bg-neutral-950 hover:bg-neutral-800 text-white text-xs sm:text-sm font-semibold gap-1.5"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              <span>Selesai &amp; Cetak</span>
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
