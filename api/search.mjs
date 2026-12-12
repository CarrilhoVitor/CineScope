import { CACHE, consultarTmdb, erroJson, paginaPedida } from "../lib/tmdb.mjs";

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim();

    if (!query || query.length > 150) {
        return erroJson("Informe um nome de filme com até 150 caracteres.", 400);
    }

    const pagina = paginaPedida(searchParams);
    if (!pagina) return erroJson("Página inválida.", 400);

    return consultarTmdb("search/movie", { query, page: pagina }, {
        cache: CACHE.busca,
        mensagemErro: "Erro ao buscar filmes."
    });
}
