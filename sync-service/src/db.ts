import pg from "pg";
import pgvector from "pgvector/pg";

const { Pool } = pg;

const pool = new Pool({
    connectionString:
        process.env.DATABASE_URL ||
        "postgresql://postgres:postgres@localhost:5432/memos_vectors",
});

export async function initDb(): Promise<void> {
    const client = await pool.connect();
    try {
        // Register pgvector type
        await pgvector.registerType(client);

        // Create extension and table
        await client.query("CREATE EXTENSION IF NOT EXISTS vector");

        await client.query(`
      CREATE TABLE IF NOT EXISTS memo_embeddings (
        id SERIAL PRIMARY KEY,
        memo_name TEXT UNIQUE NOT NULL,
        memo_uid TEXT NOT NULL,
        content TEXT NOT NULL,
        embedding vector(1536),
        visibility TEXT DEFAULT 'PRIVATE',
        pinned BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        synced_at TIMESTAMP DEFAULT NOW()
      )
    `);

        // Create HNSW index for fast similarity search
        await client.query(`
      CREATE INDEX IF NOT EXISTS memo_embeddings_embedding_idx 
      ON memo_embeddings 
      USING hnsw (embedding vector_cosine_ops)
    `);

        console.log("Database initialized successfully");
    } finally {
        client.release();
    }
}

export interface MemoEmbedding {
    id: number;
    memo_name: string;
    memo_uid: string;
    content: string;
    embedding: number[];
    visibility: string;
    pinned: boolean;
    created_at: Date;
    updated_at: Date;
    synced_at: Date;
}

export async function upsertMemoEmbedding(data: {
    memoName: string;
    memoUid: string;
    content: string;
    embedding: number[];
    visibility?: string;
    pinned?: boolean;
}): Promise<void> {
    const client = await pool.connect();
    try {
        await pgvector.registerType(client);

        await client.query(
            `
      INSERT INTO memo_embeddings (memo_name, memo_uid, content, embedding, visibility, pinned, synced_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
      ON CONFLICT (memo_name) 
      DO UPDATE SET 
        content = $3,
        embedding = $4,
        visibility = $5,
        pinned = $6,
        updated_at = NOW(),
        synced_at = NOW()
    `,
            [
                data.memoName,
                data.memoUid,
                data.content,
                pgvector.toSql(data.embedding),
                data.visibility || "PRIVATE",
                data.pinned || false,
            ]
        );
    } finally {
        client.release();
    }
}

export async function deleteMemoEmbedding(memoName: string): Promise<void> {
    await pool.query("DELETE FROM memo_embeddings WHERE memo_name = $1", [
        memoName,
    ]);
}

export async function searchSimilar(
    embedding: number[],
    limit: number = 10
): Promise<MemoEmbedding[]> {
    const client = await pool.connect();
    try {
        await pgvector.registerType(client);

        const result = await client.query(
            `
      SELECT *, 1 - (embedding <=> $1) as similarity
      FROM memo_embeddings
      ORDER BY embedding <=> $1
      LIMIT $2
    `,
            [pgvector.toSql(embedding), limit]
        );

        return result.rows;
    } finally {
        client.release();
    }
}

export async function getAllMemoNames(): Promise<string[]> {
    const result = await pool.query("SELECT memo_name FROM memo_embeddings");
    return result.rows.map((row) => row.memo_name);
}

export { pool };
