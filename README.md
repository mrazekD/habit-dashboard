# Dashboard zvyků

Osobní PWA pro evidenci zvyků a zlozvyků. MVP: dlaždice Cvičení (ano/ne denně) s volitelným počtem opakování.

## Příkazy

- `npm run dev` – vývojový server
- `npm test` – testy (statistiky, úložiště)
- `npm run build` a `npm run preview` – produkční build s PWA (offline, instalace)

## Architektura

- `src/domain` – typy a čisté funkce (série, součty, progres), bez závislosti na prohlížeči.
- `src/data/repository.ts` – rozhraní úložiště. Lokálně `DexieRepository` (IndexedDB); serverovou databázi stačí přidat jako další implementaci.
- Záznamy se nemažou, jen se označí `deletedAt`. Export JSON nese `schemaVersion`.
