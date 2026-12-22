# Prompt for ChatGPT in Chrome — event card fields

```text
Use only DreamXtechnology Zoho CRM, organization 952439464. In Event Summaries (API name Event_Summaries), add these optional fields without deleting or renaming existing fields:

1. Banner Image — File Upload, one file. JPEG, PNG or WebP; maximum 5 MB if the UI supports those restrictions. The backend will validate and compress it.
2. Categories — Multi-Select Picklist, with exactly:
   Industry Events
   Construction & Infrastructure
   Federal Contracting
3. Card Title — Single Line, optional short heading displayed over the banner.
4. Card Subtitle — Single Line, optional short summary displayed over the banner.

Keep the existing Category picklist unchanged for compatibility. Keep Name as the full event/page title.

Verify the actual API names in Zoho API Names and report all four. Expected names are Banner_Image, Categories, Card_Title and Card_Subtitle, but report the actual values instead of guessing.

In the existing test summary, upload a landscape banner I supply, select the appropriate categories and fill the short card heading/subtitle. Leave its Publication Status unchanged until the developer confirms support is deployed. Do not trigger publication or any emails yet.

Do not change the existing publishing webhook or newsletter Leads configuration. Do not purchase or start any paid plan.
```
