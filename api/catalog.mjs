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

        // Filtros da descoberta: só valores conhecidos são repassados.
        const ordem = searchParams.get("ordem");
        if (ordem === "nota") {
            parametros.sort_by = "vote_average.desc";
            // Sem piso de votos, filme obscuro com nota 10 de 2 votos lidera.
            parametros["vote_count.gte"] = 200;
        } else if (ordem === "lancamento") {
            parametros.sort_by = "primary_release_date.desc";
            // Só lançados: sem o teto, filme futuro sem data firme domina.
            parametros["primary_release_date.lte"] =
                new Date().toISOString().slice(0, 10);
        } else if (ordem !== null && ordem !== "popularidade") {
            return erroJson("Ordenação inválida.", 400);
        }

        const decada = searchParams.get("decada");
        if (decada !== null) {
            if (!/^(19[5-9]0|20[0-2]0)$/.test(decada)) {
                return erroJson("Década inválida.", 400);
            }
            parametros["primary_release_date.gte"] = `${decada}-01-01`;
            const fimDecada = `${Number(decada) + 9}-12-31`;
            const tetoAtual = parametros["primary_release_date.lte"];
            parametros["primary_release_date.lte"] =
                tetoAtual && tetoAtual < fimDecada ? tetoAtual : fimDecada;
        }

        const nota = searchParams.get("nota");
        if (nota !== null) {
            if (!/^[6-8]$/.test(nota)) return erroJson("Nota mínima inválida.", 400);
            parametros["vote_average.gte"] = nota;
            parametros["vote_count.gte"] = Math.max(parametros["vote_count.gte"] || 0, 100);
        }
    }

    return consultarTmdb(rotas[tipo], parametros, {
        cache: tipo === "genres" ? CACHE.generos : CACHE.catalogo,
        mensagemErro: "Não foi possível carregar o catálogo."
    });
}
