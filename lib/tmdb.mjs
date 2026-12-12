// Acesso compartilhado ao TMDB para as rotas em api/.
// A chave fica só no servidor (variável de ambiente da Vercel) e nunca
// aparece na resposta: os erros devolvidos ao navegador são genéricos.

export const CACHE = {
    // Listas e gêneros mudam devagar; a lista de gêneros, quase nunca.
    catalogo: "public, s-maxage=300, stale-while-revalidate=600",
    generos: "public, s-maxage=86400, stale-while-revalidate=604800",
    // Busca é por termo: cache curto já corta repetição sem congelar resultado.
    busca: "public, s-maxage=120, stale-while-revalidate=300",
    // Ficha muda pouco (nota e recomendações evoluem devagar).
    filme: "public, s-maxage=3600, stale-while-revalidate=86400"
};

export function erroJson(mensagem, status, headers = {}) {
    return Response.json({ error: mensagem }, { status, headers });
}

/**
 * Consulta o TMDB e devolve a resposta pronta para o navegador.
 *
 * Opções:
 * - cache: valor de Cache-Control para a resposta de sucesso.
 * - mensagemErro: mensagem genérica para falha do TMDB (502).
 * - mensagemNaoEncontrado: quando informada, um 404 do TMDB vira 404 com
 *   essa mensagem; sem ela, 404 também vira 502.
 */
export async function buscarTmdb(caminho, parametros = {}, opcoes = {}) {
    const chave = process.env.TMDB_API_KEY;
    if (!chave) {
        return { erro: erroJson("Serviço temporariamente indisponível.", 503) };
    }

    const url = new URL(`https://api.themoviedb.org/3/${caminho}`);
    url.searchParams.set("api_key", chave);
    url.searchParams.set("language", opcoes.idioma || "pt-BR");
    for (const [nome, valor] of Object.entries(parametros)) {
        url.searchParams.set(nome, valor);
    }

    const mensagemErro = opcoes.mensagemErro || "Não foi possível carregar os dados.";

    let resposta;
    try {
        resposta = await fetch(url, { signal: AbortSignal.timeout(8000) });
    } catch {
        return { erro: erroJson(mensagemErro, 502) };
    }

    if (resposta.status === 429) {
        const retryAfter = resposta.headers.get("retry-after") || "60";
        return { erro: erroJson(
            "Muitas consultas no momento. Tente novamente em instantes.",
            429,
            { "Retry-After": retryAfter }
        ) };
    }

    if (resposta.status === 404 && opcoes.mensagemNaoEncontrado) {
        return { erro: erroJson(opcoes.mensagemNaoEncontrado, 404) };
    }

    if (!resposta.ok) {
        return { erro: erroJson(mensagemErro, 502) };
    }

    try {
        return { dados: await resposta.json() };
    } catch {
        return { erro: erroJson(mensagemErro, 502) };
    }
}

export async function consultarTmdb(caminho, parametros = {}, opcoes = {}) {
    const { dados, erro } = await buscarTmdb(caminho, parametros, opcoes);
    if (erro) return erro;
    return Response.json(dados, {
        headers: opcoes.cache ? { "Cache-Control": opcoes.cache } : {}
    });
}

// Página pedida pelo cliente: ausente vale 1; presente precisa ser inteiro
// de 1 a 500 (teto do TMDB). Devolve null quando inválida.
export function paginaPedida(searchParams) {
    const bruto = searchParams.get("page");
    if (bruto === null) return 1;
    if (!/^[1-9]\d{0,2}$/.test(bruto)) return null;
    const pagina = Number(bruto);
    return pagina <= 500 ? pagina : null;
}
