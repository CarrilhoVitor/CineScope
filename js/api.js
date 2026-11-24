export async function consultar(rota, parametros = {}, signal) {
    const url = new URL(`/api/${rota}`, location.origin);
    url.search = new URLSearchParams(parametros);
    const resposta = await fetch(url, { signal });
    if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}));
        throw new Error(dados.error || "Não foi possível carregar os dados.");
    }
    return resposta.json();
}

export function imagemTmdb(caminho, tamanho) {
    return /^\/[\w.-]+$/.test(caminho) ? `https://image.tmdb.org/t/p/${tamanho}${caminho}` : "";
}
