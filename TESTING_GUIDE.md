# Usememos Extension Testing Guide

Use this guide to validate all features of your new Raycast extension.

## 1. Populate Sample Data

I've created a PowerShell script to help you efficiently populate your local dashboard.

1.  Open the `populate_data.ps1` file.
2.  Replace `YOUR_TOKEN_HERE` with your actual access token from `http://localhost:5230`.
3.  Run the script:
    ```powershell
    .\populate_data.ps1
    ```

## 2. Feature Test Scenarios

### 📝 List Memos
*   **Action:** Run command `List Memos`
*   **Test:**
    *   Verify all 5 sample memos appear.
    *   **Filter:** Press `Cmd+P` (or use the filter dropdown) -> Select "Pinned".
    *   **Action:** Select "Python Code Snippet" -> Press `Enter` to see details. Verify code block formatting.

### 🔍 Search Memos
*   **Action:** Run command `Search Memos`
*   **Test 1 (Keyword Search):**
    *   Query: `pandas`
    *   Expected: Finds "Python Code Snippet".
*   **Test 2 (Semantic Search):**
    *   *Pre-requisite:* Ensure Sync Service is running and you've hit the `/sync` endpoint (see step 3).
    *   Toggle dropdown to **"Semantic Search"**.
    *   Query: `food` or `breakfast`
    *   Expected: Finds "Grocery List" (even though those words aren't in the text!).
    *   Query: `coding help`
    *   Expected: Finds "Python Code Snippet".

### 🤖 AI Agent
*   **Action:** Run command `AI Agent`
*   **Conversation 1 (Retrieval):**
    *   **Me:** "What do I need to buy from the store?"
    *   **AI:** Should call `search_memos` and answer with items from your Grocery List.
*   **Conversation 2 (Complexity):**
    *   **Me:** "I have a meeting about project Velvet. Can you create a brief memo for me to prepare?"
    *   **AI:** Should call `create_memo` and confirm it saved a new note.
*   **Conversation 3 (Organization):**
    *   **Me:** "Do I have any untagged memos? Can you verify my tags?"
    *   **AI:** Should call `organize_memos`.

### ⚡ Quick AI
*   **Action:** Run command `Quick AI`
*   **Query:** "How much is the budget for the Japan trip?"
*   **Expected Behavior:**
    *   The command should automatically fetch recent memos (including the travel one) as context.
    *   Answer: "$3000".
    *   **Test Action:** Press `Cmd+Enter` to "Save as Memo". Verify a new memo is created with the Q&A.

### ➕ Create Memo
*   **Action:** Run command `Create Memo`
*   **Input:**
    *   Content: `Test note created from Raycast #test`
    *   Visibility: `Workspace`
*   **Result:** Check `List Memos` to see it appear immediately.

---

## 3. Verify Sync Service
If semantic search isn't finding results, check the sync status:

```powershell
# Force a full sync
curl -Method Post http://localhost:3001/sync

# Search directly via API to debug
curl -Method Post http://localhost:3001/search -Body '{"query": "vacation"}' -ContentType "application/json"
```
