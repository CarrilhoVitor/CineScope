import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { imagemTmdb } from "../js/api.js";
import { ano, nota } from "../js/cards.js";

describe("ano", () => {
    test("extrai o ano da data de lançamento", () => {
        assert.equal(ano({ release_date: "2024-02-27" }), "2024");
    });

    test("filme sem data não tem ano", () => {
        assert.equal(ano({}), undefined);
        assert.equal(ano({ release_date: "" }), "");
    });
});

describe("nota", () => {
    test("converte a nota de 0–10 para 0–5 com vírgula decimal", () => {
        assert.equal(nota({ vote_count: 100, vote_average: 8.4 }), "4,2/5");
        assert.equal(nota({ vote_count: 1, vote_average: 10 }), "5,0/5");
        assert.equal(nota({ vote_count: 7, vote_average: 0 }), "0,0/5");
    });

    test("filme sem votos é \"Sem avaliação\"", () => {
        assert.equal(nota({ vote_count: 0, vote_average: 0 }), "Sem avaliação");
        assert.equal(nota({}), "Sem avaliação");
    });
});

describe("imagemTmdb", () => {
    test("monta a URL da imagem no tamanho pedido", () => {
        assert.equal(
            imagemTmdb("/abc123.jpg", "w342"),
            "https://image.tmdb.org/t/p/w342/abc123.jpg"
        );
    });

    test("rejeita caminho ausente ou fora do padrão do TMDB", () => {
        for (const caminho of [null, undefined, "", "abc.jpg", "/../segredo", "//evil.com/x.jpg", "/a b.jpg"]) {
            assert.equal(imagemTmdb(caminho, "w342"), "", String(caminho));
        }
    });
});
