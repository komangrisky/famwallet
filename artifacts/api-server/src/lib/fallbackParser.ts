type Category = { id: number; name: string; type: "income" | "expense" | "both" };

type ParsedTransaction = {
  categoryId: number | null;
  categoryName: string;
  type: "income" | "expense";
  amount: number;
  note: string;
  merchant: string | null;
  transactionDate: string;
};

function extractAmount(text: string): number {
  const t = text.toLowerCase().replace(/\./g, "").replace(/,/g, ".");

  const patterns: [RegExp, number][] = [
    [/(\d+(?:\.\d+)?)\s*(?:juta|jt)/g, 1_000_000],
    [/(\d+(?:\.\d+)?)\s*(?:ribu|rb|k|rbu)/g, 1_000],
    [/rp\.?\s*(\d+(?:[.,]\d+)*)/g, 1],
    [/(\d{4,})/g, 1],
  ];

  for (const [regex, multiplier] of patterns) {
    const match = regex.exec(t);
    if (match) {
      const num = parseFloat(match[1].replace(",", "."));
      if (!isNaN(num)) return Math.round(num * multiplier);
    }
  }

  return 0;
}

type CategoryRule = {
  keywords: string[];
  type: "income" | "expense";
  nameHint: string;
};

const CATEGORY_RULES: CategoryRule[] = [
  {
    keywords: ["gaji", "salary", "upah", "honor", "honorarium", "thr", "bonus"],
    type: "income",
    nameHint: "Gaji",
  },
  {
    keywords: ["freelance", "proyek", "project", "jasa", "komisi", "fee"],
    type: "income",
    nameHint: "Freelance",
  },
  {
    keywords: ["dividen", "investasi", "bunga", "tabungan", "deposito"],
    type: "income",
    nameHint: "Investasi",
  },
  {
    keywords: [
      "makan", "minum", "lunch", "dinner", "breakfast", "sarapan", "siang", "malam",
      "resto", "restoran", "warung", "warteg", "kantin", "cafe", "kafe", "kopi",
      "coffee", "bakso", "mie", "nasi", "soto", "ayam", "indomie", "pizza",
      "burger", "sushi", "boba", "jus", "es", "minuman", "makanan",
    ],
    type: "expense",
    nameHint: "Makanan & Minuman",
  },
  {
    keywords: [
      "transport", "transportasi", "ojek", "gojek", "grab", "taxi", "taksi",
      "bus", "busway", "transjakarta", "mrt", "lrt", "kereta", "krl",
      "bensin", "bbm", "pertamax", "pertalite", "solar", "parkir", "tol",
      "motor", "mobil",
    ],
    type: "expense",
    nameHint: "Transportasi",
  },
  {
    keywords: [
      "belanja", "shopping", "baju", "pakaian", "sepatu", "tas", "beli",
      "indomaret", "alfamart", "supermarket", "minimarket", "mall", "toko",
      "online", "shopee", "tokopedia", "lazada",
    ],
    type: "expense",
    nameHint: "Belanja",
  },
  {
    keywords: [
      "listrik", "pln", "air", "pdam", "gas", "lpg", "wifi", "internet",
      "telpon", "telepon", "pulsa", "paket", "data", "tagihan", "bayar",
      "token",
    ],
    type: "expense",
    nameHint: "Tagihan & Utilitas",
  },
  {
    keywords: [
      "dokter", "rumah sakit", "rs", "klinik", "apotek", "apotik", "obat",
      "vitamin", "suplemen", "kesehatan", "medical", "check up", "puskesmas",
    ],
    type: "expense",
    nameHint: "Kesehatan",
  },
  {
    keywords: [
      "sekolah", "kuliah", "kursus", "les", "buku", "alat tulis", "pendidikan",
      "spp", "uang sekolah", "seminar", "pelatihan",
    ],
    type: "expense",
    nameHint: "Pendidikan",
  },
  {
    keywords: [
      "hiburan", "bioskop", "nonton", "film", "netflix", "spotify", "game",
      "main", "rekreasi", "liburan", "wisata", "hotel", "menginap",
    ],
    type: "expense",
    nameHint: "Hiburan",
  },
  {
    keywords: ["nabung", "tabungan", "simpan", "investasi", "saham", "reksa dana"],
    type: "expense",
    nameHint: "Tabungan & Investasi",
  },
];

function matchCategory(text: string, categories: Category[]): { cat: Category | null; type: "income" | "expense" } {
  const lower = text.toLowerCase();

  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      const cat = categories.find(
        (c) => c.type === rule.type && c.name.toLowerCase().includes(rule.nameHint.toLowerCase())
      ) ?? categories.find((c) => c.type === rule.type) ?? null;
      return { cat, type: rule.type };
    }
  }

  const isIncome =
    /masuk|terima|diterima|dapat|pemasukan|income/.test(lower);
  const defaultType: "income" | "expense" = isIncome ? "income" : "expense";
  const cat = categories.find((c) => c.type === defaultType) ?? null;
  return { cat, type: defaultType };
}

function extractMerchant(text: string): string | null {
  const patterns = [
    /(?:di|at|@)\s+([A-Za-z][A-Za-z0-9\s]{1,20})/i,
    /(?:indomaret|alfamart|warung|toko|resto|cafe|kafe)\s+([A-Za-z0-9\s]{1,20})/i,
  ];
  for (const p of patterns) {
    const m = p.exec(text);
    if (m?.[1]) return m[1].trim();
  }
  return null;
}

function buildNote(text: string): string {
  return text.trim().slice(0, 100);
}

export function parseTransactionText(text: string, categories: Category[]): ParsedTransaction[] {
  const today = new Date().toISOString().split("T")[0]!;
  const sentences = text
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 2);

  if (sentences.length === 0) {
    sentences.push(text.trim());
  }

  const results: ParsedTransaction[] = [];

  for (const sentence of sentences) {
    const amount = extractAmount(sentence);
    if (amount === 0) continue;

    const { cat, type } = matchCategory(sentence, categories);
    const merchant = extractMerchant(sentence);

    results.push({
      categoryId: cat?.id ?? null,
      categoryName: cat?.name ?? (type === "income" ? "Pemasukan Lain" : "Pengeluaran Lain"),
      type,
      amount,
      note: buildNote(sentence),
      merchant,
      transactionDate: today,
    });
  }

  if (results.length === 0 && text.trim()) {
    const amount = extractAmount(text);
    const { cat, type } = matchCategory(text, categories);
    results.push({
      categoryId: cat?.id ?? null,
      categoryName: cat?.name ?? (type === "income" ? "Pemasukan Lain" : "Pengeluaran Lain"),
      type,
      amount: amount || 0,
      note: buildNote(text),
      merchant: extractMerchant(text),
      transactionDate: today,
    });
  }

  return results;
}
