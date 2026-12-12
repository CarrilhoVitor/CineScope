import { CACHE, buscarTmdb, erroJson } from "../lib/tmdb.mjs";

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !/^[1-9]\d{0,11}$/.test(id)) {
        return erroJson("ID do filme inválido.", 400);
    }

    const opcoes = {
        mensagemErro: "Não foi possível carregar o filme.",
        mensagemNaoEncontrado: "Filme não encontrado."
    };
    const { dados: filme, erro } = await buscarTmdb(`movie/${id}`, {
        // videos: trailer (pt-BR, com inglês de reserva); watch/providers:
        // onde assistir; release_dates: classificação indicativa por país.
        append_to_response: "credits,recommendations,similar,videos,watch/providers,release_dates",
        include_video_language: "pt-BR,en"
    }, opcoes);
    if (erro) return erro;

    // Filme sem tradução pt-BR vem com sinopse (e às vezes título) vazia:
    // busca a versão em inglês e preenche só o que falta. Se o fallback
    // falhar, a ficha segue como veio — nunca quebra por causa dele.
    if (!filme.overview?.trim() || !filme.title?.trim()) {
        const { dados: ingles } = await buscarTmdb(`movie/${id}`, {}, {
            ...opcoes, idioma: "en-US"
        });
        if (ingles) {
            if (!filme.overview?.trim() && ingles.overview?.trim()) {
                filme.overview = ingles.overview;
                filme.sinopse_em_ingles = true;
            }
            if (!filme.title?.trim() && ingles.title?.trim()) {
                filme.title = ingles.title;
            }
        }
    }

    return Response.json(filme, {
        headers: { "Cache-Control": CACHE.filme }
    });
}
