import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { classificacaoBR, escolherTrailer, provedoresBR } from "../js/detalhes.js";

describe("escolherTrailer", () => {
    test("prefere trailer oficial em português", () => {
        const trailer = escolherTrailer({ results: [
            { key: "teaserEn1", site: "YouTube", type: "Teaser", official: true, iso_639_1: "en" },
            { key: "trailerEn", site: "YouTube", type: "Trailer", official: true, iso_639_1: "en" },
            { key: "trailerPt", site: "YouTube", type: "Trailer", official: false, iso_639_1: "pt" },
            { key: "oficialPt", site: "YouTube", type: "Trailer", official: true, iso_639_1: "pt", name: "Trailer oficial" }
        ]});
        assert.equal(trailer.url, "https://www.youtube.com/watch?v=oficialPt");
        assert.equal(trailer.nome, "Trailer oficial");
    });

    test("sem trailer em português, usa o em inglês", () => {
        const trailer = escolherTrailer({ results: [
            { key: "abcDEF123", site: "YouTube", type: "Trailer", official: true, iso_639_1: "en" }
        ]});
        assert.equal(trailer.url, "https://www.youtube.com/watch?v=abcDEF123");
    });

    test("ignora outro site e chave inválida; sem vídeo, null", () => {
        assert.equal(escolherTrailer({ results: [
            { key: "abcDEF123", site: "Vimeo", type: "Trailer", official: true, iso_639_1: "pt" },
            { key: "../invasao", site: "YouTube", type: "Trailer", official: true, iso_639_1: "pt" }
        ]}), null);
        assert.equal(escolherTrailer({ results: [] }), null);
        assert.equal(escolherTrailer(undefined), null);
    });
});

describe("provedoresBR", () => {
    const resposta = { results: { BR: {
        link: "https://www.themoviedb.org/movie/693134/watch?locale=BR",
        flatrate: [
            { provider_id: 1899, provider_name: "Max", logo_path: "/max.jpg", display_priority: 5 },
            { provider_id: 8, provider_name: "Netflix", logo_path: "/netflix.jpg", display_priority: 1 },
            { provider_id: 8, provider_name: "Netflix", logo_path: "/netflix.jpg", display_priority: 1 }
        ],
        rent: [
            { provider_id: 2, provider_name: "Apple TV", logo_path: "invalido", display_priority: 3 }
        ],
        buy: []
    }}};

    test("agrupa, ordena por prioridade e não duplica provedor", () => {
        const { link, grupos } = provedoresBR(resposta);
        assert.match(link, /^https:\/\//);
        assert.deepEqual(grupos.map(grupo => grupo.rotulo), ["Streaming", "Aluguel"]);
        assert.deepEqual(grupos[0].provedores.map(p => p.nome), ["Netflix", "Max"]);
        assert.equal(grupos[1].provedores[0].logo_path, null);
    });

    test("sem Brasil ou sem provedores, grupos vazios", () => {
        assert.deepEqual(provedoresBR({ results: { US: { flatrate: [] } } }).grupos, []);
        assert.deepEqual(provedoresBR(undefined).grupos, []);
        assert.deepEqual(provedoresBR({ results: { BR: { link: "javascript:x" } } }),
            { link: "", grupos: [] });
    });
});

describe("classificacaoBR", () => {
    test("formata idade e Livre", () => {
        const com = certificacao => ({ results: [
            { iso_3166_1: "US", release_dates: [{ certification: "PG-13" }] },
            { iso_3166_1: "BR", release_dates: [{ certification: "" }, { certification: certificacao }] }
        ]});
        assert.equal(classificacaoBR(com("12")), "12 anos");
        assert.equal(classificacaoBR(com("L")), "Livre");
        assert.equal(classificacaoBR(com("18")), "18 anos");
    });

    test("sem classificação brasileira, null", () => {
        assert.equal(classificacaoBR({ results: [
            { iso_3166_1: "US", release_dates: [{ certification: "R" }] }
        ]}), null);
        assert.equal(classificacaoBR(undefined), null);
    });
});
