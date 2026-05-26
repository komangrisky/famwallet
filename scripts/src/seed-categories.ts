import { db } from "@workspace/db";
import { categoriesTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const defaultCategories = [
  { name: "Gaji", icon: "briefcase", color: "#22c55e", type: "income" as const, isDefault: true },
  { name: "Bisnis", icon: "trending-up", color: "#16a34a", type: "income" as const, isDefault: true },
  { name: "Investasi", icon: "bar-chart-2", color: "#15803d", type: "income" as const, isDefault: true },
  { name: "Hadiah", icon: "gift", color: "#4ade80", type: "income" as const, isDefault: true },
  { name: "Lainnya (Masuk)", icon: "plus-circle", color: "#86efac", type: "income" as const, isDefault: true },
  { name: "Makanan & Minuman", icon: "utensils", color: "#f97316", type: "expense" as const, isDefault: true },
  { name: "Transportasi", icon: "car", color: "#3b82f6", type: "expense" as const, isDefault: true },
  { name: "Belanja", icon: "shopping-bag", color: "#a855f7", type: "expense" as const, isDefault: true },
  { name: "Kesehatan", icon: "heart-pulse", color: "#ef4444", type: "expense" as const, isDefault: true },
  { name: "Pendidikan", icon: "book-open", color: "#eab308", type: "expense" as const, isDefault: true },
  { name: "Hiburan", icon: "tv", color: "#ec4899", type: "expense" as const, isDefault: true },
  { name: "Tagihan & Utilitas", icon: "zap", color: "#f59e0b", type: "expense" as const, isDefault: true },
  { name: "Rumah", icon: "home", color: "#06b6d4", type: "expense" as const, isDefault: true },
  { name: "Tabungan", icon: "piggy-bank", color: "#10b981", type: "expense" as const, isDefault: true },
  { name: "Lainnya (Keluar)", icon: "minus-circle", color: "#94a3b8", type: "expense" as const, isDefault: true },
];

async function seed() {
  console.log("Seeding default categories...");

  for (const cat of defaultCategories) {
    const existing = await db.select().from(categoriesTable).where(eq(categoriesTable.name, cat.name)).limit(1);
    if (!existing[0]) {
      await db.insert(categoriesTable).values(cat);
      console.log(`  + ${cat.name}`);
    } else {
      console.log(`  ~ ${cat.name} (already exists)`);
    }
  }

  console.log("Done!");
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
