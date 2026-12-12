import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
    CHAVE_LISTA, alternarLista, definirEstado, estadoDoFilme,
    exportarLista, importarLista, lerLista, normalizarItem
} from "../js/favoritos.js";

function armazenamentoFake() {
    const dados = new Map();
    return {
        getItem: chave => dados.get(chave) ?? null,
        setItem: (chave, valor) => dados.set(chave, valor),
        dados
    };
}

const duna = {
    id: 693134, title: "Duna: Parte Dois", poster_path: "/duna.jpg",
    release_date: "2024-02-27", vote_average: 8.145, vote_count: 9227
};
const pobrezas = {
    id: 792307, title: "Pobres Criaturas", poster_path: "/pobres.jpg",
    release_date: "2023-12-07", vote_average: 7.7, vote_count: 5000
};

describe("minha lista", () => {
    test("salvar, trocar de estado e remover", () => {
        const store = armazenamentoFake();
        assert.equal(estadoDoFilme(duna.id, store), undefined);

        definirEstado(duna, "quero-assistir", store);
        assert.equal(estadoDoFilme(duna.id, store), "quero-assistir");

        definirEstado(duna, "assistido", store);
        assert.equal(estadoDoFilme(duna.id, store), "assistido");
        assert.equal(lerLista(store).length, 1);

        definirEstado(duna, null, store);
        assert.equal(estadoDoFilme(duna.id, store), undefined);
        assert.deepEqual(lerLista(store), []);
    });

    test("guardar só o necessário para o card, sem duplicar", () => {
        const store = armazenamentoFake();
        definirEstado({ ...duna, overview: "sinopse longa", credits: {} }, "quero-assistir", store);
        definirEstado(duna, "assistido", store);
        const [item] = lerLista(store);
        assert.equal(lerLista(store).length, 1);
        assert.deepEqual(Object.keys(item).sort(), [
            "adicionadoEm", "estado", "id", "poster_path",
            "release_date", "title", "vote_average", "vote_count"
        ]);
    });

    test("alternarLista entra como quero assistir e depois sai", () => {
        const store = armazenamentoFake();
        assert.equal(alternarLista(duna, store), "quero-assistir");
        assert.equal(alternarLista(duna, store), undefined);
        assert.deepEqual(lerLista(store), []);
    });

    test("mais recentes primeiro", () => {
        const store = armazenamentoFake();
        definirEstado(duna, "quero-assistir", store);
        definirEstado(pobrezas, "quero-assistir", store);
        assert.deepEqual(lerLista(store).map(item => item.id), [pobrezas.id, duna.id]);
    });
});

describe("dados corrompidos não quebram a página", () => {
    test("JSON inválido e formatos inesperados viram lista vazia", () => {
        const store = armazenamentoFake();
        for (const lixo of ["{quebrado", "42", "\"texto\"", "{\"foo\":1}", "null"]) {
            store.setItem(CHAVE_LISTA, lixo);
            assert.deepEqual(lerLista(store), [], lixo);
        }
    });

    test("itens inválidos são descartados, válidos ficam", () => {
        const store = armazenamentoFake();
        store.setItem(CHAVE_LISTA, JSON.stringify([
            duna,
            { id: "abc", title: "Sem id" },
            { id: 5 },
            null,
            { ...pobrezas, poster_path: "javascript:alert(1)", estado: "inventado" },
            duna
        ]));
        const itens = lerLista(store);
        assert.deepEqual(itens.map(item => item.id).sort(), [duna.id, pobrezas.id].sort());
        const pobre = itens.find(item => item.id === pobrezas.id);
        assert.equal(pobre.poster_path, null);
        assert.equal(pobre.estado, "quero-assistir");
    });

    test("storage que lança erro não derruba leitura nem escrita", () => {
        const quebrado = {
            getItem() { throw new Error("negado"); },
            setItem() { throw new Error("sem espaço"); }
        };
        assert.deepEqual(lerLista(quebrado), []);
        assert.doesNotThrow(() => definirEstado(duna, "quero-assistir", quebrado));
    });

    test("normalizarItem rejeita filme sem id ou título", () => {
        assert.equal(normalizarItem(null), null);
        assert.equal(normalizarItem({ title: "X" }), null);
        assert.equal(normalizarItem({ id: 1, title: "  " }), null);
        assert.equal(normalizarItem({ id: -1, title: "X" }), null);
    });
});

describe("backup", () => {
    test("exportar e importar em outro navegador restaura a lista", () => {
        const origem = armazenamentoFake();
        definirEstado(duna, "assistido", origem);
        definirEstado(pobrezas, "quero-assistir", origem);

        const destino = armazenamentoFake();
        const resultado = importarLista(exportarLista(origem), destino);
        assert.deepEqual(resultado, { importados: 2, jaEstavam: 0 });
        assert.equal(estadoDoFilme(duna.id, destino), "assistido");
        assert.equal(estadoDoFilme(pobrezas.id, destino), "quero-assistir");
    });

    test("importar de novo não duplica nem sobrescreve o estado atual", () => {
        const store = armazenamentoFake();
        definirEstado(duna, "assistido", store);
        const backup = JSON.stringify({
            app: "cinescope", versao: 1,
            filmes: [{ ...duna, estado: "quero-assistir" }, pobrezas]
        });
        const resultado = importarLista(backup, store);
        assert.deepEqual(resultado, { importados: 1, jaEstavam: 1 });
        assert.equal(lerLista(store).length, 2);
        assert.equal(estadoDoFilme(duna.id, store), "assistido");
    });

    test("arquivo inválido lança erro amigável", () => {
        const store = armazenamentoFake();
        assert.throws(() => importarLista("não é json", store), /backup do CineScope/);
        assert.throws(() => importarLista("{\"foo\":[]}", store), /backup do CineScope/);
    });
});
