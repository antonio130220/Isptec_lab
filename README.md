# Biblioteca Académica ISPTEC

Arquivo digital multidisciplinar do ISPTEC. A aplicação lê o catálogo em `public/data/catalog_web.json` e serve cada original em `/docs/<id>.<ext>`.

## Arranque local

```bash
npm install && npm run dev
```

A aplicação fica disponível em `http://localhost:5173`. A página inicial (`Início`) apresenta as disciplinas por área e as provas recentes; o catálogo completo está em `Arquivo` (`#arquivo`). Os filtros ficam no endereço (ex.: `#arquivo?tipo=prova&ano=2025`).

## Produção

```bash
npm run build
npm run preview
```

## Catálogo e originais

- Catálogo: `public/data/catalog_web.json` (240 documentos)
- Originais: `public/docs/<id>.<ext>`

Os 240 ficheiros estão em `public/docs/`. Cada item do catálogo aponta para `/docs/<id>.<ext>`. O catálogo contém apenas material do ISPTEC e provas completas. As fotografias de provas completas foram incorporadas em PDF, sem reconstrução de texto.

- PDF: leitor integrado, com zoom e mudança de página.
- DOCX, DOC, PPT e PPTX: cartão institucional com metadados e botão **Descarregar ficheiro original**.

Cada documento tem um endereço próprio, que pode ser partilhado: `#doc=<id>` (ex.: `#doc=fis-041`). Abrir esse endereço continua a mostrar o documento, mesmo com a página inicial.

## Capas

As capas estão em `public/thumbs/<id>.webp`. Depois de acrescentar ou retirar documentos, gere-as de novo:

```bash
pip install pypdfium2 pillow
python scripts/gerar-capas.py
```

Os dados pessoais visíveis nas capas são tapados através de `REDACT`, nesse script. Isto não altera os PDFs originais.

As disciplinas estão agrupadas por área em `src/areas.js`; o desenho de cada uma está em `src/diagrams.js`.

## Publicação

O conteúdo de `dist/` é um site estático com caminhos relativos: pode ser publicado na raiz de um domínio ou numa subpasta (ex.: GitHub Pages).

## Testes

```bash
npm test
```
