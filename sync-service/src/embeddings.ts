const OPENAI_API_URL = process.env.OPENAI_API_URL || "https://api.openai.com/v1";
const OPENAI_API_KEY = process.env.OPENAI_API_KEY || "";
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || "text-embedding-3-small";

export async function generateEmbedding(text: string): Promise<number[]> {
    if (!OPENAI_API_KEY) {
        throw new Error("OPENAI_API_KEY not configured");
    }

    const response = await fetch(`${OPENAI_API_URL}/embeddings`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            model: EMBEDDING_MODEL,
            input: text.slice(0, 8000), // Truncate to fit model limits
        }),
    });

    if (!response.ok) {
        const error = await response.text();
        throw new Error(`Embedding API error: ${error}`);
    }

    const data = (await response.json()) as {
        data: { embedding: number[] }[];
    };

    return data.data[0].embedding;
}

export async function generateEmbeddingsBatch(
    texts: string[]
): Promise<number[][]> {
    if (!OPENAI_API_KEY) {
        throw new Error("OPENAI_API_KEY not configured");
    }

    // Process in batches of 100
    const batchSize = 100;
    const results: number[][] = [];

    for (let i = 0; i < texts.length; i += batchSize) {
        const batch = texts.slice(i, i + batchSize).map((t) => t.slice(0, 8000));

        const response = await fetch(`${OPENAI_API_URL}/embeddings`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${OPENAI_API_KEY}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: EMBEDDING_MODEL,
                input: batch,
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Embedding API error: ${error}`);
        }

        const data = (await response.json()) as {
            data: { embedding: number[]; index: number }[];
        };

        // Sort by index and extract embeddings
        const sortedData = data.data.sort((a, b) => a.index - b.index);
        results.push(...sortedData.map((d) => d.embedding));
    }

    return results;
}
