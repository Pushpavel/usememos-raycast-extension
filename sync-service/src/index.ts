import express from "express";
import cors from "cors";
import { initDb, searchSimilar, pool } from "./db.js";
import { generateEmbedding } from "./embeddings.js";
import { fullSync, handleWebhook, withRetry } from "./sync.js";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Health check
app.get("/health", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "healthy", timestamp: new Date().toISOString() });
    } catch (error) {
        res.status(503).json({ status: "unhealthy", error: String(error) });
    }
});

// Semantic search endpoint
app.post("/search", async (req, res) => {
    try {
        const { query, limit = 10 } = req.body as { query: string; limit?: number };

        if (!query) {
            return res.status(400).json({ error: "Query is required" });
        }

        // Generate embedding for query
        const embedding = await generateEmbedding(query);

        // Search similar memos
        const results = await searchSimilar(embedding, limit);

        // Transform to memo format for Raycast extension
        const memos = results.map((r) => ({
            name: r.memo_name,
            uid: r.memo_uid,
            content: r.content,
            visibility: r.visibility,
            pinned: r.pinned,
            createTime: r.created_at.toISOString(),
            updateTime: r.updated_at.toISOString(),
            similarity: (r as unknown as { similarity: number }).similarity,
        }));

        res.json({ memos });
    } catch (error) {
        console.error("Search error:", error);
        res.status(500).json({ error: String(error) });
    }
});

// Trigger full sync
app.post("/sync", async (req, res) => {
    try {
        const result = await withRetry(() => fullSync());
        res.json({
            success: true,
            ...result,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        console.error("Full sync error:", error);
        res.status(500).json({ error: String(error) });
    }
});

// Webhook endpoint for usememos events
app.post("/webhook", async (req, res) => {
    try {
        const event = req.body;
        console.log("Received webhook:", JSON.stringify(event, null, 2));

        // Handle asynchronously to respond quickly
        setImmediate(async () => {
            try {
                await withRetry(() => handleWebhook(event));
            } catch (error) {
                console.error("Webhook processing error:", error);
            }
        });

        res.json({ received: true });
    } catch (error) {
        console.error("Webhook error:", error);
        res.status(500).json({ error: String(error) });
    }
});

// Stats endpoint
app.get("/stats", async (req, res) => {
    try {
        const countResult = await pool.query(
            "SELECT COUNT(*) as count FROM memo_embeddings"
        );
        const lastSyncResult = await pool.query(
            "SELECT MAX(synced_at) as last_sync FROM memo_embeddings"
        );

        res.json({
            memoCount: parseInt(countResult.rows[0].count),
            lastSync: lastSyncResult.rows[0].last_sync,
        });
    } catch (error) {
        res.status(500).json({ error: String(error) });
    }
});

async function main() {
    console.log("Initializing database...");
    await initDb();

    app.listen(PORT, () => {
        console.log(`Sync service running on port ${PORT}`);
        console.log(`Health check: http://localhost:${PORT}/health`);
        console.log(`Search endpoint: POST http://localhost:${PORT}/search`);
        console.log(`Sync endpoint: POST http://localhost:${PORT}/sync`);
        console.log(`Webhook endpoint: POST http://localhost:${PORT}/webhook`);
    });

    // Optional: Run initial sync on startup
    if (process.env.SYNC_ON_STARTUP === "true") {
        console.log("Running initial sync...");
        try {
            await fullSync();
        } catch (error) {
            console.error("Initial sync failed:", error);
        }
    }
}

main().catch(console.error);
