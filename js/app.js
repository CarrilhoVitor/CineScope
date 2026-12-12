import { consultar } from "./api.js";
import { ano, nota, carregarImagem, estado, cards } from "./cards.js";
import {
    EVENTO_LISTA, definirEstado, exportarLista, importarLista, lerLista
} from "./favoritos.js";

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

// --- Minha lista -----------------------------------------------------------

const listaFilmes = document.querySelector("#lista-filmes");
const listaFiltros = document.querySelector("#lista-filtros");
const listaFeedback = document.querySelector("#lista-feedback");
let filtroLista = "todos";

const ROTULOS_FILTRO = {
    todos: "Todos",
    "quero-assistir": "Quero assistir",
    assistido: "Assistidos"
};

function mostrarFeedback(mensagem) {
    listaFeedback.textContent = mensagem;
    listaFeedback.hidden = !mensagem;
}

function renderizarMinhaLista() {
    const itens = lerLista();
    for (const botao of listaFiltros.querySelectorAll("button")) {
        const filtro = botao.dataset.filtro;
        const total = filtro === "todos"
            ? itens.length
            : itens.filter(item => item.estado === filtro).length;
        botao.textContent = `${ROTULOS_FILTRO[filtro]} (${total})`;
        botao.setAttribute("aria-pressed", String(filtro === filtroLista));
    }

    const visiveis = filtroLista === "todos"
        ? itens
        : itens.filter(item => item.estado === filtroLista);
    const vazio = itens.length
        ? "Nenhum filme neste filtro ainda."
        : "Sua lista está vazia. Toque no marcador de um filme para salvar em “quero assistir”.";
    cards(listaFilmes, visiveis, vazio, {
        aoRenderizar(embrulho, filme) {
            const alternar = document.createElement("button");
            alternar.type = "button";
            alternar.className = "lista-alternar";
            alternar.textContent = filme.estado === "assistido"
                ? "Voltar para quero assistir"
                : "Marcar como assistido";
            alternar.addEventListener("click", () => {
                definirEstado(filme, filme.estado === "assistido" ? "quero-assistir" : "assistido");
            });
            embrulho.append(alternar);
        }
    });
}

listaFiltros.addEventListener("click", event => {
    const botao = event.target.closest("button[data-filtro]");
    if (!botao) return;
    filtroLista = botao.dataset.filtro;
    renderizarMinhaLista();
});

// Qualquer salvar/remover (cards, ficha, importação) atualiza a seção.
window.addEventListener(EVENTO_LISTA, renderizarMinhaLista);
renderizarMinhaLista();

document.querySelector("#exportar-lista").addEventListener("click", () => {
    if (!lerLista().length) return mostrarFeedback("Nada para exportar: sua lista está vazia.");
    const blob = new Blob([exportarLista()], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "cinescope-minha-lista.json";
    link.click();
    URL.revokeObjectURL(link.href);
    mostrarFeedback("Backup exportado.");
});

const arquivoLista = document.querySelector("#arquivo-lista");
document.querySelector("#importar-lista").addEventListener("click", () => arquivoLista.click());
arquivoLista.addEventListener("change", async () => {
    const arquivo = arquivoLista.files[0];
    arquivoLista.value = "";
    if (!arquivo) return;
    try {
        const { importados, jaEstavam } = importarLista(await arquivo.text());
        mostrarFeedback(importados
            ? `${importados} filme(s) importado(s)${jaEstavam ? `, ${jaEstavam} já estava(m) na lista` : ""}.`
            : "Nenhum filme novo: todos já estavam na sua lista.");
    } catch (erro) {
        mostrarFeedback(erro.message);
    }
});
