import { imagemTmdb } from "./api.js";
import { EVENTO_LISTA, alternarLista, estadoDoFilme } from "./favoritos.js";

export function ano(filme) {
    return filme.release_date?.slice(0, 4);
}

export function nota(filme) {
    if (!filme.vote_count) return "Sem avaliação";
    return `${(filme.vote_average / 2).toFixed(1).replace(".", ",")}/5`;
}

// opcoes.larguras: tamanhos TMDB para srcset (ex.: [185, 342, 500]);
// opcoes.sizes: quanto da tela a imagem ocupa, para o navegador escolher.
export function carregarImagem(img, caminho, tamanho, opcoes = {}) {
    const url = imagemTmdb(caminho, tamanho);
    img.hidden = !url;
    if (!url) return;
    img.addEventListener("error", () => { img.hidden = true; }, { once: true });
    if (opcoes.larguras?.length) {
        img.srcset = opcoes.larguras
            .map(largura => `${imagemTmdb(caminho, `w${largura}`)} ${largura}w`)
            .join(", ");
        if (opcoes.sizes) img.sizes = opcoes.sizes;
    }
    img.src = url;
}

// Cards fantasma enquanto carrega: mesma grade e proporção dos cards reais,
// então nada pula quando os filmes chegam.
export function skeleton(container, quantidade = 6) {
    container.setAttribute("aria-busy", "true");
    const aviso = document.createElement("p");
    aviso.className = "sr-only";
    aviso.setAttribute("role", "status");
    aviso.textContent = "Carregando filmes…";
    const fantasmas = [aviso];
    for (let i = 0; i < quantidade; i++) {
        const fantasma = document.createElement("div");
        fantasma.className = "skeleton-card";
        fantasma.setAttribute("aria-hidden", "true");
        const poster = document.createElement("div");
        poster.className = "poster skeleton-bloco";
        const titulo = document.createElement("div");
        titulo.className = "skeleton-linha";
        const meta = document.createElement("div");
        meta.className = "skeleton-linha curta";
        fantasma.append(poster, titulo, meta);
        fantasmas.push(fantasma);
    }
    container.replaceChildren(...fantasmas);
}

export function estado(container, mensagem, repetir) {
    container.removeAttribute("aria-busy");
    const bloco = document.createElement("div");
    bloco.className = "state";
    const texto = document.createElement("p");
    texto.setAttribute("role", "status");
    texto.textContent = mensagem;
    bloco.append(texto);
    if (repetir) {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = "Tentar novamente";
        botao.addEventListener("click", repetir);
        bloco.append(botao);
    }
    container.replaceChildren(bloco);
}

const ICONE_SALVAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.5L6 21z"/></svg>';
const ICONE_ASSISTIDO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Botão de salvar fora do link do card (botão dentro de <a> é inválido).
// Fora da lista: entra como "quero assistir". Dentro: sai da lista.
// Assistido ganha um "check" em vez do marcador.
export function botaoLista(filme) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "fav-btn";
    const atualizar = () => {
        const atual = estadoDoFilme(filme.id);
        botao.innerHTML = atual === "assistido" ? ICONE_ASSISTIDO : ICONE_SALVAR;
        botao.classList.toggle("ativo", Boolean(atual));
        botao.setAttribute("aria-pressed", String(Boolean(atual)));
        const rotulo = atual
            ? `Remover ${filme.title} da minha lista`
            : `Salvar ${filme.title} em quero assistir`;
        botao.setAttribute("aria-label", rotulo);
        botao.title = rotulo;
    };
    botao.addEventListener("click", () => alternarLista(filme));
    const sincronizar = () => {
        // Card saiu da tela numa re-renderização: para de escutar.
        if (!botao.isConnected) return window.removeEventListener(EVENTO_LISTA, sincronizar);
        atualizar();
    };
    window.addEventListener(EVENTO_LISTA, sincronizar);
    atualizar();
    return botao;
}

function criarCard(filme, opcoes = {}) {
    const embrulho = document.createElement("div");
    embrulho.className = "movie-card-wrap";
    const link = document.createElement("a");
    link.className = "movie-card";
    link.href = `./filme.html?id=${encodeURIComponent(filme.id)}`;
    const poster = document.createElement("div");
    poster.className = "poster";
    const img = new Image();
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    carregarImagem(img, filme.poster_path, "w342", {
        larguras: [185, 342, 500],
        sizes: "(max-width: 640px) 45vw, (max-width: 1000px) 23vw, 15vw"
    });
    poster.append(img);
    if (img.hidden) {
        // Sem pôster: o título ocupa o espaço em vez de um buraco vazio.
        const vazio = document.createElement("span");
        vazio.className = "poster-vazio";
        vazio.textContent = filme.title;
        poster.append(vazio);
    }
    const titulo = document.createElement("h3");
    titulo.textContent = filme.title;
    const meta = document.createElement("p");
    meta.className = "meta";
    meta.textContent = [ano(filme), nota(filme)].filter(Boolean).join(" · ");
    link.append(poster, titulo, meta);
    embrulho.append(link, botaoLista(filme));
    opcoes.aoRenderizar?.(embrulho, filme);
    return embrulho;
}

export function cards(container, filmes, vazio = "Nenhum filme disponível.", opcoes = {}) {
    container.removeAttribute("aria-busy");
    container.replaceChildren();
    if (!filmes.length) return estado(container, vazio);
    for (const filme of filmes) container.append(criarCard(filme, opcoes));
}

// Anexa a próxima página sem apagar o que já está na tela (paginação).
export function adicionarCards(container, filmes, opcoes = {}) {
    for (const filme of filmes) container.append(criarCard(filme, opcoes));
}
