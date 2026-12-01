"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { CreditCard, Nfc, UserPlus, X } from "lucide-react";
import { CustomerCombobox, Customer } from "./customer-combobox";

interface MemberPromoModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCustomer: Customer | null;
  onSelectCustomer: (customer: Customer | null) => void;
  onOpenAddCustomer: () => void;
  onStartNfcScan: () => void;
  isNfcScanning: boolean;
  usePoints: boolean;
  onUsePointsChange: (val: boolean) => void;
  totalVirtualPoints: number;
  potentialPoints: number;
}

export function MemberPromoModal({
  isOpen,
  onOpenChange,
  selectedCustomer,
  onSelectCustomer,
  onOpenAddCustomer,
  onStartNfcScan,
  isNfcScanning,
  usePoints,
  onUsePointsChange,
  totalVirtualPoints,
  potentialPoints,
}: MemberPromoModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-neutral-950">
            <CreditCard className="h-5 w-5" />
            Pilih Member &amp; Poin
          </DialogTitle>
          <DialogDescription>
            Cari pelanggan member, scan kartu NFC, atau daftarkan pelanggan baru.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          {/* Bagian Member / Pelanggan */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wide text-neutral-600">
              Pelanggan / Member
            </Label>
            <div className="flex gap-1.5 items-start">
              <div className="flex-1 min-w-0">
                {selectedCustomer ? (
                  <div className="flex items-center justify-between rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-semibold text-sm text-neutral-950 truncate">
                        {selectedCustomer.name}
                      </p>
                      <p className="text-xs text-neutral-600">
                        Poin saat ini: {selectedCustomer.points}
                        {selectedCustomer.rfmSegment
                          ? ` • ${selectedCustomer.rfmSegment}`
                          : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onSelectCustomer(null)}
                      className="h-8 w-8 text-neutral-500 hover:text-neutral-950"
                      title="Hapus pilihan pelanggan"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <CustomerCombobox onSelectCustomer={onSelectCustomer} />
                )}
              </div>

              {!selectedCustomer && (
                <div className="flex gap-1 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={onStartNfcScan}
                    title="Scan Kartu NFC (Klik lagi untuk batal)"
                    className={
                      isNfcScanning
                        ? "animate-pulse border-neutral-950 bg-neutral-950 text-white"
                        : "border-neutral-300"
                    }
                  >
                    <Nfc className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={onOpenAddCustomer}
                    title="Tambah Pelanggan Baru"
                    className="border-neutral-300"
                  >
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Tukar Poin */}
          {selectedCustomer && totalVirtualPoints >= 10 && (
            <div className="flex items-center justify-between rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <Label htmlFor="member-pts" className="flex flex-col gap-0.5 cursor-pointer">
                <span className="font-semibold text-sm text-neutral-950">
                  Tukar 10 Poin (-Rp 30.000)
                </span>
                <span className="text-xs font-normal text-neutral-500">
                  Saldo: {selectedCustomer.points} + Transaksi ini: {potentialPoints}
                </span>
              </Label>
              <Switch
                id="member-pts"
                checked={usePoints}
                onCheckedChange={onUsePointsChange}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            onClick={() => onOpenChange(false)}
            className="w-full bg-neutral-950 hover:bg-neutral-800 text-white"
          >
            Selesai
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
