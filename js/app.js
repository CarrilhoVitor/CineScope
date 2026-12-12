import { consultar } from "./api.js";
import { ano, nota, carregarImagem, estado, cards, adicionarCards, skeleton } from "./cards.js";
import {
    EVENTO_LISTA, definirEstado, exportarLista, importarLista, lerLista
} from "./favoritos.js";

const busca = document.querySelector("#search-form input");
const buscaSecao = document.querySelector("#search-results");
const buscaGrade = buscaSecao.querySelector(".grid");
const buscaContagem = document.querySelector("#search-count");
const buscaFeedback = document.querySelector("#search-feedback");
const buscaMais = document.querySelector("#search-more");
const listaGeneros = document.querySelector("#genre-list");
const filmesGenero = document.querySelector("#genre-movies");
const generoFeedback = document.querySelector("#genre-feedback");
const filtroOrdem = document.querySelector("#filtro-ordem");
const filtroDecada = document.querySelector("#filtro-decada");
const filtroNota = document.querySelector("#filtro-nota");
const filtroLimpar = document.querySelector("#filtro-limpar");
const generoMais = document.querySelector("#genre-more");
let buscaAtual;
let generoAtual;
let vitrineIniciada = false;
let generosCarregados = [];

// Estado de paginação de cada lista: página atual, total e ids já exibidos
// (o TMDB pode repetir filme entre páginas quando a popularidade muda).
function novaPaginacao() {
    return { pagina: 0, totalPaginas: 0, ids: new Set(), carregando: false };
}
let paginacaoBusca = novaPaginacao();
let paginacaoGenero = novaPaginacao();
let generoSelecionado = null;

function semDuplicados(filmes, paginacao) {
    return filmes.filter(filme =>
        !paginacao.ids.has(filme.id) && paginacao.ids.add(filme.id));
}

function atualizarBotaoMais(botao, paginacao) {
    botao.hidden = paginacao.pagina >= paginacao.totalPaginas;
    botao.disabled = paginacao.carregando;
    botao.textContent = paginacao.carregando ? "Carregando…" : "Carregar mais";
}

function mostrarFeedback(elemento, mensagem) {
    elemento.textContent = mensagem || "";
    elemento.hidden = !mensagem;
}

function destaque(filmes) {
    const filme = filmes.find(item => item.backdrop_path && item.overview);
    if (!filme) return;
    carregarImagem(document.querySelector("#backdrop"), filme.backdrop_path, "w1280",
        { larguras: [780, 1280], sizes: "100vw" });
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
    skeleton(container);
    try {
        const { results } = await consultar("catalog", { type: tipo });
        cards(container, results.slice(0, 6));
        if (tipo === "trending") destaque(results);
    } catch (erro) {
        estado(container, erro.message, () => carregarLista(tipo));
    }
}

function filtrosAtuais() {
    return { ordem: filtroOrdem.value, decada: filtroDecada.value, nota: filtroNota.value };
}

function temFiltroAtivo(filtros = filtrosAtuais()) {
    return filtros.ordem !== "popularidade" || Boolean(filtros.decada) || Boolean(filtros.nota);
}

function atualizarBotaoLimpar() {
    filtroLimpar.hidden = !temFiltroAtivo();
}

function filtrosDaUrl() {
    const params = new URL(location.href).searchParams;
    const valido = (select, valor) =>
        [...select.options].some(opcao => opcao.value === valor) ? valor : select.options[0].value;
    return {
        ordem: valido(filtroOrdem, params.get("ordem") || "popularidade"),
        decada: valido(filtroDecada, params.get("decada") || ""),
        nota: valido(filtroNota, params.get("nota") || "")
    };
}

function aplicarFiltros(filtros) {
    filtroOrdem.value = filtros.ordem;
    filtroDecada.value = filtros.decada;
    filtroNota.value = filtros.nota;
    atualizarBotaoLimpar();
}

async function buscarPaginaGenero(pagina, controller) {
    const filtros = filtrosAtuais();
    const params = { type: "genre", genre: generoSelecionado, page: pagina };
    if (filtros.ordem !== "popularidade") params.ordem = filtros.ordem;
    if (filtros.decada) params.decada = filtros.decada;
    if (filtros.nota) params.nota = filtros.nota;
    const dados = await consultar("catalog", params, controller.signal);
    if (controller.signal.aborted) return null;
    paginacaoGenero.pagina = dados.page || pagina;
    paginacaoGenero.totalPaginas = dados.total_pages || paginacaoGenero.pagina;
    return semDuplicados(dados.results || [], paginacaoGenero);
}

