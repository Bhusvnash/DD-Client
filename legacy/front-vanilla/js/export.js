// Charla en memoria. El chat todavía no la llena; esta página solo exporta lo que haya.
(function () {
const estado = window.estado ?? (window.estado = { mensajes: [], sinExportar: false });

const btnExportar = document.getElementById("btn-exportar");
const alerta = document.getElementById("alerta-exportar");
const campoRuta = document.getElementById("ruta-exportada");
const btnCopiar = document.getElementById("copiar-ruta");
const modal = new bootstrap.Modal(document.getElementById("modal-exportada"));

function hayTexto() {
  return estado.mensajes.some((m) =>
    m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() !== "");
}

function actualizarBotonExportar() {
  btnExportar.disabled = !hayTexto();
}

function mostrarError(mensaje) {
  alerta.textContent = mensaje;
  alerta.classList.remove("d-none");
}

async function exportarCharla() {
  if (!hayTexto())
    return;

  alerta.classList.add("d-none");
  btnExportar.disabled = true;
  try {
    const resp = await fetch("/api/exportar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: estado.mensajes }),
    });

    let datos = {};
    try {
      datos = await resp.json();
    } catch {
      datos = {};
    }

    if (!resp.ok) {
      mostrarError(typeof datos.error === "string" ? datos.error : "No se pudo guardar el archivo.");
      return;
    }

    campoRuta.value = datos.ruta ?? "";
    estado.sinExportar = false;
    try {
      const crudo = sessionStorage.getItem("ollamaClient.charla");
      if (crudo) {
        const guardado = JSON.parse(crudo);
        if (guardado && typeof guardado === "object") {
          guardado.sinExportar = false;
          sessionStorage.setItem("ollamaClient.charla", JSON.stringify(guardado));
        }
      }
    } catch {
      // Si la copia no se puede leer, la charla en pantalla ya quedó exportada.
    }
    modal.show();
  } catch {
    mostrarError("No se pudo guardar el archivo.");
  } finally {
    actualizarBotonExportar();
  }
}

btnExportar.addEventListener("click", exportarCharla);

let avisoCopiado = 0;
btnCopiar.addEventListener("click", async () => {
  let copiado = false;
  try {
    await navigator.clipboard.writeText(campoRuta.value);
    copiado = true;
  } catch {
    campoRuta.focus();
    campoRuta.select();
    try {
      copiado = document.execCommand("copy");
    } catch {
      copiado = false;
    }
  }

  if (!copiado)
    return;

  btnCopiar.textContent = "¡Copiado!";
  clearTimeout(avisoCopiado);
  avisoCopiado = setTimeout(() => {
    btnCopiar.textContent = "Copiar ruta";
  }, 1500);
});

window.actualizarBotonExportar = actualizarBotonExportar;
window.exportarCharla = exportarCharla;
actualizarBotonExportar();
})();
