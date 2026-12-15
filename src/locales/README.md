# Community Translations (`src/locales/`)

VozzBook Suite uses decoupled JSON dictionaries so contributors can add new languages easily via a GitHub Pull Request.

## How to add a new language

1. Copy [`en.json`](en.json) to `<iso-code>.json` (for example `fr.json`, `pt.json`, `de.json`).
2. Translate all string values while keeping keys and `{{variable}}` placeholders intact.
3. Register your language in [`index.ts`](index.ts) under `AVAILABLE_LOCALES`.
4. Run `npm run typecheck` and `npm test` (the test suite automatically checks 100% key parity across every registered locale).
