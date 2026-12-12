import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";

import { GET as catalogo } from "../api/catalog.mjs";
import { GET as busca } from "../api/search.mjs";
import { GET as filme } from "../api/movie.mjs";
import { CACHE } from "../lib/tmdb.mjs";

const fetchOriginal = globalThis.fetch;
const chaveOriginal = process.env.TMDB_API_KEY;
let chamadas;

function requisicao(caminho) {
    return new Request(`http://localhost${caminho}`);
}

// Substitui o fetch global: registra as URLs chamadas e responde o que o
// teste mandar, sem rede e sem chave real.
function mockFetch(responder) {
    globalThis.fetch = async (url, opcoes) => {
        chamadas.push({ url: new URL(url), opcoes });
        return responder(url);
    };
}

function ok(dados = { results: [] }) {
    return () => Response.json(dados);
}

beforeEach(() => {
    chamadas = [];
    process.env.TMDB_API_KEY = "chave-de-teste";
});

afterEach(() => {
    globalThis.fetch = fetchOriginal;
    if (chaveOriginal === undefined) delete process.env.TMDB_API_KEY;
    else process.env.TMDB_API_KEY = chaveOriginal;
});

describe("validação de parâmetros", () => {
    test("catálogo rejeita tipo desconhecido sem chamar o TMDB", async () => {
        mockFetch(ok());
        const resposta = await catalogo(requisicao("/api/catalog?type=foo"));
        assert.equal(resposta.status, 400);
        assert.equal(chamadas.length, 0);
    });

    test("catálogo rejeita gênero inválido", async () => {
        mockFetch(ok());
        for (const genero of ["", "0", "-1", "abc", "28;DROP"]) {
            const resposta = await catalogo(requisicao(`/api/catalog?type=genre&genre=${genero}`));
            assert.equal(resposta.status, 400, `gênero ${genero}`);
        }
        assert.equal(chamadas.length, 0);
    });

    test("busca rejeita query vazia ou maior que 150 caracteres", async () => {
        mockFetch(ok());
        assert.equal((await busca(requisicao("/api/search"))).status, 400);
        assert.equal((await busca(requisicao("/api/search?query=%20%20"))).status, 400);
        assert.equal((await busca(requisicao(`/api/search?query=${"a".repeat(151)}`))).status, 400);
        assert.equal(chamadas.length, 0);
    });

    test("busca e gênero rejeitam página inválida", async () => {
        mockFetch(ok());
        for (const pagina of ["0", "-1", "abc", "1.5", "501", "9999"]) {
            assert.equal((await busca(requisicao(`/api/search?query=duna&page=${pagina}`))).status,
                400, `busca page=${pagina}`);
            assert.equal((await catalogo(requisicao(`/api/catalog?type=genre&genre=28&page=${pagina}`))).status,
                400, `gênero page=${pagina}`);
        }
        assert.equal(chamadas.length, 0);
    });

    test("filme rejeita id inválido", async () => {
        mockFetch(ok());
        for (const id of ["", "0", "-5", "abc", "1.5"]) {
            const resposta = await filme(requisicao(`/api/movie?id=${id}`));
            assert.equal(resposta.status, 400, `id ${id}`);
        }
        assert.equal(chamadas.length, 0);
    });
});

describe("chave ausente", () => {
    test("as três rotas respondem 503 com a mesma mensagem", async () => {
        delete process.env.TMDB_API_KEY;
        mockFetch(ok());
        const respostas = await Promise.all([
            catalogo(requisicao("/api/catalog?type=popular")),
            busca(requisicao("/api/search?query=duna")),
            filme(requisicao("/api/movie?id=693134"))
        ]);
        for (const resposta of respostas) {
            assert.equal(resposta.status, 503);
            assert.deepEqual(await resposta.json(), {
                error: "Serviço temporariamente indisponível."
            });
        }
        assert.equal(chamadas.length, 0);
    });
});

