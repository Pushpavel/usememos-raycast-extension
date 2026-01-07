import {
    upsertMemoEmbedding,
    deleteMemoEmbedding,
    getAllMemoNames,
} from "./db.js";
import { generateEmbedding, generateEmbeddingsBatch } from "./embeddings.js";

const USEMEMOS_URL = process.env.USEMEMOS_URL || "";
const USEMEMOS_TOKEN = process.env.USEMEMOS_TOKEN || "";

interface Memo {
    name: string;
    uid: string;
    content: string;
    visibility: string;
    pinned: boolean;
    createTime: string;
    updateTime: string;
    rowStatus: string;
}

interface ListMemosResponse {
    memos: Memo[];
    nextPageToken?: string;
}

async function fetchAllMemos(): Promise<Memo[]> {
    if (!USEMEMOS_URL || !USEMEMOS_TOKEN) {
        throw new Error("USEMEMOS_URL or USEMEMOS_TOKEN not configured");
    }

    const allMemos: Memo[] = [];
    let pageToken: string | undefined;

    do {
        const url = new URL(`${USEMEMOS_URL}/api/v1/memos`);
        url.searchParams.set("pageSize", "100");
        url.searchParams.set("filter", 'row_status == "NORMAL"');
        if (pageToken) {
            url.searchParams.set("pageToken", pageToken);
        }

        const response = await fetch(url.toString(), {
            headers: {
                Authorization: `Bearer ${USEMEMOS_TOKEN}`,
            },
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch memos: ${response.statusText}`);
        }

        const data = (await response.json()) as ListMemosResponse;
        allMemos.push(...(data.memos || []));
        pageToken = data.nextPageToken;
    } while (pageToken);

    return allMemos;
}

export async function syncSingleMemo(memo: Memo): Promise<void> {
    console.log(`Syncing memo: ${memo.name}`);

    const embedding = await generateEmbedding(memo.content);

    await upsertMemoEmbedding({
        memoName: memo.name,
        memoUid: memo.uid,
        content: memo.content,
        embedding,
        visibility: memo.visibility,
        pinned: memo.pinned,
    });

    console.log(`Synced memo: ${memo.name}`);
}

export async function fullSync(): Promise<{ synced: number; deleted: number }> {
    console.log("Starting full sync...");

    // Fetch all memos from usememos
    const memos = await fetchAllMemos();
    console.log(`Fetched ${memos.length} memos from usememos`);

    if (memos.length === 0) {
        return { synced: 0, deleted: 0 };
    }

    // Generate embeddings in batch
    const contents = memos.map((m) => m.content);
    console.log("Generating embeddings...");
    const embeddings = await generateEmbeddingsBatch(contents);

    // Upsert all memos
    console.log("Upserting to database...");
    for (let i = 0; i < memos.length; i++) {
        await upsertMemoEmbedding({
            memoName: memos[i].name,
            memoUid: memos[i].uid,
            content: memos[i].content,
            embedding: embeddings[i],
            visibility: memos[i].visibility,
            pinned: memos[i].pinned,
        });
    }

    // Clean up deleted memos
    const currentMemoNames = new Set(memos.map((m) => m.name));
    const storedMemoNames = await getAllMemoNames();
    let deleted = 0;

    for (const storedName of storedMemoNames) {
        if (!currentMemoNames.has(storedName)) {
            await deleteMemoEmbedding(storedName);
            deleted++;
        }
    }

    console.log(`Full sync complete: ${memos.length} synced, ${deleted} deleted`);
    return { synced: memos.length, deleted };
}

export async function handleWebhook(event: {
    type: string;
    memo?: Memo;
    memoName?: string;
}): Promise<void> {
    console.log(`Received webhook: ${event.type}`);

    switch (event.type) {
        case "memo.created":
        case "memo.updated":
            if (event.memo) {
                await syncSingleMemo(event.memo);
            }
            break;

        case "memo.deleted":
            if (event.memoName) {
                await deleteMemoEmbedding(event.memoName);
                console.log(`Deleted memo: ${event.memoName}`);
            }
            break;

        case "memo.archived":
            if (event.memoName) {
                // Optionally remove archived memos from search
                await deleteMemoEmbedding(event.memoName);
                console.log(`Removed archived memo: ${event.memoName}`);
            }
            break;

        default:
            console.log(`Unknown event type: ${event.type}`);
    }
}

// Retry helper for robustness
export async function withRetry<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000
): Promise<T> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await fn();
        } catch (error) {
            lastError = error as Error;
            console.error(`Attempt ${attempt + 1} failed:`, error);

            if (attempt < maxRetries - 1) {
                await new Promise((resolve) =>
                    setTimeout(resolve, delay * Math.pow(2, attempt))
                );
            }
        }
    }

    throw lastError;
}
