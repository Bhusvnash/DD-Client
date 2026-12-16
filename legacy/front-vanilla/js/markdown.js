// Markdown del asistente: marked + highlight.js, y DOMPurify antes de insertarlo.
(function () {

const renderer = new marked.Renderer();

renderer.code = function (token) {
  const texto = typeof token.text === "string" ? token.text : "";
  const lang = String(token.lang ?? "").trim().split(/\s+/)[0];
  const lenguaje = /^[\w#+.-]+$/.test(lang) ? lang : "";
  const etiqueta = lenguaje
    ? `<span class="lenguaje">${escaparHtml(lenguaje)}</span>`
    : `<span class="lenguaje"></span>`;
  const clase = lenguaje ? ` class="hljs language-${lenguaje}"` : ` class="hljs"`;
  return `<div class="bloque-codigo"><div class="bloque-cabecera">${etiqueta}<button type="button" class="btn-copiar"><i class="bi bi-clipboard" aria-hidden="true"></i><span class="btn-copiar-texto">Copiar</span></button></div><pre><code${clase}>${escaparHtml(texto)}</code></pre></div>`;
};

marked.use({ renderer, gfm: true });

DOMPurify.addHook("afterSanitizeAttributes", (nodo) => {
  if (nodo.tagName !== "A")
    return;
  nodo.setAttribute("target", "_blank");
  nodo.setAttribute("rel", "noopener noreferrer");
});

function escaparHtml(texto) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function resaltarBloques(raiz) {
  raiz.querySelectorAll("pre code").forEach((bloque) => {
    const clase = [...bloque.classList].find((c) => c.startsWith("language-"));
    const lang = clase ? clase.slice("language-".length) : "";
    const texto = bloque.textContent ?? "";
    try {
      const resultado = lang && hljs.getLanguage(lang)
        ? hljs.highlight(texto, { language: lang, ignoreIllegals: true })
        : hljs.highlightAuto(texto);
      bloque.innerHTML = resultado.value;
    } catch {
      bloque.textContent = texto;
    }
  });
}

function renderizarMarkdown(texto) {
  const origen = typeof texto === "string" ? texto : "";
  let html = "";
  try {
    html = marked.parse(origen);
  } catch {
    html = `<p>${escaparHtml(origen)}</p>`;
  }
  const limpio = DOMPurify.sanitize(html);
  const plantilla = document.createElement("template");
  plantilla.innerHTML = limpio;
  resaltarBloques(plantilla.content);
  return plantilla.content;
}

window.markdown = { renderizarMarkdown };
})();
