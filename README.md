# LikhDenge

Convert PDFs or typed text into handwritten notes. Node.js backend + static frontend.

## Run
    npm install
    npm start        # http://localhost:3000

## Structure
    server.js            Express server: POST /api/extract (PDF -> text), GET /api/health
    public/index.html    Page markup
    public/css/styles.css, ui.css   Page rendering styles, then the yellow/white interface
    public/js/ui.js      Tool tabs
    public/js/app.js     Layout, editing, export, drafts
    public/fonts/        LikhDengeHand*.ttf (handwriting font and 4 hand-drawn variants, built by tools/make_font.py)
    tools/make_font.py   Edit the glyph strokes here, then run: python tools/make_font.py

## Notes
- If the backend is not reachable, the frontend reads PDFs in the browser instead.
- Fonts and the export libraries load from Google Fonts and cdnjs, so the browser needs internet.
- Scanned PDFs (images only) have no text layer and need OCR first.
- Env vars: `PORT` (default 3000), `MAX_UPLOAD_MB` (default 25).

## Handwriting engines
- **Realistic glyphs (any font)**: every letter is drawn separately with its own warp, slant, height, pen pressure and ink density.
- **My handwriting (from my scan)**: sidebar > "My handwriting". Download the template PDF, print it at 100%, write each character in its box, photograph or scan each page flat and upright (all four black squares visible), and upload page 1 and page 2. Your own letters are cut out and used. "Save glyphs" / "Load glyphs" move them between browsers.
- **Plain text**: fastest, one font shape per letter.
