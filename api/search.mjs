
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("query")?.trim();

    if (!query || query.length > 150) {
        return Response.json(
            { error: "Informe um nome de filme com até 150 caracteres." },
            { status: 400 }
        );
    }

    if (!process.env.TMDB_API_KEY) {
        return Response.json(
            { error: "Chave TMDB não configurada." },
            { status: 500 }
        );
    }

    const url = new URL("https://api.themoviedb.org/3/search/movie");

    url.searchParams.set("api_key", process.env.TMDB_API_KEY);
    url.searchParams.set("query", query);
    url.searchParams.set("language", "pt-BR");

    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

        if (!response.ok) {
            throw new Error("Erro na TMDB.");
        }

        const data = await response.json();
        return Response.json(data);
    } catch (error) {
        return Response.json(
            { error: "Erro ao buscar filmes." },
            { status: 502 }
        );
    }
}
