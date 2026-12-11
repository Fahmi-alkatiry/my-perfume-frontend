"use client";

import { useEffect, useState, useCallback } from "react";
import axios from "@/lib/axios";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  QrCode,
  Smartphone,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  LogOut,
  Send,
  Loader2,
  ShieldCheck,
  MessageSquare,
  Clock,
  Trash2,
  DatabaseBackup,
  Save,
  Store,
  Crown,
} from "lucide-react";

type SessionKey = "kasir" | "owner";

interface WhatsAppStatus {
  sessionKey?: SessionKey;
  label?: string;
  status: "connected" | "qr_ready" | "connecting" | "disconnected";
  isConnected: boolean;
  isConnecting: boolean;
  qrImage: string | null;
  user: {
    id: string;
    name?: string;
  } | null;
  lastError?: string | null;
}

interface BackupConfig {
  recipientPhone: string;
  retentionDays: number;
  enabled: boolean;
  lastBackupAt: string | null;
  lastBackupStatus: "success" | "failed" | null;
  lastBackupFile: string | null;
  lastBackupSizeKB: number | null;
  lastBackupError: string | null;
}

const DEFAULT_SESSION_STATUS: WhatsAppStatus = {
  status: "connecting",
  isConnected: false,
  isConnecting: true,
  qrImage: null,
  user: null,
};

