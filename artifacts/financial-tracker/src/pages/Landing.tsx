import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Heart, PieChart, Bot } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="px-6 py-4 flex justify-between items-center bg-card border-b border-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-serif italic text-xl shadow-sm">
            F
          </div>
          <span className="font-bold text-xl tracking-tight text-foreground">FamWallet</span>
        </div>
        <div className="flex gap-3">
          <Link href="/sign-in" className="inline-flex">
            <Button variant="ghost" data-testid="link-signin">Masuk</Button>
          </Link>
          <Link href="/sign-up" className="inline-flex">
            <Button data-testid="link-signup">Daftar</Button>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-6 md:p-12 text-center max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium mb-8">
          <Heart className="h-4 w-4" />
          <span>Untuk keluarga Indonesia</span>
        </div>
        
        <h1 className="text-4xl md:text-6xl font-extrabold text-foreground tracking-tight max-w-3xl leading-tight">
          Buku catatan keuangan keluarga yang mengerti Anda.
        </h1>
        
        <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl leading-relaxed">
          Catat pengeluaran semudah bercerita. Pantau anggaran bersama, capai tujuan keuangan keluarga dengan lebih tenang dan terencana.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row gap-4">
          <Link href="/sign-up" className="inline-flex">
            <Button size="lg" className="w-full sm:w-auto text-base h-12 px-8" data-testid="button-cta-signup">
              Mulai Sekarang — Gratis
            </Button>
          </Link>
        </div>

        <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-8 text-left w-full">
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
              <Bot className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold mb-2">Input Cerdas AI</h3>
            <p className="text-muted-foreground leading-relaxed">
              Cukup ketik "Beli kopi 25rb dan roti 15rb", sistem akan otomatis memisahkan dan mencatatnya.
            </p>
          </div>
          
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
              <PieChart className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold mb-2">Anggaran Bersama</h3>
            <p className="text-muted-foreground leading-relaxed">
              Setiap anggota keluarga punya catatan sendiri, namun dapat memantau anggaran rumah tangga bersama.
            </p>
          </div>
          
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold mb-2">Privasi Terjaga</h3>
            <p className="text-muted-foreground leading-relaxed">
              Catatan pribadi Anda aman. Hanya bagikan apa yang perlu dibagikan dengan keluarga.
            </p>
          </div>
        </div>
      </main>

      <footer className="py-8 text-center text-muted-foreground text-sm border-t border-border mt-auto">
        <p>&copy; {new Date().getFullYear()} FamWallet. Dibuat dengan hangat untuk keluarga.</p>
      </footer>
    </div>
  );
}
