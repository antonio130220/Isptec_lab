# Biblioteca Académica ISPTEC

Arquivo digital multidisciplinar do ISPTEC. A aplicação lê o catálogo em `public/data/catalog_web.json` e serve cada original em `/docs/<id>.<ext>`.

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

## Catálogo e originais

- Catálogo: `public/data/catalog_web.json` (236 documentos)
- Originais: `public/docs/<id>.<ext>`

Os 236 ficheiros originais estão em `public/docs/`. Cada item do catálogo aponta para `/docs/<id>.<ext>` com a extensão original (PDF, JPEG, DOCX, DOC, PPTX ou HEIC). Os originais não são reconstruídos.

- PDF: leitor integrado, com zoom e mudança de página.
- JPEG: fotografia mostrada no visualizador, com zoom e descarga.
- DOCX, DOC, PPTX e HEIC: cartão institucional com metadados e botão **Descarregar ficheiro original**.

Cada documento tem um endereço próprio, que pode ser partilhado: `#doc=<id>` (ex.: `#doc=fis-041`). Abrir esse endereço continua a mostrar o documento, mesmo com a página inicial.

## Publicação

O conteúdo de `dist/` é um site estático com caminhos relativos: pode ser publicado na raiz de um domínio ou numa subpasta (ex.: GitHub Pages).

## Testes

```bash
npm test
```