describe("sucesso e cache", () => {
    test("catálogo consulta o TMDB em pt-BR e devolve cache de catálogo", async () => {
        mockFetch(ok({ results: [{ id: 1 }] }));
        const resposta = await catalogo(requisicao("/api/catalog?type=upcoming"));
        assert.equal(resposta.status, 200);
        assert.equal(resposta.headers.get("cache-control"), CACHE.catalogo);
        assert.deepEqual(await resposta.json(), { results: [{ id: 1 }] });

        const { url } = chamadas[0];
        assert.equal(url.origin + url.pathname, "https://api.themoviedb.org/3/movie/upcoming");
        assert.equal(url.searchParams.get("language"), "pt-BR");
        assert.equal(url.searchParams.get("region"), "BR");
        assert.equal(url.searchParams.get("api_key"), "chave-de-teste");
    });

    test("lista de gêneros usa cache longo", async () => {
        mockFetch(ok({ genres: [] }));
        const resposta = await catalogo(requisicao("/api/catalog?type=genres"));
        assert.equal(resposta.headers.get("cache-control"), CACHE.generos);
    });

    test("gênero repassa with_genres ao discover", async () => {
        mockFetch(ok());
        await catalogo(requisicao("/api/catalog?type=genre&genre=28"));
        const { url } = chamadas[0];
        assert.equal(url.pathname, "/3/discover/movie");
        assert.equal(url.searchParams.get("with_genres"), "28");
        assert.equal(url.searchParams.get("page"), "1");
    });

    test("gênero repassa a página pedida", async () => {
        mockFetch(ok());
        await catalogo(requisicao("/api/catalog?type=genre&genre=28&page=3"));
        assert.equal(chamadas[0].url.searchParams.get("page"), "3");
    });

    test("gênero combina década, nota mínima e ordenação por nota", async () => {
        mockFetch(ok());
        await catalogo(requisicao("/api/catalog?type=genre&genre=27&decada=1990&nota=7&ordem=nota"));
        const { url } = chamadas[0];
        assert.equal(url.searchParams.get("with_genres"), "27");
        assert.equal(url.searchParams.get("primary_release_date.gte"), "1990-01-01");
        assert.equal(url.searchParams.get("primary_release_date.lte"), "1999-12-31");
        assert.equal(url.searchParams.get("vote_average.gte"), "7");
        assert.equal(url.searchParams.get("sort_by"), "vote_average.desc");
        // Piso de votos da ordenação por nota vence o da nota mínima.
        assert.equal(url.searchParams.get("vote_count.gte"), "200");
    });

    test("ordenação por lançamento só traz filme já lançado", async () => {
        mockFetch(ok());
        await catalogo(requisicao("/api/catalog?type=genre&genre=28&ordem=lancamento&decada=2020"));
        const { url } = chamadas[0];
        assert.equal(url.searchParams.get("sort_by"), "primary_release_date.desc");
        assert.equal(url.searchParams.get("primary_release_date.gte"), "2020-01-01");
        assert.ok(url.searchParams.get("primary_release_date.lte") <=
            new Date().toISOString().slice(0, 10));
    });

    test("filtros inválidos respondem 400 sem chamar o TMDB", async () => {
        mockFetch(ok());
        for (const filtro of ["ordem=aleatoria", "decada=1995", "decada=1800", "nota=5", "nota=9", "nota=abc"]) {
            const resposta = await catalogo(requisicao(`/api/catalog?type=genre&genre=28&${filtro}`));
            assert.equal(resposta.status, 400, filtro);
        }
        assert.equal(chamadas.length, 0);
    });

    test("busca apara espaços, repassa query e usa cache curto", async () => {
        mockFetch(ok());
        const resposta = await busca(requisicao("/api/search?query=%20duna%20"));
        assert.equal(resposta.status, 200);
        assert.equal(resposta.headers.get("cache-control"), CACHE.busca);
        assert.equal(chamadas[0].url.searchParams.get("query"), "duna");
        assert.equal(chamadas[0].url.searchParams.get("page"), "1");
    });

    test("busca repassa a página pedida", async () => {
        mockFetch(ok());
        await busca(requisicao("/api/search?query=duna&page=2"));
        assert.equal(chamadas[0].url.searchParams.get("page"), "2");
    });

    test("filme pede créditos/recomendações e usa cache de ficha", async () => {
        mockFetch(ok({ id: 693134, title: "Duna: Parte Dois" }));
        const resposta = await filme(requisicao("/api/movie?id=693134"));
        assert.equal(resposta.status, 200);
        assert.equal(resposta.headers.get("cache-control"), CACHE.filme);
        assert.equal(chamadas[0].url.pathname, "/3/movie/693134");
        assert.equal(chamadas[0].url.searchParams.get("include_video_language"), "pt-BR,en");
        assert.equal(
            chamadas[0].url.searchParams.get("append_to_response"),
            "credits,recommendations,similar,videos,watch/providers,release_dates"
        );
    });

    test("sinopse vazia em pt-BR é preenchida com a versão em inglês", async () => {
        mockFetch(url => {
            const idioma = new URL(url).searchParams.get("language");
            return Response.json(idioma === "en-US"
                ? { id: 1, title: "Obscure Film", overview: "An English overview." }
                : { id: 1, title: "Filme Obscuro", overview: "" });
        });
        const resposta = await filme(requisicao("/api/movie?id=1"));
        const dados = await resposta.json();
        assert.equal(resposta.status, 200);
        assert.equal(dados.title, "Filme Obscuro");
        assert.equal(dados.overview, "An English overview.");
        assert.equal(dados.sinopse_em_ingles, true);
        assert.equal(chamadas.length, 2);
        assert.equal(chamadas[1].url.searchParams.get("language"), "en-US");
    });

    test("com sinopse em pt-BR não há segunda consulta", async () => {
        mockFetch(ok({ id: 1, title: "Duna", overview: "Sinopse em português." }));
        const dados = await (await filme(requisicao("/api/movie?id=1"))).json();
        assert.equal(dados.overview, "Sinopse em português.");
        assert.equal(dados.sinopse_em_ingles, undefined);
        assert.equal(chamadas.length, 1);
    });

    test("falha do fallback não quebra a ficha", async () => {
        mockFetch(url => {
            const idioma = new URL(url).searchParams.get("language");
            return idioma === "en-US"
                ? new Response("erro", { status: 500 })
                : Response.json({ id: 1, title: "Filme Obscuro", overview: "" });
        });
        const resposta = await filme(requisicao("/api/movie?id=1"));
        const dados = await resposta.json();
        assert.equal(resposta.status, 200);
        assert.equal(dados.title, "Filme Obscuro");
        assert.equal(dados.overview, "");
    });
});

