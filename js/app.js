import { consultar } from "./api.js";
import { ano, nota, carregarImagem, estado, cards } from "./cards.js";

const busca = document.querySelector("#search-form input");
const buscaSecao = document.querySelector("#search-results");
const listaGeneros = document.querySelector("#genre-list");
const filmesGenero = document.querySelector("#genre-movies");
let buscaAtual;
let generoAtual;
let vitrineIniciada = false;

function destaque(filmes) {
    const filme = filmes.find(item => item.backdrop_path && item.overview);
    if (!filme) return;
    carregarImagem(document.querySelector("#backdrop"), filme.backdrop_path, "w1280");
    document.querySelector("#hero-title").textContent = filme.title;
    document.querySelector("#overview").textContent = filme.overview;
    const meta = document.querySelector("#hero-meta");
    meta.textContent = [ano(filme), nota(filme)].filter(Boolean).join(" · ");
    meta.hidden = false;
    const link = document.querySelector("#hero-link");
    link.textContent = "Ver detalhes";
    link.href = `./filme.html?id=${encodeURIComponent(filme.id)}`;
}

async function carregarLista(tipo) {
    const container = document.getElementById(tipo);
    estado(container, "Carregando filmes…");
    try {
        const { results } = await consultar("catalog", { type: tipo });
        cards(container, results.slice(0, 6));
        if (tipo === "trending") destaque(results);
    } catch (erro) {
        estado(container, erro.message, () => carregarLista(tipo));
    }
}

async function selecionarGenero(botao, id) {
    generoAtual?.abort();
    const controller = new AbortController();
    generoAtual = controller;
    for (const item of listaGeneros.querySelectorAll("button")) {
        item.setAttribute("aria-pressed", String(item === botao));
    }
    estado(filmesGenero, "Carregando filmes…");
    try {
        const { results } = await consultar("catalog", { type: "genre", genre: id }, controller.signal);
        if (!controller.signal.aborted) cards(filmesGenero, results);
    } catch (erro) {
        if (!controller.signal.aborted) estado(filmesGenero, erro.message, () => selecionarGenero(botao, id));
    }
}

async function carregarGeneros() {
    estado(listaGeneros, "Carregando gêneros…");
    try {
        const { genres } = await consultar("catalog", { type: "genres" });
        if (!genres.length) return estado(listaGeneros, "Nenhum gênero disponível.");
        listaGeneros.replaceChildren();
        for (const genero of genres) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.textContent = genero.name;
            botao.setAttribute("aria-pressed", "false");
            botao.addEventListener("click", () => selecionarGenero(botao, genero.id));
            listaGeneros.append(botao);
        }
        selecionarGenero(listaGeneros.firstElementChild, genres[0].id);
    } catch (erro) {
        estado(listaGeneros, erro.message, carregarGeneros);
    }
}

async function atualizarPagina(moverFoco = false) {
    buscaAtual?.abort();
    const nome = new URL(location.href).searchParams.get("q")?.trim().slice(0, 150) || "";
    busca.value = nome;
    document.querySelector("#discovery").hidden = Boolean(nome);
    buscaSecao.hidden = !nome;
    if (!nome) {
        if (!vitrineIniciada) {
            vitrineIniciada = true;
            ["trending", "popular", "top_rated", "upcoming"].forEach(carregarLista);
        }
        return;
    }

    const controller = new AbortController();
    buscaAtual = controller;
    const titulo = buscaSecao.querySelector("h1");
    const resultados = buscaSecao.querySelector(".grid");
    titulo.textContent = `Resultados para “${nome}”`;
    if (moverFoco) titulo.focus();
    estado(resultados, "Buscando filmes…");

    try {
        const { results } = await consultar("search", { query: nome }, controller.signal);
        if (!controller.signal.aborted) cards(resultados, results, "Nenhum filme encontrado.");
    } catch (erro) {
        if (!controller.signal.aborted) estado(resultados, erro.message, () => atualizarPagina());
    }
}

busca.form.addEventListener("submit", event => {
    event.preventDefault();
    const url = new URL(location.href);
    const nome = busca.value.trim();
    if (nome) url.searchParams.set("q", nome);
    else url.searchParams.delete("q");
    url.hash = "";
    history.pushState(null, "", url);
    atualizarPagina(true);
});

window.addEventListener("popstate", () => atualizarPagina());
atualizarPagina();
carregarGeneros();
