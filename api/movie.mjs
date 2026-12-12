import { CACHE, consultarTmdb, erroJson } from "../lib/tmdb.mjs";

export async function GET(request) {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id || !/^[1-9]\d{0,11}$/.test(id)) {
        return erroJson("ID do filme inválido.", 400);
    }

    return consultarTmdb(`movie/${id}`, {
        append_to_response: "credits,recommendations,similar"
    }, {
        cache: CACHE.filme,
        mensagemErro: "Não foi possível carregar o filme.",
        mensagemNaoEncontrado: "Filme não encontrado."
    });
}
