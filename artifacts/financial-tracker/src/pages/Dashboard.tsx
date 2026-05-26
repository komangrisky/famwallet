import { useGetPersonalSummary, getGetPersonalSummaryQueryKey } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Wallet, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Dashboard() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const { data: summary, isLoading } = useGetPersonalSummary({
    month: currentMonth,
    year: currentYear
  });

  if (isLoading) {
    return (
      <div className="p-6 md:p-10 space-y-6">
        <div className="h-8 w-48 bg-muted rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-32 bg-muted rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="p-6 md:p-10 space-y-8 max-w-7xl mx-auto w-full">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Ringkasan Bulan Ini</h1>
          <p className="text-muted-foreground mt-1">Pantau arus kas dan anggaran pribadi Anda.</p>
        </div>
        <Link href="/ai-input">
          <Button data-testid="button-new-transaction">Catat Transaksi</Button>
        </Link>
      </div>

      {/* Main KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="shadow-sm border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Sisa Saldo</CardTitle>
            <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
              <Wallet className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-balance">{formatRupiah(summary.balance)}</div>
            <p className="text-xs text-muted-foreground mt-1">Pemasukan dikurangi pengeluaran</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pemasukan</CardTitle>
            <div className="h-8 w-8 rounded-full bg-emerald-500/10 flex items-center justify-center">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600" data-testid="text-income">{formatRupiah(summary.totalIncome)}</div>
            <p className="text-xs text-muted-foreground mt-1">Total pendapatan bulan ini</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pengeluaran</CardTitle>
            <div className="h-8 w-8 rounded-full bg-rose-500/10 flex items-center justify-center">
              <TrendingDown className="h-4 w-4 text-rose-600" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-600" data-testid="text-expense">{formatRupiah(summary.totalExpense)}</div>
            <p className="text-xs text-muted-foreground mt-1">Total belanja bulan ini</p>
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
              summary.budgetAlerts.map(alert => (
                <div key={alert.id} className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium flex items-center gap-2">
                      <span className="text-xl" style={{color: alert.categoryColor}}>{alert.categoryIcon}</span>
                      {alert.categoryName}
                    </span>
                    <span className="text-muted-foreground">
                      {formatRupiah(alert.spent)} / {formatRupiah(alert.amount)}
                    </span>
                  </div>
                  <Progress 
                    value={alert.percentUsed} 
                    className="h-2"
                    indicatorClassName={alert.percentUsed >= 90 ? "bg-destructive" : alert.percentUsed >= 75 ? "bg-orange-500" : "bg-primary"}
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
              <Button variant="ghost" size="sm" className="text-primary">Lihat Semua</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {summary.recentTransactions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground text-sm">
                Belum ada transaksi.
              </div>
            ) : (
              <div className="space-y-4">
                {summary.recentTransactions.slice(0, 5).map(tx => (
                  <div key={tx.id} className="flex items-center justify-between p-3 hover:bg-muted/50 rounded-lg transition-colors border border-transparent hover:border-border">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full flex items-center justify-center shadow-sm" style={{ backgroundColor: `${tx.categoryColor}15`, color: tx.categoryColor }}>
                        <span className="text-xl">{tx.categoryIcon}</span>
                      </div>
                      <div>
                        <p className="font-medium text-sm leading-none mb-1">{tx.note || tx.categoryName}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(tx.transactionDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                        </p>
                      </div>
                    </div>
                    <div className={`font-semibold text-sm ${tx.type === 'expense' ? 'text-foreground' : 'text-emerald-600'}`}>
                      {tx.type === 'expense' ? '-' : '+'}{formatRupiah(tx.amount)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
