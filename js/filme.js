import { consultar } from "./api.js";
import { ano, nota, carregarImagem, cards, estado } from "./cards.js";
import { EVENTO_LISTA, definirEstado, estadoDoFilme } from "./favoritos.js";
import { classificacaoBR, escolherTrailer, provedoresBR } from "./detalhes.js";

const id = new URLSearchParams(location.search).get("id");
const status = document.querySelector("#status");

function exibirElenco(atores) {
    const elenco = document.querySelector("#elenco");
    if (!atores.length) return estado(elenco, "Elenco indisponível.");
    for (const ator of atores.slice(0, 6)) {
        const card = document.createElement("article");
        const poster = document.createElement("div");
        poster.className = "poster";
        const foto = new Image();
        foto.alt = "";
        foto.loading = "lazy";
        carregarImagem(foto, ator.profile_path, "w185");
        poster.append(foto);
        const nome = document.createElement("h3");
        nome.textContent = ator.name;
        const papel = document.createElement("p");
        papel.textContent = ator.character || "";
        card.append(poster, nome, papel);
        elenco.append(card);
    }
}

// Botões "Quero assistir" / "Já assisti": tocar no estado ativo remove da lista.
function ligarBotoesLista(filme) {
    const botoes = {
        "quero-assistir": document.querySelector("#btn-quero-assistir"),
        assistido: document.querySelector("#btn-assistido")
    };
    const atualizar = () => {
        const atual = estadoDoFilme(filme.id);
        for (const [estadoBotao, botao] of Object.entries(botoes)) {
            const ativo = atual === estadoBotao;
            botao.setAttribute("aria-pressed", String(ativo));
            botao.classList.toggle("ativo", ativo);
        }
    };
    for (const [estadoBotao, botao] of Object.entries(botoes)) {
        botao.addEventListener("click", () => {
            definirEstado(filme, estadoDoFilme(filme.id) === estadoBotao ? null : estadoBotao);
        });
    }
    window.addEventListener(EVENTO_LISTA, atualizar);
    atualizar();
}

function exibirOndeAssistir(filme) {
    const { link, grupos } = provedoresBR(filme["watch/providers"]);
    if (!grupos.length) return;
    const container = document.querySelector("#provedores");
    for (const grupo of grupos) {
        const bloco = document.createElement("div");
        bloco.className = "provedores-grupo";
        const rotulo = document.createElement("h3");
        rotulo.textContent = grupo.rotulo;
        const lista = document.createElement("ul");
        lista.className = "provedores-lista";
        for (const provedor of grupo.provedores) {
            const item = document.createElement("li");
            // O TMDB não dá link direto por provedor; o link do país leva
            // à página do filme no JustWatch com todas as opções.
            const elemento = document.createElement(link ? "a" : "span");
            elemento.className = "provedor";
            if (link) {
                elemento.href = link;
                elemento.target = "_blank";
                elemento.rel = "noopener noreferrer";
            }
            if (provedor.logo_path) {
                const logo = new Image();
                logo.alt = "";
                logo.loading = "lazy";
                logo.width = 36;
                logo.height = 36;
                carregarImagem(logo, provedor.logo_path, "w92");
                elemento.append(logo);
            }
            elemento.append(provedor.nome);
            item.append(elemento);
            lista.append(item);
        }
        bloco.append(rotulo, lista);
        container.append(bloco);
    }
    document.querySelector("#onde-assistir").hidden = false;
}

function exibirDetalhes(filme) {
    document.title = `${filme.title} | CineScope`;
    document.querySelector("#titulo").textContent = filme.title;
    const duracao = filme.runtime ? `${Math.floor(filme.runtime / 60)}h ${filme.runtime % 60}min` : "";
    const generos = filme.genres.map(genero => genero.name).join(", ");
    const classificacao = classificacaoBR(filme.release_dates);
    document.querySelector("#metadados").textContent =
        [ano(filme), duracao, classificacao, generos].filter(Boolean).join(" · ");
    document.querySelector("#sinopse").textContent = filme.overview || "Sinopse indisponível.";
    document.querySelector("#sinopse-aviso").hidden = !filme.sinopse_em_ingles;
    const tituloOriginal = document.querySelector("#titulo-original");
    if (filme.original_title && filme.original_title !== filme.title) {
        tituloOriginal.textContent = `Título original: ${filme.original_title}`;
        tituloOriginal.hidden = false;
    }
    const diretores = (filme.credits?.crew || []).filter(pessoa => pessoa.job === "Director");
    if (diretores.length) document.querySelector("#diretor").textContent = `Direção de ${diretores.map(pessoa => pessoa.name).join(", ")}`;

    const avaliacao = document.querySelector("#avaliacao");
    if (filme.vote_count) {
        const estrelas = document.createElement("span");
        estrelas.className = "stars";
        estrelas.setAttribute("aria-hidden", "true");
        estrelas.style.setProperty("--score", `${filme.vote_average * 10}%`);
        avaliacao.append(estrelas);
    }
    avaliacao.append(nota(filme));
    ligarBotoesLista(filme);
    const trailer = escolherTrailer(filme.videos);
    if (trailer) {
        const botaoTrailer = document.querySelector("#btn-trailer");
        botaoTrailer.href = trailer.url;
        botaoTrailer.setAttribute("aria-label", `Assistir ao trailer de ${filme.title} no YouTube`);
        botaoTrailer.hidden = false;
    }
    exibirOndeAssistir(filme);
    const poster = document.querySelector("#poster");
    carregarImagem(poster, filme.poster_path, "w500",
        { larguras: [342, 500, 780], sizes: "(max-width: 640px) 8rem, 20rem" });
    if (poster.hidden && !poster.parentElement.querySelector(".poster-vazio")) {
        const vazio = document.createElement("span");
        vazio.className = "poster-vazio";
        vazio.textContent = filme.title;
        poster.parentElement.append(vazio);
    }
    carregarImagem(document.querySelector("#backdrop"), filme.backdrop_path, "w1280",
        { larguras: [780, 1280], sizes: "100vw" });
    exibirElenco(filme.credits?.cast || []);
    const recomendados = filme.recommendations?.results || [];
    const similares = filme.similar?.results || [];
    cards(document.querySelector("#recomendados"), (recomendados.length ? recomendados : similares).slice(0, 6));

    status.replaceChildren();
    document.querySelector("#detalhes").hidden = false;
}

async function carregarFilme() {
    if (!id || !/^[1-9]\d{0,11}$/.test(id)) return estado(status, "Selecione um filme no catálogo.");
    estado(status, "Carregando filme…");
    try {
        exibirDetalhes(await consultar("movie", { id }));
    } catch (erro) {
        estado(status, erro.message, carregarFilme);
    }
}
carregarFilme();
