# CineScope

Catálogo de filmes em português brasileiro. Explore o destaque da semana, os títulos populares e mais bem avaliados, os próximos lançamentos no Brasil e as listas por gênero. Pesquise por título e abra a ficha de cada filme para ver sinopse, nota, classificação indicativa, trailer, onde assistir no Brasil (streaming, aluguel e compra), elenco e recomendações. Salve filmes em **Minha lista** ("quero assistir" ou "assistido") pelo marcador nos cards ou pelos botões na ficha — a lista fica só neste navegador, sem conta, com exportação/importação de backup em JSON para levar para outro aparelho.

## Rodar localmente

1. Na Vercel, cadastre `TMDB_API_KEY` no ambiente **Development**. Use a chave da API v3 do TMDB.
2. No projeto já vinculado, execute `vercel env pull .env.local` se precisar atualizar a variável local.
3. Execute `vercel dev` e abra [http://localhost:3000](http://localhost:3000).

O servidor local da Vercel atende as páginas e as rotas `/api/*`. Para publicar na Vercel, configure a mesma variável no ambiente de destino, como **Preview** ou **Production**.

## Organização

- `index.html` e `js/app.js` cuidam da descoberta, da busca por nome e do filtro por gênero. A consulta fica no parâmetro `q` da URL.
- `filme.html` e `js/filme.js` usam o parâmetro `id` para abrir a ficha do filme. As estrelas exibem a nota do TMDB convertida de 0–10 para 0–5.
- `js/api.js` concentra as requisições do navegador. `js/cards.js` compartilha os cards e estados da interface entre as duas páginas.
- `js/favoritos.js` cuida da Minha lista no `localStorage` (chave `cinescope:minha-lista:v1`), com validação dos dados salvos e backup em JSON. `js/detalhes.js` extrai trailer, provedores do Brasil e classificação indicativa da resposta do TMDB.
- `api/catalog.mjs`, `api/search.mjs` e `api/movie.mjs` são as rotas do servidor. Elas validam os parâmetros e delegam a consulta ao `lib/tmdb.mjs`, que concentra a credencial (variável de ambiente), o timeout, o cache por rota e a tradução de erros do TMDB (incluindo `429` com `Retry-After`).
- `vercel.json` define os headers de segurança (CSP, `nosniff`, `Referrer-Policy` etc.).
- `manifest.json` + `icon.svg`/`icon-maskable.svg` tornam o CineScope instalável (Adicionar à Tela de Início no iPhone, em tela cheia e com o tema escuro). Não há service worker: o catálogo continua sempre online e atualizado.

## Testes

```sh
npm test
```

Usa o test runner nativo do Node 20+ (`node --test`), sem dependências, sem rede e sem chave real: os testes em `test/` mockam o `fetch` e cobrem validação, cache, erros das rotas e os helpers do front. O GitHub Actions roda a mesma suíte em todo push e pull request.

## Créditos

Dados e imagens do [TMDB](https://www.themoviedb.org). Este produto utiliza a API do TMDB, mas não é endossado nem certificado pelo TMDB.

Logotipo do TMDB por Travis Bell, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Tmdb.new.logo.svg), sob [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
