import { useState } from "react";
import { useGetFamilySummary } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { Users, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";

export default function Family() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  
  const [month, setMonth] = useState<number>(currentMonth);
  const [year, setYear] = useState<number>(currentYear);

  const { data: summary, isLoading } = useGetFamilySummary({ month, year });

  if (isLoading) {
    return <div className="p-10 text-center text-muted-foreground">Memuat ringkasan keluarga...</div>;
  }

  if (!summary) return null;

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto w-full space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
            <Users className="h-8 w-8 text-primary" />
            Keuangan Keluarga
          </h1>
          <p className="text-muted-foreground mt-1">Ringkasan gabungan seluruh anggota keluarga.</p>
        </div>
        
        <div className="flex gap-3">
          <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
            <SelectTrigger className="w-[140px] bg-card">
              <SelectValue placeholder="Bulan" />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 12 }).map((_, i) => (
                <SelectItem key={i + 1} value={(i + 1).toString()}>
                  {format(new Date(2000, i, 1), 'MMMM', { locale: localeId })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={year.toString()} onValueChange={(v) => setYear(parseInt(v))}>
            <SelectTrigger className="w-[100px] bg-card">
              <SelectValue placeholder="Tahun" />
            </SelectTrigger>
            <SelectContent>
              {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-primary text-primary-foreground border-transparent shadow-md">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-primary-foreground/80 flex items-center gap-2">
              <Wallet className="h-4 w-4" /> Total Saldo Keluarga
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{formatRupiah(summary.balance)}</div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-emerald-600" /> Total Pemasukan
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">{formatRupiah(summary.totalIncome)}</div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-sm border-border">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <TrendingDown className="h-4 w-4 text-rose-600" /> Total Pengeluaran
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-rose-600">{formatRupiah(summary.totalExpense)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mt-8">
        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle>Ringkasan per Anggota</CardTitle>
            <CardDescription>Kontribusi dan pengeluaran setiap anggota</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {summary.members.map(member => (
                <div key={member.userId} className="flex flex-col space-y-3 p-4 bg-muted/30 rounded-xl border border-border">
                  <div className="flex justify-between items-center border-b border-border pb-2">
                    <div className="font-semibold text-lg flex items-center gap-2">
                      <div className="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      {member.name}
                      <span className="text-xs font-normal bg-muted px-2 py-0.5 rounded text-muted-foreground capitalize">
                        {member.role}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs text-muted-foreground block">Saldo Bersih</span>
                      <span className="font-bold">{formatRupiah(member.balance)}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm pt-1">
                    <div>
                      <span className="text-muted-foreground block text-xs">Pemasukan</span>
                      <span className="text-emerald-600 font-medium">{formatRupiah(member.totalIncome)}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block text-xs">Pengeluaran</span>
                      <span className="text-rose-600 font-medium">{formatRupiah(member.totalExpense)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-sm border-border">
          <CardHeader>
            <CardTitle>Distribusi Pengeluaran</CardTitle>
            <CardDescription>Kategori belanja terbesar keluarga</CardDescription>
          </CardHeader>
          <CardContent>
            {summary.topCategories.length > 0 ? (
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary.topCategories}
                      dataKey="total"
                      nameKey="categoryName"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      innerRadius={60}
                      paddingAngle={2}
                    >
                      {summary.topCategories.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.categoryColor || "hsl(var(--primary))"} />
                      ))}
                    </Pie>
                    <Tooltip 
                      formatter={(value: number) => formatRupiah(value)}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Legend verticalAlign="bottom" height={36} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground text-sm">
                Belum ada data pengeluaran bulan ini.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
