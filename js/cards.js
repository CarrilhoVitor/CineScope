import { imagemTmdb } from "./api.js";

export function ano(filme) {
    return filme.release_date?.slice(0, 4);
}

export function nota(filme) {
    if (!filme.vote_count) return "Sem avaliação";
    return `${(filme.vote_average / 2).toFixed(1).replace(".", ",")}/5`;
}

export function carregarImagem(img, caminho, tamanho) {
    const url = imagemTmdb(caminho, tamanho);
    img.hidden = !url;
    if (!url) return;
    img.addEventListener("error", () => { img.hidden = true; }, { once: true });
    img.src = url;
}

export function estado(container, mensagem, repetir) {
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

export function cards(container, filmes, vazio = "Nenhum filme disponível.") {
    container.replaceChildren();
    if (!filmes.length) return estado(container, vazio);
    for (const filme of filmes) {
        const link = document.createElement("a");
        link.className = "movie-card";
        link.href = `./filme.html?id=${encodeURIComponent(filme.id)}`;
        const poster = document.createElement("div");
        poster.className = "poster";
        const img = new Image();
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        carregarImagem(img, filme.poster_path, "w342");
        poster.append(img);
        const titulo = document.createElement("h3");
        titulo.textContent = filme.title;
        const meta = document.createElement("p");
        meta.className = "meta";
        meta.textContent = [ano(filme), nota(filme)].filter(Boolean).join(" · ");
        link.append(poster, titulo, meta);
        container.append(link);
    }
}