export default function WhatsAppConnectionPage() {
  const [activeTab, setActiveTab] = useState<SessionKey>("kasir");
  const [sessions, setSessions] = useState<Record<SessionKey, WhatsAppStatus>>({
    kasir: { ...DEFAULT_SESSION_STATUS, sessionKey: "kasir", label: "WA Kasir" },
    owner: { ...DEFAULT_SESSION_STATUS, sessionKey: "owner", label: "WA Owner" },
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Modal Kirim Pesan Tes
  const [isTestModalOpen, setIsTestModalOpen] = useState(false);
  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState(
    "Halo! Ini adalah pesan pengujian koneksi WhatsApp Baileys dari My Perfume POS ✨"
  );
  const [isSendingTest, setIsSendingTest] = useState(false);

  // Pengaturan Backup WA Owner
  const [backupConfig, setBackupConfig] = useState<BackupConfig | null>(null);
  const [recipientInput, setRecipientInput] = useState("089668125652");
  const [retentionInput, setRetentionInput] = useState("14");
  const [backupEnabled, setBackupEnabled] = useState(true);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isBackingUpNow, setIsBackingUpNow] = useState(false);
  const [isAdminBackupAllowed, setIsAdminBackupAllowed] = useState(true);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await axios.get("/whatsapp/sessions");
      if (res.data?.kasir && res.data?.owner) {
        setSessions(res.data);
      }
    } catch (err) {
      console.error("Gagal mengambil status sesi WhatsApp:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchBackupConfig = useCallback(async () => {
    try {
      const res = await axios.get("/whatsapp/backup-config");
      const cfg: BackupConfig = res.data;
      setBackupConfig(cfg);
      setRecipientInput(cfg.recipientPhone || "089668125652");
      setRetentionInput(String(cfg.retentionDays || 14));
      setBackupEnabled(cfg.enabled ?? true);
      setIsAdminBackupAllowed(true);
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setIsAdminBackupAllowed(false);
      }
    }
  }, []);

  useEffect(() => {
    fetchSessions();
    fetchBackupConfig();
    const interval = setInterval(() => {
      fetchSessions();
    }, 2500);

    return () => clearInterval(interval);
  }, [fetchSessions, fetchBackupConfig]);

  const activeSessionData = sessions[activeTab];
  const activeSessionLabel = activeTab === "owner" ? "WA Owner" : "WA Kasir";

  const handleRestart = async (session: SessionKey) => {
    setIsActionLoading(true);
    try {
      await axios.post(`/whatsapp/restart?session=${session}`);
      toast.info(`Memulai ulang koneksi ${session === "owner" ? "WA Owner" : "WA Kasir"}...`);
      await fetchSessions();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Gagal me-restart WhatsApp";
      toast.error(msg);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleLogoutWA = async (session: SessionKey) => {
    setIsActionLoading(true);
    try {
      const res = await axios.post(`/whatsapp/logout?session=${session}`);
      toast.success(res.data.message || "Berhasil logout WhatsApp dan mereset sesi");
      await fetchSessions();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Gagal logout WhatsApp";
      toast.error(msg);
    } finally {
      setIsActionLoading(false);
    }
  };

  const handleSendTestMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim()) {
      toast.error("Nomor WhatsApp tujuan wajib diisi");
      return;
    }

    setIsSendingTest(true);
    try {
      const res = await axios.post("/whatsapp/test-send", {
        session: activeTab,
        phone: testPhone,
        message: testMessage,
      });
      toast.success(res.data.message || "Pesan tes berhasil dikirim!");
      setIsTestModalOpen(false);
      setTestPhone("");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Gagal mengirim pesan tes";
      toast.error(msg);
    } finally {
      setIsSendingTest(false);
    }
  };

  const handleSaveBackupConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientInput.trim()) {
      toast.error("Nomor WhatsApp tujuan backup wajib diisi");
      return;
    }

    setIsSavingConfig(true);
    try {
      const res = await axios.put("/whatsapp/backup-config", {
        recipientPhone: recipientInput.trim(),
        retentionDays: Number(retentionInput) || 14,
        enabled: backupEnabled,
      });
      setBackupConfig(res.data.config);
      setRecipientInput(res.data.config.recipientPhone);
      toast.success(res.data.message || "Pengaturan tujuan backup tersimpan!");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        "Gagal menyimpan pengaturan backup";
      toast.error(msg);
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleBackupNow = async () => {
    if (!recipientInput.trim()) {
      toast.error("Masukkan nomor WhatsApp tujuan backup terlebih dahulu");
      return;
    }

    setIsBackingUpNow(true);
    try {
      const res = await axios.post("/whatsapp/backup-now", {
        recipientPhone: recipientInput.trim(),
      });
      if (res.data?.config) {
        setBackupConfig(res.data.config);
      }
      toast.success(res.data.message || "Backup .sql.gz berhasil dikirim ke Owner!");
    } catch (err: unknown) {
      const errData = (err as { response?: { data?: { error?: string; config?: BackupConfig } } })
        ?.response?.data;
      if (errData?.config) {
        setBackupConfig(errData.config);
      }
      toast.error(errData?.error || "Gagal menjalankan backup database ke WA Owner");
    } finally {
      setIsBackingUpNow(false);
    }
  };

  const renderSessionStatusPanel = (sessionKey: SessionKey, waData: WhatsAppStatus) => {
    const isOwner = sessionKey === "owner";
    const label = isOwner ? "WA Owner" : "WA Kasir";
    const connectedDesc = isOwner
      ? "Sesi khusus pengiriman file backup database (.sql.gz) ke Owner aktif."
      : "Layanan pengiriman struk nota, member bot, dan broadcast aktif.";

    if (isLoading) {
      return (
        <Card className="flex flex-col items-center justify-center min-h-[380px] p-8">
          <Loader2 className="h-10 w-10 animate-spin text-primary mb-4" />
          <p className="text-muted-foreground font-medium">
            Memeriksa status soket {label}...
          </p>
        </Card>
      );
    }

    if (waData.status === "connected") {
      return (
        <Card className="border-emerald-200 bg-gradient-to-b from-emerald-50/50 to-background shadow-md">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto bg-emerald-100 text-emerald-700 p-4 rounded-full w-20 h-20 flex items-center justify-center mb-3 shadow-inner">
              <CheckCircle2 className="h-12 w-12" />
            </div>
            <CardTitle className="text-2xl font-bold text-emerald-800">
              {label} Terhubung
            </CardTitle>
            <CardDescription className="text-emerald-700">
              {connectedDesc}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4 pt-4">
            <div className="bg-white border rounded-xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Nomor Perangkat Terhubung:</span>
                <span className="font-mono font-bold text-slate-800 text-base">
                  +{waData.user?.id || "N/A"}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Peran Sesi:</span>
                <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300">
                  {isOwner ? "Khusus Backup Database" : "Operasional & Kasir"}
                </Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Engine:</span>
                <span className="font-semibold text-slate-700">Baileys v7.0.0-rc13 Multi-Device</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <Dialog open={isTestModalOpen} onOpenChange={setIsTestModalOpen}>
                <DialogTrigger asChild>
                  <Button className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
                    <Send className="h-4 w-4" />
                    Kirim Pesan Tes
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[425px]">
                  <DialogHeader>
                    <DialogTitle>Kirim Pesan Tes ({label})</DialogTitle>
                    <DialogDescription>
                      Kirimkan pesan uji coba melalui soket {label} untuk memastikan koneksi lancar.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSendTestMessage} className="space-y-4 py-2">
                    <div className="space-y-2">
                      <Label htmlFor="test-phone">Nomor Tujuan (Format: 08xxx atau 628xxx)</Label>
                      <Input
                        id="test-phone"
                        placeholder="Contoh: 081234567890"
                        value={testPhone}
                        onChange={(e) => setTestPhone(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="test-msg">Isi Pesan</Label>
                      <Input
                        id="test-msg"
                        value={testMessage}
                        onChange={(e) => setTestMessage(e.target.value)}
                        required
                      />
                    </div>
                    <DialogFooter className="pt-2">
                      <Button type="submit" disabled={isSendingTest} className="gap-2">
                        {isSendingTest ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        Kirim Sekarang
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" className="w-full gap-2 font-semibold">
                    <LogOut className="h-4 w-4" />
                    Logout {label}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Putuskan & Logout {label}?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Tindakan ini akan memutuskan koneksi nomor{" "}
                      <strong>+{waData.user?.id || ""}</strong> dan menghapus sesi {label} di server.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction
                      onClick={() => handleLogoutWA(sessionKey)}
                      className="bg-destructive hover:bg-destructive/90 text-white"
                    >
                      Ya, Logout {label}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </CardContent>
        </Card>
      );
    }

    if (waData.status === "qr_ready" && waData.qrImage) {
      return (
        <Card className="border-primary/20 shadow-lg text-center">
          <CardHeader>
            <div className="inline-flex items-center justify-center gap-2 mx-auto bg-primary/10 text-primary px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider mb-2">
              <QrCode className="h-3.5 w-3.5" /> Scan Untuk {label}
            </div>
            <CardTitle className="text-2xl font-bold">Pindai Kode QR {label}</CardTitle>
            <CardDescription>
              {isOwner
                ? "Scan dengan WhatsApp Owner atau nomor khusus pengirim backup."
                : "Arahkan kamera WhatsApp toko ke kode QR di bawah ini."}
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col items-center justify-center p-6 space-y-4">
            <div className="relative p-4 bg-white rounded-2xl shadow-md border-2 border-primary/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={waData.qrImage}
                alt={`QR Code ${label}`}
                className="w-64 h-64 md:w-72 md:h-72 object-contain"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground animate-pulse">
              <Clock className="h-3.5 w-3.5" />
              <span>Kode QR diperbarui otomatis. Layar langsung berganti saat scan berhasil.</span>
            </div>
          </CardContent>

          <CardFooter className="justify-center gap-3 border-t py-4 bg-muted/30">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleRestart(sessionKey)}
              className="gap-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Minta QR Baru
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2 text-xs text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Logout / Reset Sesi
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Reset Sesi {label}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tindakan ini akan menghapus sisa file sesi {label} dan membuat sesi baru dari awal.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => handleLogoutWA(sessionKey)}
                    className="bg-destructive hover:bg-destructive/90 text-white"
                  >
                    Reset Sesi
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardFooter>
        </Card>
      );
    }

    return (
      <Card className="min-h-[380px] flex flex-col justify-center items-center text-center p-8 space-y-4 border-dashed">
        <div className="p-4 bg-amber-50 text-amber-600 rounded-full">
          <AlertCircle className="h-10 w-10" />
        </div>
        <div>
          <h3 className="text-xl font-bold text-foreground">
            {waData.status === "connecting"
              ? `Menghubungkan ${label}...`
              : `${label} Belum Terhubung`}
          </h3>
          <p className="text-muted-foreground text-sm max-w-sm mt-1">
            {waData.status === "connecting"
              ? "Sistem sedang menginisialisasi soket Baileys. Tunggu beberapa detik hingga QR Code siap."
              : waData.lastError ||
                `Sesi ${label} belum aktif. Klik tombol di bawah untuk memunculkan QR Code.`}
          </p>
        </div>

        <div className="flex gap-2 mt-2">
          <Button
            onClick={() => handleRestart(sessionKey)}
            disabled={isActionLoading}
            className="gap-2"
          >
            {isActionLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Inisialisasi / Buat QR Baru
          </Button>

          <Button
            variant="outline"
            onClick={() => handleLogoutWA(sessionKey)}
            disabled={isActionLoading}
            className="gap-2 text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-4 w-4" />
            Reset Sesi
          </Button>
        </div>
      </Card>
    );
  };

  return (
    <div className="h-full overflow-auto p-4 lg:p-8 max-w-5xl mx-auto space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b pb-5">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3 text-foreground">
            <MessageSquare className="h-8 w-8 text-emerald-600" />
            Integrasi WhatsApp Web
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Kelola dua sesi WhatsApp terpisah: <strong>WA Kasir</strong> (struk & broadcast) dan{" "}
            <strong>WA Owner</strong> (khusus backup database otomatis pukul 00:00 WIB).
          </p>
        </div>

        {/* Action Buttons untuk Tab Aktif */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleRestart(activeTab)}
            disabled={isActionLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isActionLoading ? "animate-spin" : ""}`} />
            Refresh {activeSessionLabel}
          </Button>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="destructive"
                size="sm"
                disabled={isActionLoading}
                className="gap-2 font-semibold shadow-sm"
              >
                {isActionLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
                Logout {activeSessionLabel}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Logout {activeSessionLabel}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Tindakan ini akan memutuskan koneksi {activeSessionLabel} (
                  {activeSessionData.user?.id ? `+${activeSessionData.user.id}` : "belum terhubung"})
                  dan menghapus file sesi auth di server.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => handleLogoutWA(activeTab)}
                  className="bg-destructive hover:bg-destructive/90 text-white"
                >
                  Ya, Logout {activeSessionLabel}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Tabs Sesi WA Kasir & WA Owner */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => setActiveTab(val as SessionKey)}
        className="space-y-6"
      >
        <TabsList className="grid w-full max-w-md grid-cols-2 h-11">
          <TabsTrigger value="kasir" className="gap-2">
            <Store className="h-4 w-4" />
            <span>WA Kasir</span>
            <Badge
              variant={sessions.kasir.isConnected ? "default" : "secondary"}
              className={
                sessions.kasir.isConnected
                  ? "bg-emerald-600 text-white text-[10px] px-1.5 py-0"
                  : "text-[10px] px-1.5 py-0"
              }
            >
              {sessions.kasir.isConnected ? "Online" : "Offline"}
            </Badge>
          </TabsTrigger>

          <TabsTrigger value="owner" className="gap-2">
            <Crown className="h-4 w-4" />
            <span>WA Owner</span>
            <Badge
              variant={sessions.owner.isConnected ? "default" : "secondary"}
              className={
                sessions.owner.isConnected
                  ? "bg-emerald-600 text-white text-[10px] px-1.5 py-0"
                  : "text-[10px] px-1.5 py-0"
              }
            >
              {sessions.owner.isConnected ? "Online" : "Offline"}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="kasir" className="mt-0">
          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-7 space-y-6">
              {renderSessionStatusPanel("kasir", sessions.kasir)}
            </div>

            <div className="md:col-span-5 space-y-6">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2 font-bold">
                    <Smartphone className="h-5 w-5 text-primary" />
                    Cara Menghubungkan WA Kasir
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm text-muted-foreground">
                  <p>1. Buka <strong>WhatsApp</strong> di HP operasional toko.</p>
                  <p>2. Masuk ke menu <strong>Perangkat Tertaut</strong> (<em>Linked Devices</em>).</p>
                  <p>3. Ketuk <strong>Tautkan Perangkat</strong> lalu scan QR di sebelah kiri.</p>
                </CardContent>
              </Card>

              <Card className="bg-muted/40 border">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-bold flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    Isolasi Keamanan Backup
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground space-y-2">
                  <p>• Sesi <strong>WA Kasir</strong> hanya melayani struk belanja, bot member, dan broadcast pelanggan.</p>
                  <p>• File backup database harian <strong>tidak pernah dikirim</strong> melalui sesi WA Kasir.</p>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="owner" className="mt-0">
          <div className="grid gap-6 md:grid-cols-12">
            <div className="md:col-span-7 space-y-6">
              {renderSessionStatusPanel("owner", sessions.owner)}
            </div>

            <div className="md:col-span-5 space-y-6">
              {isAdminBackupAllowed ? (
                <Card className="border-emerald-200/80 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg flex items-center gap-2 font-bold">
                      <DatabaseBackup className="h-5 w-5 text-emerald-600" />
                      Tujuan & Jadwal Backup (00:00 WIB)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      File terkompresi <code className="font-mono">.sql.gz</code> dikirim setiap malam pukul 00:00 WIB hanya melalui sesi <strong>WA Owner</strong>.
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <form onSubmit={handleSaveBackupConfig} className="space-y-4">
                      <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
                        <div className="space-y-0.5">
                          <Label htmlFor="backup-enabled" className="text-sm font-medium">
                            Auto Backup 00:00 WIB
                          </Label>
                          <p className="text-xs text-muted-foreground">
                            Aktifkan pengiriman otomatis harian
                          </p>
                        </div>
                        <Switch
                          id="backup-enabled"
                          checked={backupEnabled}
                          onCheckedChange={setBackupEnabled}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="backup-recipient">
                          Nomor WhatsApp Penerima Backup
                        </Label>
                        <Input
                          id="backup-recipient"
                          placeholder="Contoh: 089668125652"
                          value={recipientInput}
                          onChange={(e) => setRecipientInput(e.target.value)}
                          required
                        />
                        <p className="text-[11px] text-muted-foreground">
                          Bisa diisi nomor pribadi Owner (format 08xxx atau 628xxx).
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="backup-retention">
                          Simpan Backup Lokal di Server (Hari)
                        </Label>
                        <Input
                          id="backup-retention"
                          type="number"
                          min={1}
                          max={365}
                          value={retentionInput}
                          onChange={(e) => setRetentionInput(e.target.value)}
                          required
                        />
                      </div>

                      <Button
                        type="submit"
                        variant="outline"
                        disabled={isSavingConfig}
                        className="w-full gap-2"
                      >
                        {isSavingConfig ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" />
                        )}
                        Simpan Tujuan Backup
                      </Button>
                    </form>

                    <div className="border-t pt-4 space-y-3">
                      <Button
                        type="button"
                        onClick={handleBackupNow}
                        disabled={isBackingUpNow || !sessions.owner.isConnected}
                        className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                      >
                        {isBackingUpNow ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <DatabaseBackup className="h-4 w-4" />
                        )}
                        {isBackingUpNow
                          ? "Membuat & Mengirim Backup..."
                          : "Backup & Kirim ke Tujuan Sekarang"}
                      </Button>

                      {!sessions.owner.isConnected && (
                        <p className="text-[11px] text-amber-600 text-center">
                          Hubungkan sesi <strong>WA Owner</strong> terlebih dahulu untuk mengirim backup.
                        </p>
                      )}

                      {backupConfig?.lastBackupAt && (
                        <div className="rounded-lg bg-muted/50 border p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">Backup Terakhir:</span>
                            <Badge
                              variant={
                                backupConfig.lastBackupStatus === "success"
                                  ? "default"
                                  : "destructive"
                              }
                              className={
                                backupConfig.lastBackupStatus === "success"
                                  ? "bg-emerald-600 text-white text-[10px]"
                                  : "text-[10px]"
                              }
                            >
                              {backupConfig.lastBackupStatus === "success" ? "Berhasil" : "Gagal"}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground">
                            {new Date(backupConfig.lastBackupAt).toLocaleString("id-ID")}
                          </p>
                          {backupConfig.lastBackupFile && (
                            <p className="font-mono text-[11px] truncate">
                              {backupConfig.lastBackupFile} ({backupConfig.lastBackupSizeKB ?? "?"} KB)
                            </p>
                          )}
                          {backupConfig.lastBackupError && (
                            <p className="text-destructive text-[11px]">
                              {backupConfig.lastBackupError}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <Card className="bg-muted/40 border">
                  <CardHeader>
                    <CardTitle className="text-sm font-bold flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-amber-600" />
                      Khusus Admin
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs text-muted-foreground">
                    Pengaturan tujuan backup database dan tombol backup manual hanya tersedia untuk akun dengan role <strong>ADMIN</strong>.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
