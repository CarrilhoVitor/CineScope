// Extração dos dados extras da ficha (trailer, onde assistir e
// classificação indicativa) a partir da resposta do TMDB.
// Funções puras: recebem o trecho da resposta e devolvem só o que a
// interface mostra, já validado. Sem dado confiável, devolvem vazio/null
// e a seção correspondente simplesmente não aparece.

// Melhor trailer do YouTube: trailer antes de teaser, oficial antes de
// não-oficial, português antes de inglês, mais recente por último critério.
export function escolherTrailer(videos) {
    const candidatos = (videos?.results || []).filter(video =>
        video?.site === "YouTube" && /^[\w-]{6,20}$/.test(video.key || "")
    );
    if (!candidatos.length) return null;
    const pontos = video =>
        (video.type === "Trailer" ? 8 : video.type === "Teaser" ? 4 : 0) +
        (video.official ? 2 : 0) +
        (video.iso_639_1 === "pt" ? 1 : 0);
    const [melhor] = [...candidatos].sort((a, b) =>
        pontos(b) - pontos(a) ||
        String(b.published_at || "").localeCompare(String(a.published_at || ""))
    );
    return {
        url: `https://www.youtube.com/watch?v=${melhor.key}`,
        nome: melhor.name || "Trailer"
    };
}

const GRUPOS_PROVEDORES = [
    ["flatrate", "Streaming"],
    ["free", "Grátis"],
    ["ads", "Com anúncios"],
    ["rent", "Aluguel"],
    ["buy", "Compra"]
];

// Provedores do Brasil agrupados por tipo de acesso, sem repetir o mesmo
// provedor dentro do grupo e na ordem de prioridade do TMDB.
export function provedoresBR(watchProviders) {
    const brasil = watchProviders?.results?.BR;
    if (!brasil) return { link: "", grupos: [] };
    const grupos = [];
    for (const [chave, rotulo] of GRUPOS_PROVEDORES) {
        const vistos = new Set();
        const provedores = (brasil[chave] || [])
            .filter(provedor =>
                provedor?.provider_name &&
                !vistos.has(provedor.provider_id) &&
                vistos.add(provedor.provider_id)
            )
            .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
            .map(provedor => ({
                nome: provedor.provider_name,
                logo_path: /^\/[\w.-]+$/.test(provedor.logo_path) ? provedor.logo_path : null
            }));
        if (provedores.length) grupos.push({ rotulo, provedores });
    }
    const link = /^https:\/\//.test(brasil.link || "") ? brasil.link : "";
    return { link, grupos };
}

// Classificação indicativa brasileira já formatada ("Livre", "12 anos"...),
// ou null quando o TMDB não informa para o Brasil.
export function classificacaoBR(releaseDates) {
    const brasil = (releaseDates?.results || []).find(pais => pais?.iso_3166_1 === "BR");
    const certificacao = (brasil?.release_dates || [])
        .map(lancamento => lancamento?.certification?.trim())
        .find(Boolean);
    if (!certificacao) return null;
    if (certificacao.toUpperCase() === "L") return "Livre";
    return /^\d{1,2}$/.test(certificacao) ? `${certificacao} anos` : certificacao;
}
