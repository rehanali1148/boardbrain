# AKU-EB model papers → `src/lib/akuebPapers.ts`

Source: AKU-EB's free Learning Materials (examinationboard.aku.edu), kept on the BoardBrain server in
`~/ustad_ai/akueb/<SUBJ>/` (PDFs) and `~/ustad_ai/akueb/text/` (text). Papers are stamped "for Teaching & Learning Only".

1. `clean.py <paper.txt> <out.clean>` – one line per question from the extracted text.
2. `akspec.py` – the hand-made part: worked-out answers (AKU-EB publishes no key; `-` = left out as unclear),
   topic of each question (from the syllabus MCQ counts), fixes for questions the text extraction garbles,
   and which questions need their diagram.
3. `crop.py` (run on the server, needs PyMuPDF) – crops every question out of the PDF; the diagram ones are
   copied (grey, 32 colours) to `public/akueb/<paper>/<q>.png`.
4. `python gen.py ../../src/lib/akuebPapers.ts` – expects the `.clean` files in `./akt/`.

`tests/akueb.test.ts` checks the result (complete options, real topics, diagram files, boards never mix,
solver never contradicts an answer).
