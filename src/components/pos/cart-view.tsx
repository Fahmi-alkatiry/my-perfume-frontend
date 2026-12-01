// frontend/src/components/pos/cart-view.tsx
"use client";

import {
  Minus,
  Plus,
  Trash2,
  DoorClosed,
  PauseCircle,
  Clock,
  ShoppingCart,
  ChevronDown,
  CreditCard,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Customer } from "./customer-combobox";

interface Product {
  id: number;
  name: string;
  sellingPrice: number;
  stock: number;
}

interface CartItem extends Product {
  quantity: number;
}

interface CartViewProps {
  cart: CartItem[];
  selectedCustomer: Customer | null;
  usePoints: boolean;
  onUsePointsChange: (value: boolean) => void;
  subtotal: number;
  discountAmount: number;
  cartTotal: number;
  isSubmitting: boolean;
  onUpdateQuantity: (productId: number, newQuantity: number) => void;
  onRemoveFromCart: (productId: number) => void;
  onOpenPaymentModal: () => void;
  onOpenEndShiftModal: () => void;
  appliedVoucher: { code: string; discount: number } | null;
  // Member modal trigger
  onOpenMemberModal: () => void;
  // Tahan Pesanan
  heldOrdersCount: number;
  onOpenHoldDialog: () => void;
  onOpenHeldOrdersModal: () => void;
  // Mobile bottom-sheet collapse bar
  onCloseSheet?: () => void;
}

