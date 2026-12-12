import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { describe, test } from "node:test";

const raiz = new URL("../", import.meta.url);
const ler = caminho => readFileSync(new URL(caminho, raiz), "utf8");

describe("PWA e metadados", () => {
    test("manifest válido, instalável e com ícones existentes", () => {
        const manifest = JSON.parse(ler("manifest.json"));
        assert.equal(manifest.short_name, "CineScope");
        assert.equal(manifest.display, "standalone");
        assert.equal(manifest.theme_color, "#100f0e");
        assert.ok(manifest.icons.length >= 2);
        for (const icone of manifest.icons) {
            assert.ok(existsSync(new URL(icone.src.replace("./", ""), raiz)), icone.src);
        }
        assert.ok(manifest.icons.some(icone => icone.purpose === "maskable"));
    });

    test("as duas páginas declaram manifest, theme-color, ícone e fontes sem @import", () => {
        for (const pagina of ["index.html", "filme.html"]) {
            const html = ler(pagina);
            assert.match(html, /rel="manifest"/, pagina);
            assert.match(html, /name="theme-color"/, pagina);
            assert.match(html, /rel="apple-touch-icon"/, pagina);
            assert.match(html, /property="og:title"/, pagina);
            assert.match(html, /fonts\.googleapis\.com/, pagina);
        }
        assert.doesNotMatch(ler("css/style.css"), /@import/);
    });
});
