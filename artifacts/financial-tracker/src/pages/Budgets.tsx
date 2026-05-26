import { useState } from "react";
import { useListBudgets, useUpdateBudget, getListBudgetsQueryKey } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle, Edit2, Check, X } from "lucide-react";

export default function Budgets() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  
  const [month, setMonth] = useState<number>(currentMonth);
  const [year, setYear] = useState<number>(currentYear);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editAmount, setEditAmount] = useState<string>("");

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: budgets = [], isLoading } = useListBudgets({
    month,
    year
  });

  const updateBudget = useUpdateBudget();

  const handleStartEdit = (budget: any) => {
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
        }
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
      </div>

      <div className="flex gap-4">
        <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
          <SelectTrigger className="w-[160px] bg-card">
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
          <SelectTrigger className="w-[120px] bg-card">
            <SelectValue placeholder="Tahun" />
          </SelectTrigger>
          <SelectContent>
            {[currentYear - 1, currentYear, currentYear + 1].map(y => (
              <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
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
          budgets.map(budget => {
            const isEditing = editingId === budget.id;
            const progressColor = budget.percentUsed >= 90 ? "bg-destructive" : budget.percentUsed >= 75 ? "bg-orange-500" : "bg-primary";
            
            return (
              <Card key={budget.id} className="shadow-sm border-border overflow-hidden transition-all hover:shadow-md">
                <div className={`h-1.5 w-full ${progressColor}`} />
                <CardContent className="p-6">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center bg-muted/50" style={{ color: budget.categoryColor }}>
                        <span className="text-xl">{budget.categoryIcon}</span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-lg leading-none">{budget.categoryName}</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                          Sisa: <span className="font-medium text-foreground">{formatRupiah(budget.remaining)}</span>
                        </p>
                      </div>
                    </div>
                    {!isEditing && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground" onClick={() => handleStartEdit(budget)}>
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
                      <Button size="icon" variant="ghost" onClick={handleCancelEdit} className="h-10 w-10 text-muted-foreground">
                        <X className="h-4 w-4" />
                      </Button>
                      <Button size="icon" onClick={() => handleSaveEdit(budget.id)} disabled={updateBudget.isPending} className="h-10 w-10">
                        <Check className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2 mt-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">
                          Terpakai {formatRupiah(budget.spent)}
                        </span>
                        <span className="font-medium">
                          Batas {formatRupiah(budget.amount)}
                        </span>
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
  );
}