export function CartView({
  cart,
  selectedCustomer,
  usePoints,
  onUsePointsChange,
  subtotal,
  discountAmount,
  cartTotal,
  isSubmitting,
  onUpdateQuantity,
  onRemoveFromCart,
  onOpenPaymentModal,
  onOpenEndShiftModal,
  appliedVoucher,
  onOpenMemberModal,
  heldOrdersCount,
  onOpenHoldDialog,
  onOpenHeldOrdersModal,
  onCloseSheet,
}: CartViewProps) {
  const voucherDiscount = appliedVoucher ? appliedVoucher.discount : 0;
  const potentialPoints = Math.floor(
    Math.max(0, subtotal - voucherDiscount) / 30000,
  );
  const totalVirtualPoints = (selectedCustomer?.points || 0) + potentialPoints;
  const totalItemQty = cart.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <div
      className={`flex flex-1 flex-col min-h-0 ${
        onCloseSheet ? "bg-neutral-950" : "bg-white"
      }`}
    >
      {/* Top Black Summary Bar (Mobile Bottom Sheet Header) */}
      {onCloseSheet && (
        <button
          type="button"
          onClick={onCloseSheet}
          className="w-full shrink-0 bg-neutral-950 text-white px-3.5 py-2.5 flex items-center justify-between active:bg-neutral-900 transition-colors"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
            <ShoppingCart className="h-4 w-4" />
            <span>{totalItemQty} Item(s)</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold">
            <span>Rp {cartTotal.toLocaleString("id-ID")}</span>
            <ChevronDown className="h-4 w-4 text-neutral-300" />
          </div>
        </button>
      )}

      {/* White Panel */}
      <div
        className={`flex flex-1 flex-col min-h-0 bg-white overflow-hidden ${
          onCloseSheet ? "rounded-t-2xl" : ""
        }`}
      >
        {/* Header Daftar Pesanan */}
        <div className="px-3.5 py-2.5 border-b border-neutral-200 shrink-0 flex justify-between items-center gap-2 bg-white">
          <div className="flex items-center gap-1.5 min-w-0">
            <ShoppingCart className="h-4 w-4 text-neutral-950 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-neutral-950 truncate">
              Daftar Pesanan
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenHeldOrdersModal}
              className={`h-7 px-2 rounded-md border-neutral-300 text-[11px] font-medium gap-1 ${
                heldOrdersCount > 0
                  ? "bg-neutral-100 border-neutral-900 text-neutral-950"
                  : "text-neutral-700 hover:bg-neutral-100"
              }`}
              title="Lihat Daftar Pesanan Ditahan"
            >
              <Clock className="h-3 w-3" />
              <span>Tahan Pesanan</span>
              {heldOrdersCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-bold text-white">
                  {heldOrdersCount}
                </span>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onOpenEndShiftModal}
              className="h-7 px-2 rounded-md border-neutral-300 text-[11px] font-medium text-neutral-700 hover:bg-neutral-100 gap-1"
              title="Tutup Shift"
            >
              <DoorClosed className="h-3 w-3" />
              <span>Shift</span>
            </Button>
          </div>
        </div>

        {/* Daftar Item (Card Layout Compact Hitam Putih) */}
        <ScrollArea className="flex-1 min-h-0 px-3 py-2">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-36 text-center text-neutral-400 space-y-1.5 border border-dashed border-neutral-200 rounded-xl">
              <ShoppingCart className="h-7 w-7 opacity-40" />
              <p className="text-xs font-medium text-neutral-500">
                Keranjang masih kosong
              </p>
              <p className="text-[11px] text-neutral-400">
                Pilih produk untuk memulai transaksi.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {cart.map((item) => {
                const lineTotal = Number(item.sellingPrice) * item.quantity;
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-neutral-200/90 bg-neutral-50/70 px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-[13px] text-neutral-950 leading-tight truncate">
                        {item.name}
                      </p>
                      <p className="font-bold text-[13px] text-neutral-950 shrink-0">
                        Rp {lineTotal.toLocaleString("id-ID")}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <p className="text-[11px] text-neutral-500">
                        @ Rp {Number(item.sellingPrice).toLocaleString("id-ID")}
                      </p>

                      <div className="flex items-center gap-1.5">
                        <div className="inline-flex items-center rounded-md border border-neutral-200 bg-white h-6">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity - 1)
                            }
                            className="w-6 h-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-l-md transition-colors"
                            aria-label="Kurangi jumlah"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-[11px] font-bold text-neutral-950 select-none">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateQuantity(item.id, item.quantity + 1)
                            }
                            className="w-6 h-full flex items-center justify-center text-neutral-700 hover:bg-neutral-100 rounded-r-md transition-colors"
                            aria-label="Tambah jumlah"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-neutral-400 hover:text-neutral-950 hover:bg-neutral-200/60"
                          onClick={() => onRemoveFromCart(item.id)}
                          title="Hapus item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </ScrollArea>

        {/* Footer Ringkasan & Aksi */}
        <div className="px-3.5 pt-2.5 pb-3 border-t border-neutral-200 shrink-0 bg-white space-y-2">
          {/* Info Member & Tukar Poin Cepat jika aktif */}
          {selectedCustomer && totalVirtualPoints >= 10 && (
            <div className="flex items-center justify-between px-2.5 py-1.5 bg-neutral-100 rounded-lg border border-neutral-200">
              <Label
                htmlFor="pts-inline"
                className="flex flex-col cursor-pointer"
              >
                <span className="text-xs font-semibold text-neutral-950">
                  Tukar 10 Poin (-Rp 30.000)
                </span>
                <span className="text-[10px] font-normal text-neutral-500">
                  Saldo: {selectedCustomer.points} + Baru: {potentialPoints}
                </span>
              </Label>
              <Switch
                id="pts-inline"
                checked={usePoints}
                onCheckedChange={onUsePointsChange}
              />
            </div>
          )}

          {/* Subtotal */}
          <div className="flex justify-between items-center text-xs text-neutral-600">
            <span>Subtotal</span>
            <span className="font-semibold text-neutral-900">
              Rp {subtotal.toLocaleString("id-ID")}
            </span>
          </div>

          {/* Diskon (Voucher / Poin) jika ada */}
          {discountAmount > 0 && (
            <div className="flex justify-between items-center text-xs text-neutral-700">
              <span>
                Diskon{appliedVoucher ? ` (${appliedVoucher.code})` : ""}
              </span>
              <span className="font-semibold text-neutral-950">
                - Rp {discountAmount.toLocaleString("id-ID")}
              </span>
            </div>
          )}

          {/* Total */}
          <div className="flex justify-between items-center pt-0.5">
            <span className="text-sm font-bold text-neutral-950">Total</span>
            <span className="text-lg font-extrabold text-neutral-950">
              Rp {cartTotal.toLocaleString("id-ID")}
            </span>
          </div>

          {/* Tombol 2 Kolom: MEMBER (F3) & TAHAN */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onOpenMemberModal}
              className={`h-9 rounded-lg text-[11px] font-bold uppercase tracking-wide gap-1.5 ${
                selectedCustomer
                  ? "border-neutral-950 bg-neutral-100 text-neutral-950 hover:bg-neutral-200"
                  : "border-neutral-300 text-neutral-900 hover:bg-neutral-100"
              }`}
              title="Pilih Member / Poin (F3)"
            >
              <CreditCard className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {selectedCustomer ? selectedCustomer.name : "MEMBER (F3)"}
              </span>
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={onOpenHoldDialog}
              disabled={isSubmitting || cart.length === 0}
              className="h-9 rounded-lg border-neutral-300 text-[11px] font-bold uppercase tracking-wide text-neutral-900 hover:bg-neutral-100 gap-1.5"
              title="Tahan pesanan sementara"
            >
              <PauseCircle className="h-3.5 w-3.5 shrink-0" />
              <span>TAHAN</span>
            </Button>
          </div>

          {/* Tombol Utama Hitam Putih: TERIMA PEMBAYARAN */}
          <Button
            type="button"
            onClick={onOpenPaymentModal}
            disabled={isSubmitting || cart.length === 0}
            className="w-full h-10 rounded-lg bg-neutral-950 hover:bg-neutral-800 text-white text-xs sm:text-sm font-bold uppercase tracking-wider gap-2"
          >
            <CreditCard className="h-4 w-4" />
            <span>TERIMA PEMBAYARAN</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
