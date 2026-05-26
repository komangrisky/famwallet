import { useGetMyProfile, useUpsertMyProfile, getGetMyProfileQueryKey } from "@workspace/api-client-react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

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

export default function Settings() {
  const { data: profile, isLoading } = useGetMyProfile();
  const upsertProfile = useUpsertMyProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      role: "suami",
    },
  });

  useEffect(() => {
    if (profile) {
      form.reset({
        name: profile.name,
        role: profile.role,
      });
    }
  }, [profile, form]);

  function onSubmit(values: z.infer<typeof formSchema>) {
    upsertProfile.mutate(
      { data: values },
      {
        onSuccess: (data) => {
          queryClient.setQueryData(getGetMyProfileQueryKey(), data);
          toast({
            title: "Pengaturan disimpan",
            description: "Profil berhasil diperbarui.",
          });
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Gagal menyimpan",
          });
        }
      }
    );
  }

  if (isLoading) {
    return <div className="p-10 text-center text-muted-foreground">Memuat pengaturan...</div>;
  }

  return (
    <div className="p-6 md:p-10 max-w-3xl mx-auto w-full space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Pengaturan Profil</h1>
        <p className="text-muted-foreground mt-1">Sesuaikan nama dan peran Anda dalam keluarga.</p>
      </div>

      <Card className="shadow-sm border-border">
        <CardHeader>
          <CardTitle>Identitas Diri</CardTitle>
          <CardDescription>Nama ini akan muncul di ringkasan keluarga.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="max-w-md">
                    <FormLabel>Nama Panggilan</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-settings-name" />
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
                        value={field.value}
                        className="grid grid-cols-2 sm:grid-cols-3 gap-4"
                        data-testid="radiogroup-settings-role"
                      >
                        {roles.map((role) => (
                          <FormItem
                            key={role.value}
                            className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-3 hover:bg-accent hover:text-accent-foreground [&:has([data-state=checked])]:border-primary transition-colors"
                          >
                            <FormControl>
                              <RadioGroupItem value={role.value} className="sr-only" />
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

              <div className="pt-4 border-t border-border flex justify-end">
                <Button 
                  type="submit" 
                  disabled={upsertProfile.isPending || !form.formState.isDirty}
                  data-testid="button-settings-save"
                >
                  {upsertProfile.isPending ? "Menyimpan..." : "Simpan Perubahan"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