async function selecionarGenero(botao, id, atualizarUrl = true) {
    generoAtual?.abort();
    const controller = new AbortController();
    generoAtual = controller;
    generoSelecionado = id;
    paginacaoGenero = novaPaginacao();
    for (const item of listaGeneros.querySelectorAll("button")) {
        item.setAttribute("aria-pressed", String(item === botao));
    }
    if (atualizarUrl) {
        const url = new URL(location.href);
        const filtros = filtrosAtuais();
        url.searchParams.set("genero", id);
        for (const [chave, valor] of Object.entries(filtros)) {
            if (valor && valor !== "popularidade") url.searchParams.set(chave, valor);
            else url.searchParams.delete(chave);
        }
        history.pushState(null, "", url);
    }
    mostrarFeedback(generoFeedback, "");
    atualizarBotaoMais(generoMais, paginacaoGenero);
    skeleton(filmesGenero, 12);
    try {
        const filmes = await buscarPaginaGenero(1, controller);
        if (filmes) cards(filmesGenero, filmes, temFiltroAtivo()
            ? "Nenhum filme bate com essa combinação. Tenta afrouxar os filtros."
            : "Nenhum filme disponível.");
    } catch (erro) {
        if (!controller.signal.aborted) {
            estado(filmesGenero, erro.message, () => selecionarGenero(botao, id, false));
        }
    } finally {
        if (!controller.signal.aborted) atualizarBotaoMais(generoMais, paginacaoGenero);
    }
}

generoMais.addEventListener("click", async () => {
    if (paginacaoGenero.carregando || !generoSelecionado) return;
    const controller = new AbortController();
    generoAtual = controller;
    paginacaoGenero.carregando = true;
    mostrarFeedback(generoFeedback, "");
    atualizarBotaoMais(generoMais, paginacaoGenero);
    try {
        const filmes = await buscarPaginaGenero(paginacaoGenero.pagina + 1, controller);
        if (filmes) adicionarCards(filmesGenero, filmes);
    } catch (erro) {
        if (!controller.signal.aborted) mostrarFeedback(generoFeedback, erro.message);
    } finally {
        paginacaoGenero.carregando = false;
        if (!controller.signal.aborted) atualizarBotaoMais(generoMais, paginacaoGenero);
    }
});

function generoDaUrl() {
    const id = Number(new URL(location.href).searchParams.get("genero"));
    return generosCarregados.find(genero => genero.id === id) || generosCarregados[0];
}

function sincronizarGeneroDaUrl() {
    if (!generosCarregados.length) return;
    const genero = generoDaUrl();
    const filtrosUrl = filtrosDaUrl();
    const filtrosMudaram = JSON.stringify(filtrosUrl) !== JSON.stringify(filtrosAtuais());
    if (filtrosMudaram) aplicarFiltros(filtrosUrl);
    if (genero && (genero.id !== generoSelecionado || filtrosMudaram)) {
        const botao = listaGeneros.querySelector(`button[data-genero="${genero.id}"]`);
        selecionarGenero(botao, genero.id, false);
    }
}

function recarregarGenero() {
    atualizarBotaoLimpar();
    if (!generoSelecionado) return;
    const botao = listaGeneros.querySelector(`button[data-genero="${generoSelecionado}"]`);
    selecionarGenero(botao, generoSelecionado);
}

for (const select of [filtroOrdem, filtroDecada, filtroNota]) {
    select.addEventListener("change", recarregarGenero);
}
filtroLimpar.addEventListener("click", () => {
    aplicarFiltros({ ordem: "popularidade", decada: "", nota: "" });
    recarregarGenero();
});

async function carregarGeneros() {
    estado(listaGeneros, "Carregando gêneros…");
    try {
        const { genres } = await consultar("catalog", { type: "genres" });
        if (!genres.length) return estado(listaGeneros, "Nenhum gênero disponível.");
        generosCarregados = genres;
        listaGeneros.replaceChildren();
        for (const genero of genres) {
            const botao = document.createElement("button");
            botao.type = "button";
            botao.dataset.genero = genero.id;
            botao.textContent = genero.name;
            botao.setAttribute("aria-pressed", "false");
            botao.addEventListener("click", () => selecionarGenero(botao, genero.id));
            listaGeneros.append(botao);
        }
        aplicarFiltros(filtrosDaUrl());
        const inicial = generoDaUrl();
        selecionarGenero(
            listaGeneros.querySelector(`button[data-genero="${inicial.id}"]`),
            inicial.id, false);
    } catch (erro) {
        estado(listaGeneros, erro.message, carregarGeneros);
    }
}

