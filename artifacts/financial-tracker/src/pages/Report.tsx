import { useState } from "react";
import { useGetMonthlyReport } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { id as localeId } from "date-fns/locale";
import { FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Report() {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  
  const [month, setMonth] = useState<number>(currentMonth);
  const [year, setYear] = useState<number>(currentYear);

  // We explicitly want to use enabled: false and trigger refetch to avoid excessive AI calls.
  // The user clicks "Generate Report"
  const { data: report, isFetching, refetch } = useGetMonthlyReport(
    { month, year },
    { query: { enabled: false, retry: false, queryKey: ["monthly-report", month, year] } }
  );

  return (
    <div className="p-6 md:p-10 max-w-4xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
          <FileText className="h-8 w-8 text-primary" />
          Laporan Cerdas
        </h1>
        <p className="text-muted-foreground mt-2">
          Dapatkan ringkasan dan analisis gaya bahasa manusia oleh AI tentang keuangan Anda bulan ini.
        </p>
      </div>

      <Card className="border-border shadow-sm">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row gap-4 items-end sm:items-center">
            <div className="grid grid-cols-2 gap-4 w-full sm:w-auto flex-1 sm:flex-none">
              <Select value={month.toString()} onValueChange={(v) => setMonth(parseInt(v))}>
                <SelectTrigger className="bg-background">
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
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Tahun" />
                </SelectTrigger>
                <SelectContent>
                  {[currentYear - 1, currentYear, currentYear + 1].map(y => (
                    <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <Button 
              onClick={() => refetch()} 
              disabled={isFetching}
              className="w-full sm:w-auto"
              data-testid="button-generate-report"
            >
              {isFetching ? "Menyusun Laporan..." : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" /> Buat Laporan AI
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {report && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <Card className="border-primary/20 shadow-lg bg-primary/5">
            <CardHeader>
              <CardTitle className="text-xl flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" />
                Analisis AI
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="prose prose-sm md:prose-base prose-neutral max-w-none">
                <p className="text-foreground leading-relaxed whitespace-pre-wrap">
                  {report.narrative}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border shadow-sm">
            <CardHeader>
              <CardTitle>Sorotan Utama</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {report.highlights.map((highlight, idx) => (
                  <li key={idx} className="flex gap-3 text-muted-foreground">
                    <div className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                    <span className="leading-relaxed">{highlight}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {!report && !isFetching && (
        <div className="py-20 text-center text-muted-foreground">
          <div className="h-16 w-16 rounded-full bg-muted/50 mx-auto flex items-center justify-center mb-4">
            <FileText className="h-8 w-8 text-muted-foreground/50" />
          </div>
          <p>Pilih periode lalu klik tombol untuk menyusun laporan analisis keuangan Anda.</p>
        </div>
      )}
    </div>
  );
}
