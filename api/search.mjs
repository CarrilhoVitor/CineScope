import { CACHE, consultarTmdb, erroJson } from "../lib/tmdb.mjs";

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim();

    if (!query || query.length > 150) {
        return erroJson("Informe um nome de filme com até 150 caracteres.", 400);
    }

    return consultarTmdb("search/movie", { query }, {
        cache: CACHE.busca,
        mensagemErro: "Erro ao buscar filmes."
    });
}
