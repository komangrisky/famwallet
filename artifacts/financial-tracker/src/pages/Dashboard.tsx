import { useState } from "react";
import {
  useGetPersonalSummary,
  getGetPersonalSummaryQueryKey,
  useCreateTransaction,
  useListCategories,
} from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Wallet, TrendingUp, TrendingDown, AlertCircle, Plus } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

export default function Dashboard() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [showIncomeDialog, setShowIncomeDialog] = useState(false);
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeNote, setIncomeNote] = useState("");
  const [incomeCategoryId, setIncomeCategoryId] = useState<string>("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: summary, isLoading } = useGetPersonalSummary({
    month: currentMonth,
    year: currentYear,
  });
  const { data: categories = [] } = useListCategories();
  const createTransaction = useCreateTransaction();

  const incomeCategories = categories.filter((c) => c.type === "income");

  const formatInputRupiah = (raw: string) => {
    const digits = raw.replace(/\D/g, "");
    if (!digits) return "";
    return parseInt(digits).toLocaleString("id-ID");
  };

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIncomeAmount(formatInputRupiah(e.target.value));
  };

  const handleAddIncome = () => {
    const amount = parseInt(incomeAmount.replace(/\D/g, ""));
    if (isNaN(amount) || amount <= 0) {
      toast({ variant: "destructive", title: "Masukkan jumlah yang valid" });
      return;
    }
    const catId = incomeCategoryId
      ? parseInt(incomeCategoryId)
      : incomeCategories[0]?.id;
    if (!catId) {
      toast({ variant: "destructive", title: "Tidak ada kategori pemasukan" });
      return;
    }
    const today = new Date();
    const dd = String(today.getDate()).padStart(2, "0");
    const mm = String(currentMonth).padStart(2, "0");
    const transactionDate = `${currentYear}-${mm}-${dd}`;

    createTransaction.mutate(
      {
        data: {
          categoryId: catId,
          type: "income",
          amount,
          note: incomeNote || "Pemasukan",
          merchant: undefined,
          transactionDate,
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: getGetPersonalSummaryQueryKey({ month: currentMonth, year: currentYear }),
          });
          setShowIncomeDialog(false);
          setIncomeAmount("");
          setIncomeNote("");
          setIncomeCategoryId("");
          toast({ title: "Pemasukan berhasil ditambahkan 🎉" });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Gagal menambah pemasukan" });
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="p-6 md:p-10 space-y-6">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!summary) return null;

  const balance = summary.balance;
  const balancePositive = balance >= 0;

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Ringkasan Bulan Ini</h1>
          <p className="text-muted-foreground mt-1">Pantau arus kas dan anggaran pribadi Anda.</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="gap-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700"
            onClick={() => setShowIncomeDialog(true)}
            data-testid="button-add-income"
          >
            <Plus className="h-4 w-4" />
            Tambah Pemasukan
          </Button>
          <Link href="/ai-input">
            <Button data-testid="button-new-transaction">Catat Pengeluaran</Button>
          </Link>
        </div>
      </div>

      {/* Sisa Saldo — prominently shown */}
      <Card className={`shadow-md border-2 ${balancePositive ? "border-emerald-400 bg-emerald-50/50" : "border-rose-400 bg-rose-50/50"}`}>
        <CardContent className="pt-6 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={`h-14 w-14 rounded-full flex items-center justify-center ${balancePositive ? "bg-emerald-100" : "bg-rose-100"}`}>
                <Wallet className={`h-7 w-7 ${balancePositive ? "text-emerald-600" : "text-rose-600"}`} />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Sisa Saldo Bulan Ini</p>
                <p className={`text-3xl font-bold ${balancePositive ? "text-emerald-700" : "text-rose-700"}`} data-testid="text-balance">
                  {formatRupiah(balance)}
                </p>
                <p className="text-xs text-muted-foreground mt-0.5">Pemasukan dikurangi pengeluaran</p>
              </div>
            </div>
            {/* Mini flow bar */}
            <div className="flex flex-col gap-1 text-sm min-w-[180px]">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pemasukan</span>
                <span className="font-semibold text-emerald-600">+{formatRupiah(summary.totalIncome)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pengeluaran</span>
                <span className="font-semibold text-rose-600">−{formatRupiah(summary.totalExpense)}</span>
              </div>
              <div className="border-t pt-1 flex justify-between font-bold">
                <span>Sisa</span>
                <span className={balancePositive ? "text-emerald-700" : "text-rose-700"}>{formatRupiah(balance)}</span>
              </div>
            </div>
          </div>
          {/* Progress bar: how much of income is spent */}
          {summary.totalIncome > 0 && (
            <div className="mt-4 space-y-1">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Terpakai {Math.min(100, Math.round((summary.totalExpense / summary.totalIncome) * 100))}% dari pemasukan</span>
                <span>{formatRupiah(summary.totalExpense)} / {formatRupiah(summary.totalIncome)}</span>
              </div>
              <Progress
                value={Math.min(100, (summary.totalExpense / summary.totalIncome) * 100)}
                className="h-2"
                indicatorClassName={
                  summary.totalExpense / summary.totalIncome >= 1
                    ? "bg-rose-500"
                    : summary.totalExpense / summary.totalIncome >= 0.8
                    ? "bg-orange-500"
                    : "bg-emerald-500"
                }
              />
            </div>
          )}
          {summary.totalIncome === 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Belum ada pemasukan bulan ini.{" "}
              <button
                className="text-emerald-600 font-medium underline underline-offset-2"
                onClick={() => setShowIncomeDialog(true)}
              >
                Tambahkan sekarang
              </button>
            </p>
          )}
        </CardContent>
      </Card>

      {/* Secondary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <Card className="shadow-sm border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Pemasukan</CardTitle>
            <div className="h-8 w-8 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600" data-testid="text-income">
              {formatRupiah(summary.totalIncome)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total pendapatan bulan ini</p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-2 -ml-2 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 gap-1 text-xs h-7"
              onClick={() => setShowIncomeDialog(true)}
            >
              <Plus className="h-3 w-3" /> Tambah
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Pengeluaran</CardTitle>
            <div className="h-8 w-8 rounded-full bg-rose-500/10 flex items-center justify-center">
              <TrendingDown className="h-4 w-4 text-rose-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-600" data-testid="text-expense">
              {formatRupiah(summary.totalExpense)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total belanja bulan ini</p>
            <Link href="/transactions">
              <Button variant="ghost" size="sm" className="mt-2 -ml-2 text-xs h-7 gap-1">
                Lihat Detail →
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Budget Alerts */}
        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle>Peringatan Anggaran</CardTitle>
            <CardDescription>Kategori dengan penggunaan anggaran tinggi</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {summary.budgetAlerts.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">
                Semua anggaran aman. Pertahankan!
              </div>
            ) : (
              summary.budgetAlerts.map((alert) => (
                <div key={alert.id} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium flex items-center gap-2">
                      <span className="text-xl" style={{ color: alert.categoryColor }}>
                        {alert.categoryIcon}
                      </span>
                      {alert.categoryName}
                    </span>
                    <span className="text-muted-foreground">
                      {formatRupiah(alert.spent)} / {formatRupiah(alert.amount)}
                    </span>
                  </div>
                  <Progress
                    value={alert.percentUsed}
                    className="h-2"
                    indicatorClassName={
                      alert.percentUsed >= 90
                        ? "bg-destructive"
                        : alert.percentUsed >= 75
                        ? "bg-orange-500"
                        : "bg-primary"
                    }
                  />
                  {alert.percentUsed >= 90 && (
                    <p className="text-xs text-destructive flex items-center gap-1 mt-1">
                      <AlertCircle className="h-3 w-3" /> Hampir habis!
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card className="shadow-sm border-border">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Transaksi Terakhir</CardTitle>
              <CardDescription>Aktivitas keuangan terbaru Anda</CardDescription>
            </div>
            <Link href="/transactions">
              <Button variant="ghost" size="sm" className="text-primary">
                Lihat Semua
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {summary.recentTransactions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Belum ada transaksi.
              </div>
            ) : (
              <div className="space-y-4">
                {summary.recentTransactions.slice(0, 5).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between p-3 hover:bg-muted/50 rounded-lg transition-colors border border-transparent hover:border-border"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className="h-10 w-10 rounded-full flex items-center justify-center shadow-sm"
                        style={{
                          backgroundColor: `${tx.categoryColor}15`,
                          color: tx.categoryColor,
                        }}
                      >
                        <span className="text-xl">{tx.categoryIcon}</span>
                      </div>
                      <div>
                        <p className="font-medium text-sm leading-none mb-1">
                          {tx.note || tx.categoryName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(tx.transactionDate).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                    </div>
                    <div
                      className={`font-semibold text-sm ${
                        tx.type === "expense" ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {tx.type === "expense" ? "−" : "+"}{formatRupiah(tx.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Income Input Dialog */}
      <Dialog open={showIncomeDialog} onOpenChange={setShowIncomeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              Tambah Pemasukan
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="income-amount">Jumlah Pemasukan</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium text-sm">
                  Rp
                </span>
                <Input
                  id="income-amount"
                  className="pl-9 text-lg font-semibold"
                  placeholder="0"
                  value={incomeAmount}
                  onChange={handleAmountChange}
                  inputMode="numeric"
                />
              </div>
            </div>

            {incomeCategories.length > 1 && (
              <div className="space-y-2">
                <Label htmlFor="income-category">Kategori</Label>
                <Select value={incomeCategoryId} onValueChange={setIncomeCategoryId}>
                  <SelectTrigger id="income-category">
                    <SelectValue placeholder="Pilih kategori pemasukan" />
                  </SelectTrigger>
                  <SelectContent>
                    {incomeCategories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>
                        <span className="flex items-center gap-2">
                          <span>{cat.icon}</span>
                          {cat.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="income-note">Keterangan (opsional)</Label>
              <Input
                id="income-note"
                placeholder="Contoh: Gaji bulan Mei, Freelance, Bonus..."
                value={incomeNote}
                onChange={(e) => setIncomeNote(e.target.value)}
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setShowIncomeDialog(false)}>
              Batal
            </Button>
            <Button
              onClick={handleAddIncome}
              disabled={createTransaction.isPending || !incomeAmount}
              className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
            >
              {createTransaction.isPending ? "Menyimpan..." : (
                <>
                  <Plus className="h-4 w-4" />
                  Simpan Pemasukan
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
