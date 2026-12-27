# Biblioteca Académica ISPTEC — Repositório de Física

Arquivo digital Stage 3 v2 do piloto de Física e Mecânica do ISPTEC. A aplicação lê o catálogo em `public/data/catalog_web.json` e serve cada PDF original em `/docs/<id>.pdf`.

## Arranque local

```bash
npm install && npm run dev
```

A aplicação fica disponível em `http://localhost:5173`.

## Produção

```bash
npm run build
npm run preview
```

## Catálogo e PDFs

- Catálogo: `public/data/catalog_web.json` (54 documentos)
- PDFs originais: `public/docs/<id>.pdf`

Coloque os 54 PDFs em `public/docs/` antes de correr a aplicação. Cada item do catálogo aponta para `/docs/<id>.pdf`.

## Testes

```bash
npm test
```
