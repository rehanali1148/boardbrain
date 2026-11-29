# Textbook RAG data

The AI Guru's textbook passages come from the OCR index on the BoardBrain server
(`~/ustad_ai/textbooks/textbook_index.db`, built by `~/ustad_ai/ocr_textbooks.py`).

1. On the server: `python3 export_textbooks.py > textbook_chunks.json` (run from `~/ustad_ai`).
2. Copy `textbook_chunks.json` to this machine (never commit it: it is the books' full text).
3. `node build_textbooks.js textbook_chunks.json ../../src/lib/textbookData.enc.ts <keyfile>`
   - `<keyfile>` holds the base64 AES key; it is created on the first run. Keep it outside the repo.
   - The same key must be set in Vercel as `BB_TEXTBOOK_KEY`; without it the textbook passages are simply off.

The text is encrypted because this repository is public.
