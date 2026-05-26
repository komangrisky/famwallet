import { useState, useRef } from "react";
import { useParseTransactionText, useCreateTransaction, useListCategories, useParseReceipt } from "@workspace/api-client-react";
import { formatRupiah } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles, Save, Trash2, Bot, Mic, UploadCloud, FileText as FileTextIcon, Image as ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type ParsedItem = {
  id: string; // local temp id
  categoryId: number | null;
  categoryName: string;
  type: "income" | "expense";
  amount: number;
  note: string;
  transactionDate: string;
};

export default function AIInput() {
  const [text, setText] = useState("");
  const [items, setItems] = useState<ParsedItem[]>([]);
  const { toast } = useToast();
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: categories = [] } = useListCategories();
  
  const parseText = useParseTransactionText();
  const parseReceipt = useParseReceipt();
  const createTx = useCreateTransaction();

  const handleParseText = () => {
    if (!text.trim()) return;
    
    parseText.mutate({ data: { text } }, {
      onSuccess: (data) => {
        const newItems = data.map((item, idx) => ({
          ...item,
          id: `temp-${Date.now()}-${idx}`
        })) as ParsedItem[];
        setItems(newItems);
        if (newItems.length === 0) {
          toast({ description: "Tidak menemukan transaksi dalam teks tersebut." });
        }
      },
      onError: () => {
        toast({ variant: "destructive", title: "Gagal memproses", description: "Coba kalimat lain." });
      }
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      const base64Data = base64.split(',')[1];
      
      if (base64Data) {
        parseReceipt.mutate({
          data: { imageBase64: base64Data, mimeType: file.type }
        }, {
          onSuccess: (data) => {
            const newItems = data.map((item, idx) => ({
              ...item,
              id: `receipt-${Date.now()}-${idx}`
            })) as ParsedItem[];
            setItems(newItems);
            if (newItems.length === 0) {
              toast({ description: "Tidak menemukan transaksi dalam struk tersebut." });
            }
            if (fileInputRef.current) fileInputRef.current.value = "";
          },
          onError: () => {
            toast({ variant: "destructive", title: "Gagal memproses struk", description: "Coba gambar lain." });
            if (fileInputRef.current) fileInputRef.current.value = "";
          }
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const updateItem = (id: string, field: keyof ParsedItem, value: any) => {
    setItems(items.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  const removeItem = (id: string) => {
    setItems(items.filter(i => i.id !== id));
  };

  const handleSaveAll = async () => {
    let successCount = 0;
    
    for (const item of items) {
      if (!item.categoryId) continue; 
      
      try {
        await createTx.mutateAsync({
          data: {
            categoryId: item.categoryId,
            type: item.type,
            amount: item.amount,
            note: item.note,
            transactionDate: item.transactionDate
          }
        });
        successCount++;
      } catch (e) {
        console.error("Failed to save item", item, e);
      }
    }
    
    if (successCount > 0) {
      toast({ title: "Tersimpan", description: `${successCount} transaksi berhasil dicatat.` });
      setItems([]);
      setText("");
    } else {
      toast({ variant: "destructive", title: "Gagal menyimpan", description: "Pastikan kategori sudah dipilih." });
    }
  };

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto w-full space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground flex items-center gap-3">
          <Bot className="h-8 w-8 text-primary" />
          Input Cerdas AI
        </h1>
        <p className="text-muted-foreground mt-2">
          Gunakan kecerdasan buatan untuk mencatat pengeluaran Anda. Cukup ceritakan atau unggah struk, kami akan mengurus sisanya.
        </p>
      </div>

      <Tabs defaultValue="text" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="text" className="flex items-center gap-2">
            <FileTextIcon className="h-4 w-4" />
            Teks & Suara
          </TabsTrigger>
          <TabsTrigger value="receipt" className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4" />
            Unggah Struk
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="text" className="mt-6">
          <Card className="border-border shadow-sm">
            <CardContent className="p-6">
              <Label className="text-base font-medium mb-3 block">Cerita Transaksi</Label>
              <Textarea 
                placeholder="Misal: Tadi pagi beli kopi 25rb sama roti 15rb, terus bayar listrik 300rb, oh iya terima arisan 500rb..."
                className="min-h-[120px] resize-none text-base p-4 bg-muted/50 focus-visible:bg-background transition-colors"
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={parseText.isPending}
                data-testid="textarea-ai-input"
              />
              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" type="button" onClick={() => toast({ description: "Fitur suara belum tersedia di browser ini." })}>
                  <Mic className="h-4 w-4 mr-2" />
                  Mulai Bicara
                </Button>
                <Button 
                  onClick={handleParseText} 
                  disabled={!text.trim() || parseText.isPending}
                  className="px-6"
                  data-testid="button-parse-text"
                >
                  {parseText.isPending ? "Memproses..." : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2" />
                      Proses Teks
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="receipt" className="mt-6">
          <Card className="border-border shadow-sm border-dashed">
            <CardContent className="p-12">
              <div className="flex flex-col items-center justify-center text-center space-y-4">
                <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center text-muted-foreground">
                  <UploadCloud className="h-8 w-8" />
                </div>
                <div>
                  <h3 className="text-lg font-medium">Unggah Foto Struk</h3>
                  <p className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">
                    Pilih foto struk belanja Anda dan biarkan AI membacanya secara otomatis.
                  </p>
                </div>
                <input 
                  type="file" 
                  accept="image/jpeg,image/png,image/webp" 
                  className="hidden" 
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  data-testid="input-file-receipt"
                />
                <Button 
                  onClick={() => fileInputRef.current?.click()}
                  disabled={parseReceipt.isPending}
                >
                  {parseReceipt.isPending ? "Membaca struk..." : "Pilih Foto Struk"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {items.length > 0 && (
        <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Hasil Ekstraksi ({items.length})</h2>
            <Button onClick={handleSaveAll} disabled={createTx.isPending} data-testid="button-save-all-ai">
              <Save className="h-4 w-4 mr-2" />
              Simpan Semua
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item, index) => (
              <Card key={item.id} className="border-border overflow-hidden">
                <div className={`h-1.5 w-full ${item.type === 'expense' ? 'bg-rose-500' : 'bg-emerald-500'}`} />
                <CardContent className="p-4 space-y-4">
                  <div className="flex justify-between items-start gap-4">
                    <div className="space-y-1.5 flex-1">
                      <Label className="text-xs text-muted-foreground">Jumlah</Label>
                      <Input 
                        type="number" 
                        value={item.amount}
                        onChange={(e) => updateItem(item.id, 'amount', parseInt(e.target.value) || 0)}
                        className="font-bold text-lg h-10"
                      />
                    </div>
                    <Button variant="ghost" size="icon" className="text-destructive mt-4 h-8 w-8" onClick={() => removeItem(item.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Kategori</Label>
                    <Select 
                      value={item.categoryId?.toString()} 
                      onValueChange={(v) => updateItem(item.id, 'categoryId', parseInt(v))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih Kategori" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.filter(c => c.type === item.type || c.type === 'both').map(cat => (
                          <SelectItem key={cat.id} value={cat.id.toString()}>
                            <span className="flex items-center gap-2">
                              <span style={{ color: cat.color }}>{cat.icon}</span>
                              {cat.name}
                            </span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!item.categoryId && <p className="text-xs text-orange-500 mt-1">Saran AI: {item.categoryName} - Silakan pilih kategori valid.</p>}
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Catatan</Label>
                    <Input 
                      value={item.note}
                      onChange={(e) => updateItem(item.id, 'note', e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
