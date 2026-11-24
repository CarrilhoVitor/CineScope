
export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !/^[1-9]\d{0,11}$/.test(id)) {
        return Response.json(
            { error: "ID do filme inválido." },
            { status: 400 }
        );
    }

    const apiKey = process.env.TMDB_API_KEY;

    if (!apiKey) {
        return Response.json(
            { error: "Chave TMDB não configurada." },
            { status: 500 }
        );
    }

    const url = new URL(`https://api.themoviedb.org/3/movie/${id}`);

    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("language", "pt-BR");
    url.searchParams.set("append_to_response", "credits,recommendations,similar");

    try {
        const response = await fetch(url, { signal: AbortSignal.timeout(8000) });

        if (!response.ok) {
            return Response.json(
                { error: response.status === 404 ? "Filme não encontrado." : "Não foi possível carregar o filme." },
                { status: response.status }
            );
        }

        const data = await response.json();

        return Response.json(data);
    } catch (error) {
        return Response.json(
            { error: "Erro ao consultar a TMDB." },
            { status: 502 }
        );
    }
}
