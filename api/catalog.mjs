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
        return Response.json({ error: "Categoria inválida." }, { status: 400 });
    }

    const chave = process.env.TMDB_API_KEY;
    if (!chave) return Response.json({ error: "Catálogo temporariamente indisponível." }, { status: 503 });

    const url = new URL(`https://api.themoviedb.org/3/${rotas[tipo]}`);
    url.searchParams.set("api_key", chave);
    url.searchParams.set("language", "pt-BR");
    if (tipo === "upcoming") url.searchParams.set("region", "BR");
    if (tipo === "genre") url.searchParams.set("with_genres", genero);

    try {
        const resposta = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!resposta.ok) throw new Error("Falha no TMDB");
        return Response.json(await resposta.json(), {
            headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" }
        });
    } catch {
        return Response.json({ error: "Não foi possível carregar o catálogo." }, { status: 502 });
    }
}
