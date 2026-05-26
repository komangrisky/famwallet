import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useUpsertMyProfile,
  useGetMyProfile,
  getGetMyProfileQueryKey,
  useCreateTransaction,
  useListCategories,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, TrendingUp, User } from "lucide-react";

const roles = [
  { value: "suami", label: "Suami" },
  { value: "istri", label: "Istri" },
  { value: "anak", label: "Anak" },
  { value: "orangtua", label: "Orangtua" },
  { value: "lainnya", label: "Lainnya" },
] as const;

const profileSchema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter"),
  role: z.enum(["suami", "istri", "anak", "orangtua", "lainnya"], {
    required_error: "Pilih peran Anda dalam keluarga",
  }),
});

const STEPS = ["Profil", "Pemasukan", "Selesai"] as const;

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [incomeAmount, setIncomeAmount] = useState("");
  const [incomeCategoryId, setIncomeCategoryId] = useState<string>("");
  const [incomeNote, setIncomeNote] = useState("");

  const { data: profile, isLoading: isLoadingProfile } = useGetMyProfile();
  const { data: categories = [] } = useListCategories();
  const upsertProfile = useUpsertMyProfile();
  const createTransaction = useCreateTransaction();

  const incomeCategories = categories.filter((c) => c.type === "income");

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: "", role: "suami" },
  });

  useEffect(() => {
    if (profile) {
      form.reset({ name: profile.name, role: profile.role });
    }
  }, [profile, form]);

  useEffect(() => {
    if (incomeCategories.length > 0 && !incomeCategoryId) {
      setIncomeCategoryId(incomeCategories[0]!.id.toString());
    }
  }, [incomeCategories, incomeCategoryId]);

  function onSubmitProfile(values: z.infer<typeof profileSchema>) {
    upsertProfile.mutate(
      { data: values },
      {
        onSuccess: () => {
          // Don't update profile cache yet — updating it would cause ProtectedRoute
          // to immediately redirect away from /onboarding before step 2 is shown.
          // Cache is updated only when step 2 is completed or skipped.
          setStep(2);
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Gagal menyimpan",
            description: "Terjadi kesalahan saat menyimpan profil Anda.",
          });
        },
      }
    );
  }

  function handleSkipIncome() {
    // Now update the profile cache so ProtectedRoute redirects to dashboard
    queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
    toast({ title: "Profil disimpan", description: "Selamat datang di FamWallet!" });
    setLocation("/dashboard");
  }

  function handleSaveIncome() {
    const amount = parseInt(incomeAmount.replace(/\D/g, ""));
    if (isNaN(amount) || amount <= 0) {
      toast({ variant: "destructive", title: "Masukkan jumlah pemasukan yang valid" });
      return;
    }
    const catId = incomeCategoryId ? parseInt(incomeCategoryId) : incomeCategories[0]?.id;
    if (!catId) {
      toast({ variant: "destructive", title: "Tidak ada kategori pemasukan" });
      return;
    }

    const today = new Date();
    const transactionDate = today.toISOString().split("T")[0]!;

    createTransaction.mutate(
      {
        data: {
          categoryId: catId,
          type: "income",
          amount,
          note: incomeNote || "Pemasukan awal",
          merchant: undefined,
          transactionDate,
        },
      },
      {
        onSuccess: () => {
          // Now update the profile cache — redirecting to dashboard is safe
          queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
          setStep(3);
          setTimeout(() => {
            toast({ title: "Selamat datang di FamWallet! 🎉", description: "Pemasukan awal berhasil dicatat." });
            setLocation("/dashboard");
          }, 1200);
        },
        onError: () => {
          toast({ variant: "destructive", title: "Gagal mencatat pemasukan" });
        },
      }
    );
  }

  if (isLoadingProfile) {
    return <div className="min-h-screen flex items-center justify-center">Memuat...</div>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Step indicator */}
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((label, idx) => {
            const stepNum = (idx + 1) as 1 | 2 | 3;
            const isDone = step > stepNum;
            const isActive = step === stepNum;
            return (
              <div key={label} className="flex items-center gap-2">
                <div
                  className={`flex items-center justify-center h-7 w-7 rounded-full text-xs font-bold transition-all ${
                    isDone
                      ? "bg-primary text-primary-foreground"
                      : isActive
                      ? "bg-primary text-primary-foreground ring-4 ring-primary/20"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {isDone ? <CheckCircle2 className="h-4 w-4" /> : stepNum}
                </div>
                <span className={`text-xs font-medium hidden sm:block ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                  {label}
                </span>
                {idx < STEPS.length - 1 && (
                  <div className={`h-px w-8 mx-1 ${step > stepNum ? "bg-primary" : "bg-border"}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Step 1: Profil */}
        {step === 1 && (
          <Card className="shadow-xl border-border">
            <CardHeader className="space-y-2 text-center">
              <div className="h-12 w-12 rounded-full bg-primary mx-auto flex items-center justify-center text-primary-foreground font-serif italic text-2xl shadow-sm mb-2">
                F
              </div>
              <CardTitle className="text-2xl flex items-center justify-center gap-2">
                <User className="h-5 w-5" /> Profil Anda
              </CardTitle>
              <CardDescription>Langkah 1: Siapkan profil sebelum mulai mencatat.</CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmitProfile)} className="space-y-6">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nama Panggilan</FormLabel>
                        <FormControl>
                          <Input placeholder="Misal: Budi" {...field} data-testid="input-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="role"
                    render={({ field }) => (
                      <FormItem className="space-y-3">
                        <FormLabel>Peran dalam keluarga</FormLabel>
                        <FormControl>
                          <RadioGroup
                            onValueChange={field.onChange}
                            defaultValue={field.value}
                            className="grid grid-cols-2 gap-3"
                            data-testid="radiogroup-role"
                          >
                            {roles.map((role) => (
                              <FormItem
                                key={role.value}
                                className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground [&:has([data-state=checked])]:border-primary"
                              >
                                <FormControl>
                                  <RadioGroupItem value={role.value} className="sr-only" data-testid={`radio-${role.value}`} />
                                </FormControl>
                                <span className="font-medium text-sm">{role.label}</span>
                              </FormItem>
                            ))}
                          </RadioGroup>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    className="w-full h-12 text-base"
                    disabled={upsertProfile.isPending}
                    data-testid="button-submit-onboarding"
                  >
                    {upsertProfile.isPending ? "Menyimpan..." : "Lanjut →"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Pemasukan */}
        {step === 2 && (
          <Card className="shadow-xl border-border">
            <CardHeader className="space-y-2 text-center">
              <div className="h-12 w-12 rounded-full bg-green-100 mx-auto flex items-center justify-center mb-2">
                <TrendingUp className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle className="text-2xl">Input Pemasukan Awal</CardTitle>
              <CardDescription>
                Langkah 2: Berapa penghasilan Anda bulan ini? Ini menjadi patokan budget Anda.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="income-category">Sumber Pemasukan</Label>
                <Select value={incomeCategoryId} onValueChange={setIncomeCategoryId}>
                  <SelectTrigger id="income-category">
                    <SelectValue placeholder="Pilih sumber..." />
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
                <Label htmlFor="income-amount">Jumlah Pemasukan</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">Rp</span>
                  <Input
                    id="income-amount"
                    type="number"
                    placeholder="5.000.000"
                    className="pl-10 h-12 text-base"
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

              <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3 text-sm text-blue-700 dark:text-blue-300">
                💡 Setelah ini, di halaman <strong>Anggaran</strong> Anda bisa mengatur batas pengeluaran per kategori dari total pemasukan ini.
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={handleSkipIncome}>
                  Lewati
                </Button>
                <Button
                  className="flex-1 h-12 text-base"
                  onClick={handleSaveIncome}
                  disabled={createTransaction.isPending || !incomeAmount}
                >
                  {createTransaction.isPending ? "Menyimpan..." : "Simpan & Mulai →"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Step 3: Selesai */}
        {step === 3 && (
          <Card className="shadow-xl border-border text-center">
            <CardContent className="pt-10 pb-10 space-y-4">
              <div className="h-16 w-16 rounded-full bg-green-100 mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-9 w-9 text-green-600" />
              </div>
              <CardTitle className="text-2xl">Siap Digunakan!</CardTitle>
              <CardDescription className="text-base">
                Pemasukan Anda sudah tercatat. Sekarang atur anggaran per kategori dan mulai catat transaksi.
              </CardDescription>
              <div className="animate-pulse text-sm text-muted-foreground">Menuju dashboard...</div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
