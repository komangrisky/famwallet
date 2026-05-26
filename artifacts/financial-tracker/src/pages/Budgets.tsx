import { useState } from "react";
import {
  useListBudgets,
  useUpdateBudget,
  getListBudgetsQueryKey,
  useGetPersonalSummary,
  useCreateTransaction,
  useListCategories,
} from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Edit2, Check, X, Plus, TrendingUp, TrendingDown, Wallet, PiggyBank } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function Budgets() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const [month, setMonth] = useState<number>(currentMonth);
  const [year, setYear] = useState<number>(currentYear);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");

  const [showIncomeDialog, setShowIncomeDialog] = useState(false);
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeNote, setIncomeNote] = useState("");
  const [incomeCategoryId, setIncomeCategoryId] = useState<string>("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: budgets = [], isLoading } = useListBudgets({ month, year });
  const { data: summary } = useGetPersonalSummary({ month, year });
  const { data: categories = [] } = useListCategories();
  const updateBudget = useUpdateBudget();
  const createTransaction = useCreateTransaction();

  const incomeCategories = categories.filter((c) => c.type === "income");
  const totalBudgetLimit = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const totalIncome = summary?.totalIncome ?? 0;
  const sisaAnggaran = totalIncome - totalSpent;

  const handleStartEdit = (budget: { id: number; amount: number }) => {
    setEditingId(budget.id);
    setEditAmount(budget.amount.toString());
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditAmount("");
  };

  const handleSaveEdit = (id: number) => {
    const amount = parseInt(editAmount);
    if (isNaN(amount) || amount < 0) return;
    updateBudget.mutate(
      { id, data: { amount } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
          setEditingId(null);
          toast({ title: "Anggaran diperbarui" });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Gagal memperbarui anggaran" });
        },
      }
    );
  };

  const handleAddIncome = () => {
    const amount = parseInt(incomeAmount.replace(/\D/g, ""));
    if (isNaN(amount) || amount <= 0) {
      toast({ variant: "destructive", title: "Masukkan jumlah yang valid" });
      return;
    }
    const catId = incomeCategoryId ? parseInt(incomeCategoryId) : incomeCategories[0]?.id;
    if (!catId) {
      toast({ variant: "destructive", title: "Tidak ada kategori pemasukan" });
      return;
    }
    const today = new Date();
    const transactionDate = `${year}-${String(month).padStart(2, "0")}-${String(Math.min(today.getDate(), new Date(year, month, 0).getDate())).padStart(2, "0")}`;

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
          queryClient.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
          queryClient.invalidateQueries({ queryKey: ["getPersonalSummary"] });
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

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Pengaturan Anggaran</h1>
          <p className="text-muted-foreground mt-1">Batasi pengeluaran per kategori setiap bulannya.</p>
        </div>
        <Button onClick={() => setShowIncomeDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Tambah Pemasukan
        </Button>
      </div>

      <div className="flex gap-4">
        <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
          <SelectTrigger className="w-[160px] bg-card">
            <SelectValue placeholder="Bulan" />
          </SelectTrigger>
          <SelectContent>
            {Array.from({ length: 12 }).map((_, i) => (
              <SelectItem key={i + 1} value={(i + 1).toString()}>
                {format(new Date(2000, i, 1), "MMMM", { locale: localeId })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
          <SelectTrigger className="w-[120px] bg-card">
            <SelectValue placeholder="Tahun" />
          </SelectTrigger>
          <SelectContent>
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Ringkasan Saldo Bulanan */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border-border shadow-sm">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-green-500" />
              Total Pemasukan
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl font-bold text-green-600">{formatRupiah(totalIncome)}</p>
            {totalIncome === 0 && (
              <p className="text-xs text-muted-foreground mt-1">Belum ada pemasukan</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 text-primary" />
              Total Limit Anggaran
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl font-bold">{formatRupiah(totalBudgetLimit)}</p>
            {totalBudgetLimit === 0 && (
              <p className="text-xs text-muted-foreground mt-1">Atur limit di bawah</p>
            )}
          </CardContent>
        </Card>

        <Card className="border-border shadow-sm">
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <TrendingDown className="h-3.5 w-3.5 text-destructive" />
              Total Terpakai
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className="text-xl font-bold text-destructive">{formatRupiah(totalSpent)}</p>
          </CardContent>
        </Card>

        <Card className={`border-border shadow-sm ${sisaAnggaran < 0 ? "bg-destructive/5 border-destructive/30" : ""}`}>
          <CardHeader className="pb-1 pt-4 px-4">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
              <PiggyBank className={`h-3.5 w-3.5 ${sisaAnggaran < 0 ? "text-destructive" : "text-primary"}`} />
              Sisa Dana
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <p className={`text-xl font-bold ${sisaAnggaran < 0 ? "text-destructive" : "text-green-600"}`}>
              {formatRupiah(Math.abs(sisaAnggaran))}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {totalIncome === 0
                ? "Tambah pemasukan dulu"
                : sisaAnggaran < 0
                ? "Melebihi pemasukan!"
                : "Pemasukan – Terpakai"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Progress bar keseluruhan */}
      {totalIncome > 0 && (
        <Card className="border-border shadow-sm">
          <CardContent className="px-4 py-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="text-muted-foreground">Penggunaan Dana Keseluruhan</span>
              <span className="font-medium">
                {totalIncome > 0 ? Math.min(Math.round((totalSpent / totalIncome) * 100), 100) : 0}%
              </span>
            </div>
            <Progress
              value={totalIncome > 0 ? Math.min((totalSpent / totalIncome) * 100, 100) : 0}
              className="h-3"
              indicatorClassName={totalSpent > totalIncome ? "bg-destructive" : totalSpent / totalIncome > 0.8 ? "bg-orange-500" : "bg-primary"}
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1.5">
              <span>Terpakai {formatRupiah(totalSpent)}</span>
              <span>Dari {formatRupiah(totalIncome)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-lg font-semibold mb-4 text-foreground">Anggaran per Kategori</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6 h-32 bg-muted/50" />
              </Card>
            ))
          ) : budgets.length === 0 ? (
            <div className="col-span-full p-12 text-center text-muted-foreground bg-card rounded-xl border border-border">
              Belum ada anggaran yang diatur untuk bulan ini.
            </div>
          ) : (
            budgets.map((budget) => {
              const isEditing = editingId === budget.id;
              const progressColor =
                budget.percentUsed >= 90
                  ? "bg-destructive"
                  : budget.percentUsed >= 75
                  ? "bg-orange-500"
                  : "bg-primary";

              return (
                <Card key={budget.id} className="shadow-sm border-border overflow-hidden transition-all hover:shadow-md">
                  <div className={`h-1.5 w-full ${progressColor}`} />
                  <CardContent className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="h-10 w-10 rounded-xl flex items-center justify-center bg-muted/50"
                          style={{ color: budget.categoryColor }}
                        >
                          <span className="text-xl">{budget.categoryIcon}</span>
                        </div>
                        <div>
                          <h3 className="font-semibold text-lg leading-none">{budget.categoryName}</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            Sisa:{" "}
                            <span className="font-medium text-foreground">{formatRupiah(budget.remaining)}</span>
                          </p>
                        </div>
                      </div>
                      {!isEditing && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground"
                          onClick={() => handleStartEdit(budget)}
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    {isEditing ? (
                      <div className="flex items-center gap-2 mt-4">
                        <div className="relative flex-1">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">Rp</span>
                          <Input
                            type="number"
                            value={editAmount}
                            onChange={(e) => setEditAmount(e.target.value)}
                            className="pl-9 h-10"
                            autoFocus
                          />
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={handleCancelEdit}
                          className="h-10 w-10 text-muted-foreground"
                        >
                          <X className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          onClick={() => handleSaveEdit(budget.id)}
                          disabled={updateBudget.isPending}
                          className="h-10 w-10"
                        >
                          <Check className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2 mt-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Terpakai {formatRupiah(budget.spent)}</span>
                          <span className="font-medium">Batas {formatRupiah(budget.amount)}</span>
                        </div>
                        <Progress
                          value={budget.percentUsed}
                          className="h-2.5"
                          indicatorClassName={progressColor}
                        />
                        {budget.percentUsed >= 90 && (
                          <p className="text-xs text-destructive flex items-center gap-1 mt-2 font-medium">
                            <AlertCircle className="h-3 w-3" /> Hampir melebihi batas anggaran!
                          </p>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>
      </div>

      {/* Dialog Tambah Pemasukan */}
      <Dialog open={showIncomeDialog} onOpenChange={setShowIncomeDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-green-500" />
              Tambah Pemasukan
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="income-category">Sumber Pemasukan</Label>
              <Select value={incomeCategoryId} onValueChange={setIncomeCategoryId}>
                <SelectTrigger id="income-category">
                  <SelectValue placeholder="Pilih sumber pemasukan" />
                </SelectTrigger>
                <SelectContent>
                  {incomeCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id.toString()}>
                      {c.icon} {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="income-amount">Jumlah</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">Rp</span>
                <Input
                  id="income-amount"
                  type="number"
                  placeholder="5.000.000"
                  className="pl-10"
                  value={incomeAmount}
                  onChange={(e) => setIncomeAmount(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="income-note">Keterangan (opsional)</Label>
              <Input
                id="income-note"
                placeholder="Misal: Gaji Mei 2026"
                value={incomeNote}
                onChange={(e) => setIncomeNote(e.target.value)}
              />
            </div>

            <div className="bg-muted/50 rounded-lg p-3 text-sm text-muted-foreground">
              💡 Pemasukan ini akan menjadi patokan sisa dana di bulan{" "}
              <span className="font-medium text-foreground">
                {format(new Date(year, month - 1, 1), "MMMM yyyy", { locale: localeId })}
              </span>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowIncomeDialog(false)}>Batal</Button>
            <Button onClick={handleAddIncome} disabled={createTransaction.isPending} className="gap-2">
              <Plus className="h-4 w-4" />
              {createTransaction.isPending ? "Menyimpan..." : "Simpan Pemasukan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
