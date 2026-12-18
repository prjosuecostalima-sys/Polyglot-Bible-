# Polyglot Bible Studio (web)

App para aprender línguas com a Bíblia: áudio + texto em grego, hebraico, latim, alemão, francês, espanhol e inglês,
com repetição, playlists e modo carro. Funciona no iPhone como app (Safari › Compartilhar › Adicionar à Tela de Início).

- Site: https://prjosuecostalima-sys.github.io/Polyglot-Bible-/
- Os **áudios** ficam guardados no próprio iPhone (importados uma vez do iCloud). Nada de áudio vai para o GitHub.
- **NIV** e **LXX** não ficam no site (direitos autorais): são importadas em Ajustes › Importar texto e ficam só no iPhone.
- Áudios por capítulo (LXX, alemão, francês…) são sincronizados no próprio aparelho: `align.js` acha o início de cada
  versículo pelas pausas do áudio e pelo tamanho de cada versículo. Em Gênesis 1–3 (grego) o erro médio é 0,7 s.

## Arquivos
- `index.html`, `style.css`, `app.js` — interface e player
- `books.js` — livros, abreviações e leitor de nomes de arquivos de áudio (usa também o nome da pasta)
- `align.js` — sincronização de versículos (versão Python em `tools/align.py`, com o teste `tools/test_gen.py`)
- `db.js` — armazenamento no aparelho (IndexedDB)
- `sw.js` — funcionamento sem internet
- `texts/` — textos de domínio público/licença livre e `index.json` (gerado por `tools/build_index.py`)

## Playlists de gramática
`playlists/` traz playlists que o app carrega sozinho (verbos por tempo e particípios). Os versículos foram escolhidos a partir da análise morfológica **MorphGNT** (https://github.com/morphgnt/sblgnt, licença CC BY-SA), sobre o texto **SBLGNT**.


## Hebraico
Texto hebraico (WLC) e morfologia das playlists de binyanim: Open Scriptures Hebrew Bible (morphhb), CC BY 4.0 — https://github.com/openscriptures/morphhb

Alinhamento grego/hebraico–inglês para destacar a tradução: Berean Standard Bible translation tables (domínio público), via github.com/bridgeconn/berean-build.