describe("erros do TMDB", () => {
    test("filme inexistente vira 404 com mensagem própria", async () => {
        mockFetch(() => Response.json({ status_message: "not found" }, { status: 404 }));
        const resposta = await filme(requisicao("/api/movie?id=999999999"));
        assert.equal(resposta.status, 404);
        assert.deepEqual(await resposta.json(), { error: "Filme não encontrado." });
    });

    test("429 vira 429 com Retry-After do TMDB", async () => {
        mockFetch(() => new Response("rate limited", {
            status: 429,
            headers: { "Retry-After": "17" }
        }));
        const resposta = await busca(requisicao("/api/search?query=duna"));
        assert.equal(resposta.status, 429);
        assert.equal(resposta.headers.get("retry-after"), "17");
        const corpo = await resposta.json();
        assert.match(corpo.error, /Muitas consultas/);
        assert.ok(!JSON.stringify(corpo).includes("chave-de-teste"));
    });

    test("429 sem Retry-After usa padrão de 60 segundos", async () => {
        mockFetch(() => new Response("rate limited", { status: 429 }));
        const resposta = await catalogo(requisicao("/api/catalog?type=popular"));
        assert.equal(resposta.status, 429);
        assert.equal(resposta.headers.get("retry-after"), "60");
    });

    test("erro 500 do TMDB vira 502 genérico, sem vazar a chave", async () => {
        mockFetch(() => Response.json({ status_message: "boom" }, { status: 500 }));
        const resposta = await catalogo(requisicao("/api/catalog?type=popular"));
        assert.equal(resposta.status, 502);
        const corpo = await resposta.json();
        assert.deepEqual(corpo, { error: "Não foi possível carregar o catálogo." });
    });

    test("falha de rede/timeout vira 502", async () => {
        mockFetch(() => { throw new Error("timeout"); });
        const resposta = await filme(requisicao("/api/movie?id=693134"));
        assert.equal(resposta.status, 502);
        assert.deepEqual(await resposta.json(), {
            error: "Não foi possível carregar o filme."
        });
    });

    test("resposta não-JSON do TMDB vira 502", async () => {
        mockFetch(() => new Response("<html>erro</html>", {
            status: 200,
            headers: { "Content-Type": "text/html" }
        }));
        const resposta = await busca(requisicao("/api/search?query=duna"));
        assert.equal(resposta.status, 502);
    });
});
