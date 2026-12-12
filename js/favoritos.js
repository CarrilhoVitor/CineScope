// Minha lista: filmes salvos só neste navegador (localStorage), sem conta.
// Cada item guarda o mínimo para renderizar o card sem consultar o TMDB:
// id, título, pôster, data, nota e o estado ("quero-assistir" ou "assistido").

export const CHAVE_LISTA = "cinescope:minha-lista:v1";
export const EVENTO_LISTA = "cinescope:lista-alterada";
export const ESTADOS = ["quero-assistir", "assistido"];

function armazenamentoPadrao() {
    try {
        return globalThis.localStorage;
    } catch {
        return undefined;
    }
}

function numero(valor, padrao = 0) {
    const convertido = Number(valor);
    return Number.isFinite(convertido) ? convertido : padrao;
}

// Aceita um filme no formato do TMDB ou um item já salvo/importado e devolve
// o item normalizado, ou null se não der para confiar nos dados.
export function normalizarItem(bruto) {
    if (!bruto || typeof bruto !== "object") return null;
    const id = numero(bruto.id);
    const titulo = typeof bruto.title === "string" ? bruto.title.trim().slice(0, 300) : "";
    if (!Number.isInteger(id) || id <= 0 || !titulo) return null;
    return {
        id,
        title: titulo,
        poster_path: /^\/[\w.-]+$/.test(bruto.poster_path) ? bruto.poster_path : null,
        release_date: /^\d{4}-\d{2}-\d{2}$/.test(bruto.release_date) ? bruto.release_date : "",
        vote_average: Math.min(10, Math.max(0, numero(bruto.vote_average))),
        vote_count: Math.max(0, Math.floor(numero(bruto.vote_count))),
        estado: ESTADOS.includes(bruto.estado) ? bruto.estado : "quero-assistir",
        adicionadoEm: numero(bruto.adicionadoEm) || Date.now()
    };
}

export function lerLista(armazenamento = armazenamentoPadrao()) {
    try {
        const texto = armazenamento?.getItem(CHAVE_LISTA);
        if (!texto) return [];
        const dados = JSON.parse(texto);
        const itens = Array.isArray(dados) ? dados : dados?.filmes;
        if (!Array.isArray(itens)) return [];
        const vistos = new Set();
        return itens
            .map(normalizarItem)
            .filter(item => item && !vistos.has(item.id) && vistos.add(item.id))
            .sort((a, b) => b.adicionadoEm - a.adicionadoEm);
    } catch {
        // JSON corrompido ou storage indisponível: lista vazia, sem quebrar a página.
        return [];
    }
}

function salvarLista(itens, armazenamento = armazenamentoPadrao()) {
    try {
        armazenamento?.setItem(CHAVE_LISTA, JSON.stringify(itens));
    } catch {
        // Sem espaço ou modo privado: a lista vale só para esta sessão da página.
    }
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(EVENTO_LISTA));
    }
    return itens;
}

export function estadoDoFilme(id, armazenamento) {
    return lerLista(armazenamento).find(item => item.id === Number(id))?.estado;
}

// Define o estado do filme; estado null remove da lista.
// Devolve a lista atualizada.
export function definirEstado(filme, estado, armazenamento) {
    const itens = lerLista(armazenamento);
    const id = Number(filme?.id);
    const existente = itens.find(item => item.id === id);
    const restantes = itens.filter(item => item.id !== id);
    if (!estado) return salvarLista(restantes, armazenamento);
    const item = normalizarItem({
        ...filme,
        estado,
        adicionadoEm: existente?.adicionadoEm
    });
    if (!item) return itens;
    return salvarLista([item, ...restantes], armazenamento);
}

// Botão dos cards: fora da lista entra como "quero assistir";
// dentro da lista (qualquer estado) sai. Devolve o novo estado ou undefined.
export function alternarLista(filme, armazenamento) {
    const atual = estadoDoFilme(filme?.id, armazenamento);
    definirEstado(filme, atual ? null : "quero-assistir", armazenamento);
    return atual ? undefined : "quero-assistir";
}

export function exportarLista(armazenamento) {
    return JSON.stringify({
        app: "cinescope",
        versao: 1,
        exportadoEm: new Date().toISOString(),
        filmes: lerLista(armazenamento)
    }, null, 2);
}

// Importa um backup exportado (ou uma lista crua), sem duplicar ids:
// quem já está na lista mantém o estado atual.
export function importarLista(texto, armazenamento) {
    let dados;
    try {
        dados = JSON.parse(texto);
    } catch {
        throw new Error("Arquivo inválido: não é um backup do CineScope.");
    }
    const itens = Array.isArray(dados) ? dados : dados?.filmes;
    if (!Array.isArray(itens)) {
        throw new Error("Arquivo inválido: não é um backup do CineScope.");
    }
    const atuais = lerLista(armazenamento);
    const ids = new Set(atuais.map(item => item.id));
    const novos = itens
        .map(normalizarItem)
        .filter(item => item && !ids.has(item.id) && ids.add(item.id));
    salvarLista([...novos, ...atuais], armazenamento);
    return { importados: novos.length, jaEstavam: itens.length - novos.length };
}
