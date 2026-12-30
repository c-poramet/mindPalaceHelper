# Mind Palace Helper
Static app for the method of loci. Open `index.html`; run tests at `tests.html` or `node -e "require('./core.js');require('./tests.js')"`.

## GitHub Pages
1. Create a repository and upload these files to its root (or a subfolder).
2. Settings → Pages → Deploy from a branch → `main`, `/ (root)` → Save.
3. Open the URL shown (add the subfolder name if you used one).

Data is stored in your browser's localStorage (schema version 1). Export regularly.
Walks support colored tags, saved with card assignments in JSON backups. CSV and TXT exports contain card text only.
Compression tokens use readable labels such as `[TK001]`. Use **Generate test data** to add synthetic cards; it generates phone numbers and numeric codes together by default, with a colored tag per type. Add more presets or custom patterns using `#` (digit), `A` (uppercase), `a` (lowercase), and `*` (alphanumeric). The phone and email presets use test-safe ranges/domains.
The compression is a greedy estimate. Load figures are not proof of better memory.
