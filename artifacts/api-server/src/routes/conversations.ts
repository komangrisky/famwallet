import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { conversations, messages } from "@workspace/db/schema";
import { eq, and, asc } from "drizzle-orm";
import { clerkAuth, requireAuth } from "../middlewares/auth";
import { geminiClient } from "../lib/gemini";

const router: IRouter = Router();

router.use(clerkAuth, requireAuth);

router.get("/gemini/conversations", async (req, res) => {
  const user = req.dbUser!;
  const rows = await db
    .select()
    .from(conversations)
    .where(eq(conversations.userId, user.id))
    .orderBy(conversations.createdAt);
  res.json(rows);
});

router.post("/gemini/conversations", async (req, res) => {
  const user = req.dbUser!;
  const title = (req.body.title as string) || "Percakapan baru";

  const inserted = await db
    .insert(conversations)
    .values({ userId: user.id, title })
    .returning();

  res.status(201).json(inserted[0]);
});

router.get("/gemini/conversations/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const convRows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)))
    .limit(1);

  if (!convRows[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  res.json({ ...convRows[0], messages: msgRows });
});

router.delete("/gemini/conversations/:id", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const convRows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)))
    .limit(1);

  if (!convRows[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  await db.delete(conversations).where(eq(conversations.id, id));
  res.status(204).send();
});

router.get("/gemini/conversations/:id/messages", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;

  const convRows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)))
    .limit(1);

  if (!convRows[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  res.json(msgRows);
});

router.post("/gemini/conversations/:id/messages", async (req, res) => {
  const id = Number(req.params.id);
  const user = req.dbUser!;
  const content = req.body.content as string;

  if (!content) {
    res.status(400).json({ error: "content is required" });
    return;
  }

  const convRows = await db
    .select()
    .from(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, user.id)))
    .limit(1);

  if (!convRows[0]) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.conversationId, id))
    .orderBy(asc(messages.createdAt));

  await db.insert(messages).values({ conversationId: id, role: "user", content });

  const systemPrompt = `Kamu adalah asisten keuangan keluarga yang cerdas dan ramah. 
Kamu membantu keluarga mengelola keuangan mereka, menjawab pertanyaan tentang transaksi, anggaran, dan memberikan saran keuangan.
Selalu jawab dalam Bahasa Indonesia yang ramah dan mudah dipahami.`;

  const geminiHistory = history.map((m) => ({
    role: m.role as "user" | "model",
    parts: [{ text: m.content }],
  }));

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  let fullResponse = "";

  try {
    const stream = await geminiClient.generateContentStream({
      model: "gemini-2.0-flash",
      contents: [
        ...geminiHistory,
        { role: "user", parts: [{ text: content }] },
      ],
      config: {
        systemInstruction: systemPrompt,
      },
    });

    for await (const chunk of stream) {
      const text = chunk.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (text) {
        fullResponse += text;
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    await db.insert(messages).values({ conversationId: id, role: "assistant", content: fullResponse });

    res.write("data: [DONE]\n\n");
    res.end();
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: "Gemini error" })}\n\n`);
    res.end();
  }
});

router.post("/gemini/image", async (req, res) => {
  const prompt = req.body.prompt as string;
  if (!prompt) {
    res.status(400).json({ error: "prompt is required" });
    return;
  }

  const result = await geminiClient.generateContent({
    model: "gemini-2.0-flash-preview-image-generation",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    config: { responseModalities: ["IMAGE", "TEXT"] },
  });

  const part = result.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData);
  if (!part?.inlineData) {
    res.status(500).json({ error: "No image generated" });
    return;
  }

  res.json({ b64_json: part.inlineData.data, mimeType: part.inlineData.mimeType });
});

export default router;
