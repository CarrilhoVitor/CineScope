import { CACHE, consultarTmdb, erroJson, paginaPedida } from "../lib/tmdb.mjs";

const rotas = {
    trending: "trending/movie/week",
    popular: "movie/popular",
    top_rated: "movie/top_rated",
    upcoming: "movie/upcoming",
    genres: "genre/movie/list",
    genre: "discover/movie"
};

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const tipo = searchParams.get("type");
    const genero = searchParams.get("genre");

    if (!Object.hasOwn(rotas, tipo) || (tipo === "genre" && !/^[1-9]\d{0,8}$/.test(genero))) {
        return erroJson("Categoria inválida.", 400);
    }

    const parametros = {};
    if (tipo === "upcoming") parametros.region = "BR";
    if (tipo === "genre") {
        const pagina = paginaPedida(searchParams);
        if (!pagina) return erroJson("Página inválida.", 400);
        parametros.with_genres = genero;
        parametros.page = pagina;
    }

    return consultarTmdb(rotas[tipo], parametros, {
        cache: tipo === "genres" ? CACHE.generos : CACHE.catalogo,
        mensagemErro: "Não foi possível carregar o catálogo."
    });
}
