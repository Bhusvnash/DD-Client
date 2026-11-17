// Oculta el texto de la barra y deja solo los iconos. La misma pestaña lo recuerda.
(function () {
  const CLAVE = "ollamaClient.barra";
  const barra = document.getElementById("barra");
  const boton = document.getElementById("btn-barra");
  if (!barra || !boton)
    return;

  const icono = boton.querySelector("i");

  function aplicar(oculta) {
    barra.classList.toggle("oculta", oculta);
    boton.setAttribute("aria-expanded", oculta ? "false" : "true");
    boton.setAttribute("aria-label", oculta ? "Mostrar barra" : "Ocultar barra");
    if (icono)
      icono.className = oculta ? "bi bi-chevron-right" : "bi bi-chevron-left";
  }

  aplicar(sessionStorage.getItem(CLAVE) === "oculta");

  boton.addEventListener("click", () => {
    const oculta = !barra.classList.contains("oculta");
    sessionStorage.setItem(CLAVE, oculta ? "oculta" : "abierta");
    aplicar(oculta);
  });
})();
