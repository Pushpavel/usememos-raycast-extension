$Token = "eyJhbGciOiJIUzI1NiIsImtpZCI6InYxIiwidHlwIjoiSldUIn0.eyJuYW1lIjoiUHVzaHBhdmVsIiwiaXNzIjoibWVtb3MiLCJzdWIiOiIxIiwiYXVkIjpbInVzZXIuYWNjZXNzLXRva2VuIl0sImlhdCI6MTc2NzczNjc0MH0.Qplle5Nz2JpO8sPciFOy6Ga2zeh_Ox-FJT2Q86ZwOQo"
$BaseUrl = "http://localhost:5230/api/v1"

function New-Memo {
    param (
        [string]$Content,
        [string]$Visibility,
        [string]$Description
    )

    $Body = @{
        content = $Content
        visibility = $Visibility
    } | ConvertTo-Json

    try {
        $Response = Invoke-RestMethod -Uri "$BaseUrl/memos" `
            -Method Post `
            -Headers @{ "Authorization" = "Bearer $Token"; "Content-Type" = "application/json" } `
            -Body $Body
        
        Write-Host "✅ Created: $Description"
    } catch {
        Write-Host "❌ Failed to create $Description"
        Write-Host $_.Exception.Message
    }
}

# 1. Project Sync Meeting
New-Memo -Description "Work Meeting Note" -Visibility "WORKSPACE" -Content @"
# Weekly Sync - Project Velvet

**Date:** $(Get-Date -Format "yyyy-MM-dd")

**Updates:**
- Frontend team finished the React migration
- Backend API latency reduced by 40%
- @Sarah to handle documentation

#work #meeting #velvet
"@

# 2. Python Code Snippet
New-Memo -Description "Python Snippet" -Visibility "PRIVATE" -Content @"
Useful Python script for data processing:

\`\`\`python
import pandas as pd

def process_data(file_path):
    df = pd.read_csv(file_path)
    return df.dropna()
\`\`\`

#dev #python #snippets
"@

# 3. Grocery List
New-Memo -Description "Grocery List" -Visibility "PRIVATE" -Content @"
🛒 **Grocery List**

- [ ] Milk (Oat)
- [ ] Eggs
- [ ] Avocados
- [ ] Sourdough bread
- [ ] Coffee beans

#personal #shopping
"@

# 4. Book Idea
New-Memo -Description "Book Idea" -Visibility "PRIVATE" -Content @"
🧠 **Sci-Fi Book Concept**

| Character | Role | Trait |
|-----------|------|-------|
| Kael      | Hero | Technopath |
| Lyra      | Rogue|Time-jumper|

Theme: Digital consciousness vs organic memory.

#ideas #writing #scifi
"@

# 5. Travel Plans
New-Memo -Description "Travel Plans" -Visibility "PUBLIC" -Content @"
✈️ **Japan Trip Itinerary**

- **Tokyo**: Shibuya crossing, Meiji Shrine
- **Kyoto**: Fushimi Inari, Kinkaku-ji
- **Osaka**: Dotonbori food tour

Budget: $3000

#travel #japan #planning
"@
