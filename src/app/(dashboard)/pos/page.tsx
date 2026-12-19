// frontend/src/app/(dashboard)/pos/page.tsx
"use client";

import { useState, useEffect, useMemo, FormEvent } from "react";
import axios from "@/lib/axios";
import { toast } from "sonner";
import { useRouter } from "next/navigation";

import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShoppingCart, Loader2, LogOut, ChevronUp } from "lucide-react";
import { useNFC } from "@/hooks/useNFC";

import { ProductListView } from "@/components/pos/product-list-view";
import { CartView } from "@/components/pos/cart-view";
import { PaymentModal } from "@/components/pos/payment-modal";
import { MemberPromoModal } from "@/components/pos/member-promo-modal";
import type { Customer } from "@/components/pos/customer-combobox";
import {
  HeldOrder,
  HoldOrderDialog,
  HeldOrdersModal,
} from "@/components/pos/held-orders-modal";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
// --- Tipe Data ---
export interface Product {
  id: number;
  name: string;
  type: "PERFUME" | "BOTTLE";
  stock: number;
  purchasePrice: number;
  sellingPrice: number;
  productCode: string;
}
export interface CartItem extends Product {
  quantity: number;
}
export type { Customer };
interface PaymentMethod {
  id: number;
  name: string;
}

const API_URL_PRODUCTS = "/products";
const API_URL_CUSTOMERS = "/customers"; // <-- API Customer
const API_URL_TRANSACTIONS = "/transactions";
const API_URL_AUTH_ME = "/auth/me";
const API_URL_PAYMENT_METHODS = "/payment-methods";
const API_URL_SHIFTS = "/shifts";
const API_URL_VOUCHER_CHECK = "/vouchers/check";
const API_URL_HELD_ORDERS = "/held-orders";

