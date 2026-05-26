import { useEffect } from "react";
import { useLocation } from "wouter";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useUpsertMyProfile, useGetMyProfile, getGetMyProfileQueryKey } from "@workspace/api-client-react";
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
import { useToast } from "@/hooks/use-toast";

const roles = [
  { value: "suami", label: "Suami" },
  { value: "istri", label: "Istri" },
  { value: "anak", label: "Anak" },
  { value: "orangtua", label: "Orangtua" },
  { value: "lainnya", label: "Lainnya" },
] as const;

const formSchema = z.object({
  name: z.string().min(2, "Nama minimal 2 karakter"),
  role: z.enum(["suami", "istri", "anak", "orangtua", "lainnya"], {
    required_error: "Pilih peran Anda dalam keluarga",
  }),
});

export default function Onboarding() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile, isLoading: isLoadingProfile } = useGetMyProfile();
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      role: "suami",
    },
  });

  // If they already have a profile, prepopulate or redirect
  useEffect(() => {
    if (profile) {
      form.reset({
        name: profile.name,
        role: profile.role,
      });
    }
  }, [profile, form]);

  const upsertProfile = useUpsertMyProfile();

  function onSubmit(values: z.infer<typeof formSchema>) {
    upsertProfile.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetMyProfileQueryKey(), data);
          toast({
            title: "Profil disimpan",
            description: "Selamat datang di FamWallet!",
          });
          setLocation("/dashboard");
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Gagal menyimpan",
            description: "Terjadi kesalahan saat menyimpan profil Anda.",
          });
        }
      }
    );
  }

  if (isLoadingProfile) {
    return <div className="min-h-screen flex items-center justify-center">Memuat...</div>;
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 py-12">
      <Card className="w-full max-w-md shadow-xl border-border">
        <CardHeader className="space-y-2 text-center">
          <div className="h-12 w-12 rounded-full bg-primary mx-auto flex items-center justify-center text-primary-foreground font-serif italic text-2xl shadow-sm mb-2">
            F
          </div>
          <CardTitle className="text-2xl">Selamat Datang</CardTitle>
          <CardDescription>
            Mari siapkan profil Anda sebelum mulai mencatat.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                        className="grid grid-cols-2 gap-4"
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
                {upsertProfile.isPending ? "Menyimpan..." : "Mulai Gunakan FamWallet"}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
