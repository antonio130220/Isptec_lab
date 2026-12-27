# Biblioteca Académica ISPTEC — Repositório de Física

Arquivo digital Stage 3 v2 do piloto de Física e Mecânica do ISPTEC. A aplicação lê o catálogo em `public/data/catalog_web.json` e serve cada PDF original em `/docs/<id>.pdf`.

## Arranque local

```bash
npm install && npm run dev
```

A aplicação fica disponível em `http://localhost:5173`. A página inicial (`Início`) apresenta as estantes por disciplina e as provas recentes; o catálogo completo está em `Arquivo Completo` (`#arquivo`).

## Produção

```bash
npm run build
npm run preview
```

## Catálogo e PDFs

- Catálogo: `public/data/catalog_web.json` (54 documentos)
- PDFs originais: `public/docs/<id>.pdf`

Os 54 PDFs já estão incluídos em `public/docs/`. Cada item do catálogo aponta para `/docs/<id>.pdf`.

Cada documento tem um endereço próprio, que pode ser partilhado: `#doc=<id>` (ex.: `#doc=fis-041`). Abrir esse endereço continua a mostrar o PDF, mesmo com a nova página inicial.

## Publicação

O conteúdo de `dist/` é um site estático com caminhos relativos: pode ser publicado na raiz de um domínio ou numa subpasta (ex.: GitHub Pages).

## Testes

```bash
npm test
```
