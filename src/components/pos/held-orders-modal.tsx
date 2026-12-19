"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Clock,
  PauseCircle,
  Play,
  Trash2,
  User,
  Ticket,
  ShoppingBag,
} from "lucide-react";
import type { Customer } from "./customer-combobox";

export interface HeldCartItem {
  id: number;
  name: string;
  type: "PERFUME" | "BOTTLE";
  stock: number;
  purchasePrice: number;
  sellingPrice: number;
  productCode: string;
  quantity: number;
}

export interface HeldOrder {
  id: string;
  label: string;
  createdAt: string;
  cart: HeldCartItem[];
  customer: Customer | null;
  usePoints: boolean;
  voucherCode: string;
  appliedVoucher: {
    id: number;
    code: string;
    discount: number;
  } | null;
  selectedMethodId: number | null;
}

interface HoldOrderDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  defaultLabel: string;
  itemCount: number;
  totalAmount: number;
  onConfirmHold: (label: string) => void;
}

export function HoldOrderDialog({
  isOpen,
  onOpenChange,
  defaultLabel,
  itemCount,
  totalAmount,
  onConfirmHold,
}: HoldOrderDialogProps) {
  const [label, setLabel] = useState(defaultLabel);

  useEffect(() => {
    if (isOpen) {
      setLabel(defaultLabel);
    }
  }, [isOpen, defaultLabel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirmHold(label.trim());
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PauseCircle className="h-5 w-5 text-amber-600" />
            Tahan Pesanan
          </DialogTitle>
          <DialogDescription>
            Pesanan ({itemCount} item • Rp{" "}
            {totalAmount.toLocaleString("id-ID")}) akan disimpan sementara di
            perangkat ini agar Anda bisa melayani transaksi lain.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="hold-label">Catatan / Nama Pelanggan (Opsional)</Label>
            <Input
              id="hold-label"
              placeholder="Misal: Kak Rina, Baju Hitam, atau Meja 1"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              autoFocus
            />
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-amber-600 hover:bg-amber-700 text-white gap-2"
            >
              <PauseCircle className="h-4 w-4" />
              Simpan &amp; Tahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface HeldOrdersModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  heldOrders: HeldOrder[];
  hasActiveCart: boolean;
  onResumeOrder: (order: HeldOrder, holdActiveFirst: boolean) => void;
  onDeleteOrder: (orderId: string) => void;
  onClearAll: () => void;
}

const calculateOrderEstimate = (order: HeldOrder) => {
  const subtotal = order.cart.reduce(
    (sum, item) => sum + Number(item.sellingPrice) * item.quantity,
    0,
  );
  const voucherDisc = order.appliedVoucher?.discount || 0;
  const afterVoucher = Math.max(0, subtotal - voucherDisc);
  const potentialPoints = Math.floor(afterVoucher / 30000);
  const virtualPoints = (order.customer?.points || 0) + potentialPoints;
  const pointDisc =
    order.usePoints && order.customer && virtualPoints >= 10 ? 30000 : 0;
  return Math.max(0, afterVoucher - pointDisc);
};

const formatHoldTime = (isoDate: string) => {
  try {
    return new Date(isoDate).toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "-";
  }
};

export function HeldOrdersModal({
  isOpen,
  onOpenChange,
  heldOrders,
  hasActiveCart,
  onResumeOrder,
  onDeleteOrder,
  onClearAll,
}: HeldOrdersModalProps) {
  const [pendingResumeOrder, setPendingResumeOrder] =
    useState<HeldOrder | null>(null);
  const [pendingDeleteOrder, setPendingDeleteOrder] =
    useState<HeldOrder | null>(null);
  const [isClearAllConfirmOpen, setIsClearAllConfirmOpen] = useState(false);

  const handleClickResume = (order: HeldOrder) => {
    if (hasActiveCart) {
      setPendingResumeOrder(order);
      return;
    }
    onResumeOrder(order, false);
  };

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[540px] max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-amber-600" />
              Daftar Pesanan Ditahan ({heldOrders.length})
            </DialogTitle>
            <DialogDescription>
              Pilih pesanan yang ingin dilanjutkan ke keranjang kasir. Data
              tersimpan di database dan dapat dibuka dari perangkat lain.
            </DialogDescription>
          </DialogHeader>

          {heldOrders.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground space-y-2 border border-dashed rounded-lg">
              <ShoppingBag className="h-10 w-10 mx-auto opacity-40" />
              <p className="text-sm font-medium">
                Belum ada pesanan yang ditahan.
              </p>
              <p className="text-xs">
                Klik tombol &quot;Tahan&quot; di keranjang saat pelanggan masih
              memilih barang.
              </p>
            </div>
          ) : (
            <ScrollArea className="flex-1 max-h-[52vh] pr-3">
              <div className="space-y-3 py-1">
                {heldOrders.map((order) => {
                  const totalQty = order.cart.reduce(
                    (acc, item) => acc + item.quantity,
                    0,
                  );
                  const estimatedTotal = calculateOrderEstimate(order);

                  return (
                    <div
                      key={order.id}
                      className="rounded-xl border bg-card p-3.5 shadow-sm hover:border-amber-300 transition-colors space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm truncate">
                              {order.label}
                            </span>
                            <Badge
                              variant="secondary"
                              className="text-[11px] font-normal gap-1"
                            >
                              <Clock className="h-3 w-3" />
                              {formatHoldTime(order.createdAt)}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                            {order.customer && (
                              <span className="inline-flex items-center gap-1 text-foreground font-medium">
                                <User className="h-3 w-3 text-primary" />
                                {order.customer.name}
                              </span>
                            )}
                            {order.appliedVoucher && (
                              <Badge
                                variant="outline"
                                className="text-[10px] text-green-700 border-green-300 bg-green-50 gap-1"
                              >
                                <Ticket className="h-3 w-3" />
                                {order.appliedVoucher.code}
                              </Badge>
                            )}
                            {order.usePoints && (
                              <Badge
                                variant="outline"
                                className="text-[10px] text-blue-700 border-blue-300 bg-blue-50"
                              >
                                Tukar Poin
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-bold text-sm text-foreground">
                            Rp {estimatedTotal.toLocaleString("id-ID")}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {totalQty} item
                          </p>
                        </div>
                      </div>

                      <div className="text-xs text-muted-foreground bg-muted/40 rounded-md px-2.5 py-1.5 line-clamp-2">
                        {order.cart
                          .map((i) => `${i.name} (${i.quantity}x)`)
                          .join(", ")}
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-0.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setPendingDeleteOrder(order)}
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-8 px-2.5 gap-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Hapus
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleClickResume(order)}
                          className="h-8 px-3 gap-1.5"
                        >
                          <Play className="h-3.5 w-3.5" />
                          Lanjutkan
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          )}

          <DialogFooter className="flex-row justify-between sm:justify-between items-center pt-2 border-t">
            {heldOrders.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsClearAllConfirmOpen(true)}
                className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
              >
                <Trash2 className="h-4 w-4" />
                Hapus Semua
              </Button>
            ) : (
              <span />
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!pendingDeleteOrder}
        onOpenChange={(open) => {
          if (!open) setPendingDeleteOrder(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus pesanan ditahan?</AlertDialogTitle>
            <AlertDialogDescription>
              Pesanan <strong>{pendingDeleteOrder?.label}</strong> akan dihapus
              permanen dan tidak dapat dipulihkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingDeleteOrder) onDeleteOrder(pendingDeleteOrder.id);
                setPendingDeleteOrder(null);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus Pesanan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={isClearAllConfirmOpen}
        onOpenChange={setIsClearAllConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus semua pesanan ditahan?</AlertDialogTitle>
            <AlertDialogDescription>
              Semua pesanan ditahan akan dihapus permanen dari database.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={onClearAll}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Hapus Semua
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Konfirmasi jika keranjang aktif masih berisi item */}
      <AlertDialog
        open={!!pendingResumeOrder}
        onOpenChange={(open) => {
          if (!open) setPendingResumeOrder(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Keranjang Aktif Masih Terisi</AlertDialogTitle>
            <AlertDialogDescription>
              Anda masih memiliki item di keranjang kasir saat ini. Tahan
              keranjang aktif terlebih dahulu sebelum memuat pesanan{" "}
              <strong>{pendingResumeOrder?.label}</strong>, atau timpa keranjang
              saat ini?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingResumeOrder) {
                  onResumeOrder(pendingResumeOrder, false);
                  setPendingResumeOrder(null);
                }
              }}
              className="bg-destructive hover:bg-destructive/90 text-white"
            >
              Timpa Keranjang
            </AlertDialogAction>
            <AlertDialogAction
              onClick={() => {
                if (pendingResumeOrder) {
                  onResumeOrder(pendingResumeOrder, true);
                  setPendingResumeOrder(null);
                }
              }}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              Tahan Aktif &amp; Lanjutkan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