let termoBusca = "";

async function buscarPaginaBusca(pagina, controller) {
    const dados = await consultar("search",
        { query: termoBusca, page: pagina }, controller.signal);
    if (controller.signal.aborted) return null;
    paginacaoBusca.pagina = dados.page || pagina;
    paginacaoBusca.totalPaginas = dados.total_pages || paginacaoBusca.pagina;
    return { filmes: semDuplicados(dados.results || [], paginacaoBusca), total: dados.total_results };
}

async function atualizarPagina(moverFoco = false) {
    buscaAtual?.abort();
    const nome = new URL(location.href).searchParams.get("q")?.trim().slice(0, 150) || "";
    busca.value = nome;
    document.querySelector("#discovery").hidden = Boolean(nome);
    buscaSecao.hidden = !nome;
    if (!nome) {
        termoBusca = "";
        if (!vitrineIniciada) {
            vitrineIniciada = true;
            ["trending", "popular", "top_rated", "upcoming"].forEach(carregarLista);
        }
        return;
    }

    termoBusca = nome;
    paginacaoBusca = novaPaginacao();
    const controller = new AbortController();
    buscaAtual = controller;
    const titulo = buscaSecao.querySelector("h1");
    titulo.textContent = `Resultados para “${nome}”`;
    if (moverFoco) titulo.focus();
    mostrarFeedback(buscaContagem, "");
    mostrarFeedback(buscaFeedback, "");
    atualizarBotaoMais(buscaMais, paginacaoBusca);
    skeleton(buscaGrade, 12);

    try {
        const resultado = await buscarPaginaBusca(1, controller);
        if (!resultado) return;
        cards(buscaGrade, resultado.filmes, "Nenhum filme encontrado.");
        if (resultado.total) {
            mostrarFeedback(buscaContagem, resultado.total === 1
                ? "1 filme encontrado"
                : `${resultado.total.toLocaleString("pt-BR")} filmes encontrados`);
        }
    } catch (erro) {
        if (!controller.signal.aborted) estado(buscaGrade, erro.message, () => atualizarPagina());
    } finally {
        if (!controller.signal.aborted) atualizarBotaoMais(buscaMais, paginacaoBusca);
    }
}

buscaMais.addEventListener("click", async () => {
    if (paginacaoBusca.carregando || !termoBusca) return;
    const controller = new AbortController();
    buscaAtual = controller;
    paginacaoBusca.carregando = true;
    mostrarFeedback(buscaFeedback, "");
    atualizarBotaoMais(buscaMais, paginacaoBusca);
    try {
        const resultado = await buscarPaginaBusca(paginacaoBusca.pagina + 1, controller);
        if (resultado) adicionarCards(buscaGrade, resultado.filmes);
    } catch (erro) {
        if (!controller.signal.aborted) mostrarFeedback(buscaFeedback, erro.message);
    } finally {
        paginacaoBusca.carregando = false;
        if (!controller.signal.aborted) atualizarBotaoMais(buscaMais, paginacaoBusca);
    }
});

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

document.querySelector("#clear-search").addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.delete("q");
    url.hash = "";
    history.pushState(null, "", url);
    atualizarPagina();
    busca.focus();
});

window.addEventListener("popstate", () => {
    atualizarPagina();
    sincronizarGeneroDaUrl();
});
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

function mostrarFeedbackLista(mensagem) {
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
    if (!lerLista().length) return mostrarFeedbackLista("Nada para exportar: sua lista está vazia.");
    const blob = new Blob([exportarLista()], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "cinescope-minha-lista.json";
    link.click();
    URL.revokeObjectURL(link.href);
    mostrarFeedbackLista("Backup exportado.");
});

const arquivoLista = document.querySelector("#arquivo-lista");
document.querySelector("#importar-lista").addEventListener("click", () => arquivoLista.click());
arquivoLista.addEventListener("change", async () => {
    const arquivo = arquivoLista.files[0];
    arquivoLista.value = "";
    if (!arquivo) return;
    try {
        const { importados, jaEstavam } = importarLista(await arquivo.text());
        mostrarFeedbackLista(importados
            ? `${importados} filme(s) importado(s)${jaEstavam ? `, ${jaEstavam} já estava(m) na lista` : ""}.`
            : "Nenhum filme novo: todos já estavam na sua lista.");
    } catch (erro) {
        mostrarFeedbackLista(erro.message);
    }
});
