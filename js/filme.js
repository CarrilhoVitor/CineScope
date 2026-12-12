import { consultar } from "./api.js";
import { ano, nota, carregarImagem, cards, estado } from "./cards.js";
import { EVENTO_LISTA, definirEstado, estadoDoFilme } from "./favoritos.js";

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

function exibirDetalhes(filme) {
    document.title = `${filme.title} | CineScope`;
    document.querySelector("#titulo").textContent = filme.title;
    const duracao = filme.runtime ? `${Math.floor(filme.runtime / 60)}h ${filme.runtime % 60}min` : "";
    const generos = filme.genres.map(genero => genero.name).join(", ");
    document.querySelector("#metadados").textContent = [ano(filme), duracao, generos].filter(Boolean).join(" · ");
    document.querySelector("#sinopse").textContent = filme.overview || "Sinopse em português indisponível.";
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
    carregarImagem(document.querySelector("#poster"), filme.poster_path, "w500");
    carregarImagem(document.querySelector("#backdrop"), filme.backdrop_path, "w1280");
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