export default function PosPage() {
  const router = useRouter();

  // Data
  const [products, setProducts] = useState<Product[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);

  // UI
  const [productSearchTerm, setProductSearchTerm] = useState("");
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  // Transaksi
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const savedCustomer = localStorage.getItem("myPerfumeSelectedCustomer");
      return savedCustomer ? JSON.parse(savedCustomer) : null;
    } catch {
      return null;
    }
  });
  const [usePoints, setUsePoints] = useState(false);
  const [selectedMethodId, setSelectedMethodId] = useState<number | null>(null);

  // Voucher
  const [voucherCode, setVoucherCode] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    id: number;
    code: string;
    discount: number;
  } | null>(null);
  const [isCheckingVoucher, setIsCheckingVoucher] = useState(false);

  // Modal Bayar
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [cashPaid, setCashPaid] = useState("");

  // Shift
  const [isStartShiftOpen, setIsStartShiftOpen] = useState(false);
  const [isEndShiftOpen, setIsEndShiftOpen] = useState(false);
  const [startCashInput, setStartCashInput] = useState("");
  const [endCashInput, setEndCashInput] = useState("");
  const [isShiftLoading, setIsShiftLoading] = useState(false);

  // --- STATE BARU: PELANGGAN BARU ---
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [isAddingCustomer, setIsAddingCustomer] = useState(false);
  // ----------------------------------

  // --- STATE TAHAN PESANAN (Database) ---
  const [heldOrders, setHeldOrders] = useState<HeldOrder[]>([]);
  const [isHoldDialogOpen, setIsHoldDialogOpen] = useState(false);
  const [isHeldOrdersModalOpen, setIsHeldOrdersModalOpen] = useState(false);
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false);
  // ------------------------------------------

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F3") {
        e.preventDefault();
        setIsMemberModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // NFC
  const { isScanning, scan, stopScan } = useNFC();

  const handleStartNfcScan = () => {
    if (isScanning) {
      stopScan();
      return;
    }
    scan(async (message) => {
      try {
        const res = await axios.get(`${API_URL_CUSTOMERS}/nfc/${message}`);
        setSelectedCustomer(res.data);
        toast.success(`Pelanggan ${res.data.name} terdeteksi dari NFC!`);
      } catch (err: any) {
        toast.error("Gagal mendeteksi pelanggan. ID tidak terdaftar.");
      }
      stopScan();
    });
  };

  // Cart (LocalStorage)
  const [cart, setCart] = useState<CartItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const savedCart = localStorage.getItem("myPerfumeCart");
      return savedCart ? JSON.parse(savedCart) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window !== "undefined")
      localStorage.setItem("myPerfumeCart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (selectedCustomer) {
        localStorage.setItem("myPerfumeSelectedCustomer", JSON.stringify(selectedCustomer));
      } else {
        localStorage.removeItem("myPerfumeSelectedCustomer");
      }
    }
  }, [selectedCustomer]);

  // Muat pesanan ditahan dari database.
  useEffect(() => {
    let isMounted = true;
    axios
      .get(API_URL_HELD_ORDERS)
      .then(async (response) => {
        let savedOrders: HeldOrder[] = response.data;
        let migrationFailed = false;
        try {
          const legacy = localStorage.getItem("myPerfumeHeldOrders");
          const legacyOrders: HeldOrder[] = legacy ? JSON.parse(legacy) : [];
          const knownIds = new Set(savedOrders.map((order) => order.id));

          for (const order of legacyOrders) {
            if (knownIds.has(order.id)) continue;
            try {
              const saved = await axios.post(API_URL_HELD_ORDERS, {
                label: order.label,
                payload: order,
              });
              savedOrders = [saved.data, ...savedOrders];
              knownIds.add(order.id);
            } catch {
              migrationFailed = true;
              break;
            }
          }

          if (!migrationFailed) {
            localStorage.removeItem("myPerfumeHeldOrders");
          } else {
            toast.error("Sebagian pesanan lama belum berhasil dipindahkan ke database.");
          }
        } catch {
          // Local storage may be unavailable; server data remains usable.
        }

        if (isMounted) setHeldOrders(savedOrders);
      })
      .catch(() => {
        if (isMounted) toast.error("Gagal mengambil pesanan yang ditahan.");
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Initial Fetch
  const fetchProducts = async () => {
    setIsLoadingProducts(true);
    try {
      const response = await axios.get(API_URL_PRODUCTS, {
        params: { limit: 1000 },
      });
      setProducts(response.data.data);
    } catch {
      toast.error("Gagal mengambil data produk");
    } finally {
      setIsLoadingProducts(false);
    }
  };

  useEffect(() => {
    const initData = async () => {
      try {
        const u = await axios.get(API_URL_AUTH_ME);
        setCurrentUser(u.data);
      } catch {}
      try {
        const p = await axios.get(API_URL_PAYMENT_METHODS);
        setPaymentMethods(p.data);
        if (p.data.length > 0) setSelectedMethodId(p.data[0].id);
      } catch {}
      try {
        const s = await axios.get(`${API_URL_SHIFTS}/current`);
        if (!s.data) setIsStartShiftOpen(true);
      } catch {}
    };
    initData();
    fetchProducts();
  }, []);

  const normalizePhone = (phone: string) => {
    let cleaned = phone.replace(/[^0-9]/g, ""); // hilangkan spasi/tanda + - .

    if (cleaned.startsWith("0")) {
      cleaned = "62" + cleaned.substring(1);
    }

    if (cleaned.startsWith("62")) {
      return cleaned;
    }

    return "62" + cleaned;
  };

  // --- HANDLER PELANGGAN BARU (QUICK ADD) ---
  const handleAddNewCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCustomerName || !newCustomerPhone) return;

    const phoneRegex = /^(^\+?62|0)(\d{9,13})$/;

    const newCustomerPhoneNormalized = normalizePhone(newCustomerPhone);

    if (!phoneRegex.test(newCustomerPhoneNormalized)) {
      toast.error("Nomor HP tidak valid!");
      return;
    }

    setIsAddingCustomer(true);
    try {
      // 1. Simpan ke database
      const res = await axios.post(API_URL_CUSTOMERS, {
        name: newCustomerName,
        phoneNumber: newCustomerPhoneNormalized,
      });

      // 2. Langsung pilih pelanggan baru tersebut
      const newCustomer = res.data;
      setSelectedCustomer(newCustomer);
      toast.success(`Pelanggan ${newCustomer.name} ditambahkan.`);

      // 3. Reset form
      setNewCustomerName("");
      setNewCustomerPhone("");
      setIsAddCustomerOpen(false);
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gagal menambah pelanggan");
    } finally {
      setIsAddingCustomer(false);
    }
  };
  // ------------------------------------------

  // Logic Cart & Produk
  const filteredProducts = useMemo(() => {
    if (!productSearchTerm) return products;
    const lower = productSearchTerm.toLowerCase();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.productCode.toLowerCase().includes(lower),
    );
  }, [products, productSearchTerm]);

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const exist = prev.find((i) => i.id === product.id);
      if (exist && exist.quantity >= product.stock) {
        toast.error("Stok tidak cukup");
        return prev;
      }
      if (exist)
        return prev.map((i) =>
          i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
        );
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const updateQuantity = (id: number, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.id !== id);
      const prod = products.find((p) => p.id === id);
      if (prod && qty > prod.stock) {
        toast.error("Stok tidak cukup");
        return prev;
      }
      return prev.map((i) => (i.id === id ? { ...i, quantity: qty } : i));
    });
  };

  const removeFromCart = (id: number) =>
    setCart((prev) => prev.filter((i) => i.id !== id));

  // --- LOGIC TOTAL & POIN VIRTUAL ---
  const subtotal = useMemo(
    () =>
      cart.reduce(
        (acc, item) => acc + Number(item.sellingPrice) * item.quantity,
        0,
      ),
    [cart],
  );

  const voucherDiscount = appliedVoucher?.discount || 0;
  const totalAfterVoucher = subtotal - voucherDiscount;
  const safeTotalAfterVoucher = totalAfterVoucher > 0 ? totalAfterVoucher : 0;

  // 1. Hitung poin yang AKAN didapat dari transaksi ini (setelah voucher)
  const potentialPoints = Math.floor(safeTotalAfterVoucher / 30000);

  // 2. Hitung total poin virtual (Poin Lama + Poin Baru)
  const totalVirtualPoints = (selectedCustomer?.points || 0) + potentialPoints;

  // 3. Diskon poin aktif jika total virtual >= 10
  const discountPoints =
    usePoints && selectedCustomer && totalVirtualPoints >= 10 ? 30000 : 0;

  const cartTotal =
    safeTotalAfterVoucher - discountPoints > 0
      ? safeTotalAfterVoucher - discountPoints
      : 0;

  // Update useEffect untuk reset usePoints jika poin virtual tidak cukup
  useEffect(() => {
    if (!selectedCustomer || totalVirtualPoints < 10) {
      setUsePoints(false);
    }
  }, [selectedCustomer, totalVirtualPoints]);

  // Handler Voucher
  const handleCheckVoucher = async () => {
    if (!voucherCode || cart.length === 0) return;
    setIsCheckingVoucher(true);
    try {
      const res = await axios.post(API_URL_VOUCHER_CHECK, {
        code: voucherCode,
        amount: subtotal,
      });
      if (res.data.valid) {
        setAppliedVoucher({
          id: res.data.voucherId,
          code: res.data.code,
          discount: res.data.discountAmount,
        });
        toast.success(
          `Hemat Rp ${res.data.discountAmount.toLocaleString("id-ID")}`,
        );
      }
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Voucher tidak valid");
      setAppliedVoucher(null);
    } finally {
      setIsCheckingVoucher(false);
    }
  };

  const handleRemoveVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCode("");
  };

  // Handler Shift
  const handleStartShift = async (e: FormEvent) => {
    e.preventDefault();
    if (!startCashInput) return;
    setIsShiftLoading(true);
    try {
      await axios.post(`${API_URL_SHIFTS}/start`, {
        startCash: Number(startCashInput),
      });
      setIsStartShiftOpen(false);
      toast.success("Shift dimulai!");
    } catch {
      toast.error("Gagal buka shift");
    } finally {
      setIsShiftLoading(false);
    }
  };

  const handleEndShift = async (e: FormEvent) => {
    e.preventDefault();
    if (!endCashInput) return;
    setIsShiftLoading(true);
    try {
      const res = await axios.post(`${API_URL_SHIFTS}/end`, {
        endCash: Number(endCashInput),
      });
      const diff = res.data.details.difference;
      const msg =
        diff < 0
          ? `KURANG Rp ${Math.abs(diff)}`
          : diff > 0
            ? `LEBIH Rp ${diff}`
            : "PAS";
      toast.success(`Shift Ditutup. Selisih: ${msg}`);
      router.push("/login");
    } catch {
      toast.error("Gagal tutup shift");
    } finally {
      setIsShiftLoading(false);
      setIsEndShiftOpen(false);
    }
  };

  // Checkout & WA
  const openWhatsApp = (receiptData: { cashPaid: number; change: number }) => {
    if (!selectedCustomer?.phoneNumber) return;

    const pointsEarned = Math.floor(cartTotal / 30000);
    const pointsUsed = usePoints ? 10 : 0;
    const finalPoints = selectedCustomer.points - pointsUsed + pointsEarned;

    const itemsList = cart
      .map(
        (i, idx) =>
          `${idx + 1}. ${i.name} ${i.quantity}x Rp ${Number(
            i.sellingPrice,
          ).toLocaleString("id-ID")}`,
      )
      .join("\n");

    // --- Nomor WhatsApp Normalize ---
    let phone = selectedCustomer.phoneNumber.trim();
    if (phone.startsWith("0")) phone = phone.replace(/^0/, "62");
    if (!phone.startsWith("62")) phone = "62" + phone;

    // Deteksi device
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const baseUrl = isMobile
      ? "https://api.whatsapp.com/send"
      : "https://web.whatsapp.com/send";

    const msg = `*My Perfume*\nTotal: Rp ${cartTotal.toLocaleString(
      "id-ID",
    )}\nTunai: Rp ${receiptData.cashPaid.toLocaleString(
      "id-ID",
    )}\nKembalian: Rp ${receiptData.change.toLocaleString(
      "id-ID",
    )}\n\n${itemsList}\n\nSisa Poin: ${finalPoints}\nTerima kasih!`;

    // window.open(`${baseUrl}?phone=${phone}&text=${encodeURIComponent(msg)}`, "_blank");
  };

  const resetActiveOrder = () => {
    setCart([]);
    if (typeof window !== "undefined") {
      localStorage.removeItem("myPerfumeCart");
    }
    setSelectedCustomer(null);
    setUsePoints(false);
    setAppliedVoucher(null);
    setVoucherCode("");
    setCashPaid("");
  };

  const buildHeldOrderSnapshot = (customLabel?: string): HeldOrder => {
    const timeText = new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });
    const resolvedLabel =
      customLabel?.trim() ||
      selectedCustomer?.name ||
      `Pesanan ${timeText}`;

    return {
      id: `hold-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: resolvedLabel,
      createdAt: new Date().toISOString(),
      cart: cart.map((item) => ({ ...item })),
      customer: selectedCustomer,
      usePoints,
      voucherCode,
      appliedVoucher,
      selectedMethodId,
    };
  };

  const handleConfirmHoldOrder = async (customLabel: string) => {
    if (cart.length === 0) {
      toast.error("Keranjang masih kosong.");
      return;
    }

    const newHeldOrder = buildHeldOrderSnapshot(customLabel);
    try {
      const response = await axios.post(API_URL_HELD_ORDERS, {
        label: newHeldOrder.label,
        payload: newHeldOrder,
      });
      setHeldOrders((prev) => [response.data, ...prev]);
      resetActiveOrder();
      setIsHoldDialogOpen(false);
      setIsSheetOpen(false);
      toast.success(`Pesanan "${newHeldOrder.label}" berhasil ditahan.`);
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gagal menyimpan pesanan ditahan.");
    }
  };

  const handleResumeHeldOrder = async (
    order: HeldOrder,
    holdActiveFirst: boolean,
  ) => {
    // Sinkronkan stok terbaru jika daftar produk sudah termuat
    const stockWarnings: string[] = [];
    const validatedCart: CartItem[] = [];

    for (const item of order.cart) {
      const latestProd = products.find((p) => p.id === item.id);
      if (!latestProd && products.length > 0) {
        stockWarnings.push(`${item.name} (produk tidak ditemukan)`);
        continue;
      }

      const targetProd = latestProd || item;
      if (targetProd.stock <= 0) {
        stockWarnings.push(`${targetProd.name} (stok habis)`);
        continue;
      }

      const adjustedQty = Math.min(item.quantity, targetProd.stock);
      if (adjustedQty < item.quantity) {
        stockWarnings.push(
          `${targetProd.name} (disesuaikan ke ${adjustedQty}x karena sisa stok ${targetProd.stock})`,
        );
      }

      validatedCart.push({
        ...targetProd,
        quantity: adjustedQty,
      });
    }

    try {
      let newlyHeldOrder: HeldOrder | null = null;
      if (holdActiveFirst && cart.length > 0) {
        const activeOrder = buildHeldOrderSnapshot();
        const saved = await axios.post(API_URL_HELD_ORDERS, {
          label: activeOrder.label,
          payload: activeOrder,
        });
        newlyHeldOrder = saved.data;
      }
      await axios.delete(`${API_URL_HELD_ORDERS}/${order.id}`);
      setHeldOrders((prev) => [
        ...(newlyHeldOrder ? [newlyHeldOrder] : []),
        ...prev.filter((item) => item.id !== order.id),
      ]);
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gagal memuat pesanan ditahan.");
      return;
    }

    setCart(validatedCart);
    setSelectedCustomer(order.customer);
    setAppliedVoucher(order.appliedVoucher);
    setVoucherCode(order.voucherCode || "");
    setUsePoints(order.usePoints);

    if (
      order.selectedMethodId &&
      paymentMethods.some((m) => m.id === order.selectedMethodId)
    ) {
      setSelectedMethodId(order.selectedMethodId);
    }

    setIsHeldOrdersModalOpen(false);
    toast.success(`Pesanan "${order.label}" dilanjutkan ke keranjang.`);
    if (stockWarnings.length > 0) {
      toast.warning(`Perhatian stok: ${stockWarnings.join(", ")}`);
    }
  };

  const handleDeleteHeldOrder = async (orderId: string) => {
    try {
      await axios.delete(`${API_URL_HELD_ORDERS}/${orderId}`);
      setHeldOrders((prev) => prev.filter((o) => o.id !== orderId));
      toast.info("Pesanan ditahan dihapus.");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gagal menghapus pesanan.");
    }
  };

  const handleClearAllHeldOrders = async () => {
    try {
      await axios.delete(API_URL_HELD_ORDERS);
      setHeldOrders([]);
      toast.info("Semua pesanan ditahan telah dihapus.");
    } catch (error: any) {
      toast.error(error.response?.data?.error || "Gagal menghapus semua pesanan.");
    }
  };

  const printThermalReceipt = (params: {
    items: CartItem[];
    subtotalAmount: number;
    discount: number;
    finalTotal: number;
    paidAmount: number;
    changeAmount: number;
    paymentMethodLabel: string;
    customerName?: string;
    cashierName?: string;
    voucherCodeText?: string;
  }) => {
    if (typeof window === "undefined") return;

    const escapeHtml = (str: string) =>
      str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

    const now = new Date();
    const dateStr = now.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const timeStr = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const itemsHtml = params.items
      .map(
        (item) => `
        <div style="margin-bottom:6px;">
          <div style="font-weight:600;">${escapeHtml(item.name)}</div>
          <div style="display:flex;justify-content:space-between;font-size:11px;">
            <span>${item.quantity} x Rp ${Number(item.sellingPrice).toLocaleString("id-ID")}</span>
            <span>Rp ${(Number(item.sellingPrice) * item.quantity).toLocaleString("id-ID")}</span>
          </div>
        </div>`,
      )
      .join("");

    const receiptHtml = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Struk My Perfume</title>
  <style>
    @page { margin: 4mm; size: 58mm auto; }
    body { font-family: monospace; font-size: 12px; color: #000; margin: 0; padding: 6px; width: 220px; }
    .center { text-align: center; }
    .divider { border-top: 1px dashed #000; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; margin: 3px 0; }
    .bold { font-weight: bold; }
  </style>
</head>
<body>
  <div class="center">
    <div style="font-size:15px;font-weight:bold;">MY PERFUME</div>
    <div style="font-size:10px;">Jl. Raya Panglegur, Kota Pamekasan</div>
  </div>
  <div class="divider"></div>
  <div style="font-size:11px;">
    <div>${dateStr} ${timeStr}</div>
    ${params.cashierName ? `<div>Kasir: ${escapeHtml(params.cashierName)}</div>` : ""}
    ${params.customerName ? `<div>Pelanggan: ${escapeHtml(params.customerName)}</div>` : ""}
    <div>Metode: ${escapeHtml(params.paymentMethodLabel)}</div>
  </div>
  <div class="divider"></div>
  ${itemsHtml}
  <div class="divider"></div>
  <div class="row"><span>Subtotal</span><span>Rp ${params.subtotalAmount.toLocaleString("id-ID")}</span></div>
  ${
    params.discount > 0
      ? `<div class="row"><span>Diskon${params.voucherCodeText ? ` (${escapeHtml(params.voucherCodeText)})` : ""}</span><span>-Rp ${params.discount.toLocaleString("id-ID")}</span></div>`
      : ""
  }
  <div class="row bold" style="font-size:13px;"><span>Total</span><span>Rp ${params.finalTotal.toLocaleString("id-ID")}</span></div>
  <div class="row"><span>Bayar</span><span>Rp ${params.paidAmount.toLocaleString("id-ID")}</span></div>
  <div class="row"><span>Kembali</span><span>Rp ${params.changeAmount.toLocaleString("id-ID")}</span></div>
  <div class="divider"></div>
  <div class="center" style="font-size:11px;margin-top:6px;">Terima kasih atas kunjungan Anda!</div>
</body>
</html>`;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(receiptHtml);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 1500);
      }, 200);
    }
  };

  const handleCheckout = async (
    cashPaid: number,
    change: number,
    options?: { printReceipt?: boolean; paymentMethodLabel?: string },
  ) => {
    setIsSubmitting(true);
    try {
      await axios.post(API_URL_TRANSACTIONS, {
        items: cart.map((i) => ({ productId: i.id, quantity: i.quantity })),
        customerId: selectedCustomer?.id || null,
        usePoints,
        userId: currentUser?.id,
        paymentMethodId: selectedMethodId,
        voucherId: appliedVoucher?.id || null,
      });

      toast.success("Transaksi Berhasil");
      openWhatsApp({ cashPaid, change });

      if (options?.printReceipt) {
        printThermalReceipt({
          items: cart,
          subtotalAmount: subtotal,
          discount: discountPoints + (appliedVoucher?.discount || 0),
          finalTotal: cartTotal,
          paidAmount: cashPaid,
          changeAmount: change,
          paymentMethodLabel: options.paymentMethodLabel || "Tunai",
          customerName: selectedCustomer?.name,
          cashierName: currentUser?.name,
          voucherCodeText: appliedVoucher?.code,
        });
      }

      resetActiveOrder();
      setIsSheetOpen(false);
      setIsPaymentModalOpen(false);
      fetchProducts();
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Gagal Transaksi");
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalCartItemsQty = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  const cartViewProps = {
    cart,
    selectedCustomer,
    usePoints,
    onUsePointsChange: setUsePoints,
    subtotal,
    discountAmount: discountPoints + (appliedVoucher?.discount || 0),
    cartTotal,
    isSubmitting,
    onUpdateQuantity: updateQuantity,
    onRemoveFromCart: removeFromCart,
    onOpenPaymentModal: () => setIsPaymentModalOpen(true),
    onOpenEndShiftModal: () => setIsEndShiftOpen(true),
    appliedVoucher,
    onOpenMemberModal: () => setIsMemberModalOpen(true),
    heldOrdersCount: heldOrders.length,
    onOpenHoldDialog: () => setIsHoldDialogOpen(true),
    onOpenHeldOrdersModal: () => setIsHeldOrdersModalOpen(true),
  };

  return (
    <div className="h-full w-full">
      {/* DESKTOP */}
      <div className="hidden h-full md:block">
        <ResizablePanelGroup direction="horizontal" className="h-full w-full">
          <ResizablePanel
            defaultSize={60}
            minSize={40}
            className="flex flex-col h-full min-h-0"
          >
            <ProductListView
              products={filteredProducts}
              isLoading={isLoadingProducts}
              searchTerm={productSearchTerm}
              onSearchChange={setProductSearchTerm}
              onAddToCart={addToCart}
            />
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel
            defaultSize={40}
            minSize={30}
            className="flex flex-col h-full min-h-0"
          >
            <CartView {...cartViewProps} />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      {/* MOBILE */}
      <div className="h-full md:hidden flex flex-col">
        <div className="flex-1 min-h-0 flex flex-col pb-12">
          <ProductListView
            products={filteredProducts}
            isLoading={isLoadingProducts}
            searchTerm={productSearchTerm}
            onSearchChange={setProductSearchTerm}
            onAddToCart={addToCart}
            heldOrdersCount={heldOrders.length}
            onOpenHeldOrdersModal={() => setIsHeldOrdersModalOpen(true)}
          />
        </div>
        <Sheet open={isSheetOpen} onOpenChange={setIsSheetOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              className="fixed bottom-0 inset-x-0 z-40 w-full bg-neutral-950 text-white px-4 py-3 flex items-center justify-between shadow-[0_-4px_16px_rgba(0,0,0,0.16)] active:bg-neutral-900 transition-colors"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ShoppingCart className="h-4 w-4" />
                <span>{totalCartItemsQty} Item(s)</span>
              </div>
              <div className="flex items-center gap-2 text-sm font-bold">
                <span>Rp {cartTotal.toLocaleString("id-ID")}</span>
                <ChevronUp className="h-4 w-4 text-neutral-300" />
              </div>
            </button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            hideCloseButton
            className="flex flex-col p-0 h-[92dvh] max-h-[92dvh] rounded-t-2xl overflow-hidden gap-0 bg-neutral-950 border-t-0"
          >
            <VisuallyHidden>
              <SheetTitle>Daftar Pesanan</SheetTitle>
            </VisuallyHidden>

            <CartView
              {...cartViewProps}
              onCloseSheet={() => setIsSheetOpen(false)}
            />
          </SheetContent>
        </Sheet>
      </div>

      {/* MODAL-MODAL */}
      <MemberPromoModal
        isOpen={isMemberModalOpen}
        onOpenChange={setIsMemberModalOpen}
        selectedCustomer={selectedCustomer}
        onSelectCustomer={setSelectedCustomer}
        onOpenAddCustomer={() => setIsAddCustomerOpen(true)}
        onStartNfcScan={handleStartNfcScan}
        isNfcScanning={isScanning}
        usePoints={usePoints}
        onUsePointsChange={setUsePoints}
        totalVirtualPoints={totalVirtualPoints}
        potentialPoints={potentialPoints}
      />

      <HoldOrderDialog
        isOpen={isHoldDialogOpen}
        onOpenChange={setIsHoldDialogOpen}
        defaultLabel={selectedCustomer?.name || ""}
        itemCount={totalCartItemsQty}
        totalAmount={cartTotal}
        onConfirmHold={handleConfirmHoldOrder}
      />

      <HeldOrdersModal
        isOpen={isHeldOrdersModalOpen}
        onOpenChange={setIsHeldOrdersModalOpen}
        heldOrders={heldOrders}
        hasActiveCart={cart.length > 0}
        onResumeOrder={handleResumeHeldOrder}
        onDeleteOrder={handleDeleteHeldOrder}
        onClearAll={handleClearAllHeldOrders}
      />

      <PaymentModal
        isOpen={isPaymentModalOpen}
        onOpenChange={setIsPaymentModalOpen}
        totalAmount={cartTotal}
        cashPaid={cashPaid}
        onCashPaidChange={setCashPaid}
        onSubmit={handleCheckout}
        isSubmitting={isSubmitting}
        paymentMethods={paymentMethods}
        selectedMethodId={selectedMethodId}
        onSelectMethod={setSelectedMethodId}
        voucherCode={voucherCode}
        onVoucherCodeChange={setVoucherCode}
        onCheckVoucher={handleCheckVoucher}
        onRemoveVoucher={handleRemoveVoucher}
        appliedVoucher={appliedVoucher}
        isCheckingVoucher={isCheckingVoucher}
      />

      {/* --- MODAL TAMBAH PELANGGAN (BARU) --- */}
      <Dialog open={isAddCustomerOpen} onOpenChange={setIsAddCustomerOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Pelanggan Baru</DialogTitle>
            <DialogDescription>Daftarkan pelanggan cepat.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddNewCustomer}>
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label>Nama</Label>
                <Input
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>No HP</Label>
                <Input
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  required
                  placeholder="08..."
                  type="number"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isAddingCustomer}>
                {isAddingCustomer ? (
                  <Loader2 className="animate-spin mr-2" />
                ) : null}{" "}
                Simpan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {/* ------------------------------------- */}

      {/* Modal Shift */}
      <Dialog open={isStartShiftOpen} onOpenChange={() => {}}>
        <DialogContent
          className="sm:max-w-[400px]"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogHeader>
            <DialogTitle>Buka Shift</DialogTitle>
            <DialogDescription>Modal Awal</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleStartShift}>
            <Input
              type="number"
              className="mb-4"
              value={startCashInput}
              onChange={(e) => setStartCashInput(e.target.value)}
              required
              autoFocus
            />
            <Button type="submit" disabled={isShiftLoading}>
              {isShiftLoading ? (
                <Loader2 className="animate-spin mr-2" />
              ) : null}{" "}
              Buka
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={isEndShiftOpen} onOpenChange={setIsEndShiftOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Tutup Shift</DialogTitle>
            <DialogDescription>Uang Fisik</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleEndShift}>
            <Input
              type="number"
              className="mb-4"
              value={endCashInput}
              onChange={(e) => setEndCashInput(e.target.value)}
              required
              autoFocus
            />
            <Button
              type="submit"
              variant="destructive"
              disabled={isShiftLoading}
            >
              {isShiftLoading ? (
                <Loader2 className="animate-spin mr-2" />
              ) : (
                <LogOut className="mr-2 h-4 w-4" />
              )}{" "}
              Tutup
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
