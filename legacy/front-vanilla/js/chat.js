// Charla en memoria, streaming y avisos de descarte (RF-01 a RF-11).
(function () {
  const estado = window.estado ?? (window.estado = { mensajes: [], sinExportar: false });
  estado.generando = false;
  estado.controlador = null;

  const CLAVE_AJUSTES = "ollamaClient.ajustes";
  const CLAVE_CHARLA = "ollamaClient.charla";

  const formMensaje = document.getElementById("form-mensaje");
  const entrada = document.getElementById("entrada");
  const btnDetener = document.getElementById("btn-detener");
  const btnNueva = document.getElementById("btn-nueva");
  const btnReintentar = document.getElementById("btn-reintentar");
  const enlaceConfig = document.getElementById("enlace-config");
  const selectorModelo = document.getElementById("selector-modelo");
  const modalDescarte = new bootstrap.Modal(document.getElementById("modal-sin-exportar"));
  const btnExportarDescarte = document.getElementById("btn-exportar-descarte");
  const btnConfirmarDescarte = document.getElementById("btn-confirmar-descarte");

  let ollamaActivo = false;
  let hayModelos = false;
  let accionPendiente = null;
  let permitirSalida = false;
  let ultimoPintado = 0;
  let timerPintado = 0;

  function leerAjustes() {
    const vacio = { system: window.api.systemPorDefecto, temperature: null, num_ctx: null };
    const crudo = sessionStorage.getItem(CLAVE_AJUSTES);
    if (!crudo)
      return vacio;
    try {
      const datos = JSON.parse(crudo);
      if (!datos || typeof datos !== "object")
        return vacio;
      return {
        system: window.api.normalizarSystem(datos.system),
        temperature: typeof datos.temperature === "number" ? datos.temperature : null,
        num_ctx: typeof datos.num_ctx === "number" ? datos.num_ctx : null,
      };
    } catch {
      return vacio;
    }
  }

  function armarPeticion(mensajes) {
    const ajustes = leerAjustes();
    const peticion = {
      model: selectorModelo.value,
      messages: mensajes
        .filter((m) => typeof m.content === "string" && m.content.trim() !== "")
        .map((m) => ({ role: m.role, content: m.content })),
    };
    if (ajustes.system.trim())
      peticion.system = ajustes.system;

    const options = {};
    if (ajustes.temperature !== null)
      options.temperature = ajustes.temperature;
    if (ajustes.num_ctx !== null)
      options.num_ctx = ajustes.num_ctx;
    if (Object.keys(options).length)
      peticion.options = options;
    return peticion;
  }

  function guardarSnapshot() {
    sessionStorage.setItem(CLAVE_CHARLA, JSON.stringify({
      mensajes: estado.mensajes.map((m) => ({ role: m.role, content: m.content })),
      sinExportar: !!estado.sinExportar,
      modelo: selectorModelo.value,
    }));
  }

  function restaurarCharla() {
    const navegacion = performance.getEntriesByType("navigation")[0];
    const esRecarga = navegacion?.type === "reload";
    const crudo = sessionStorage.getItem(CLAVE_CHARLA);
    if (!crudo)
      return null;

    sessionStorage.removeItem(CLAVE_CHARLA);
    if (esRecarga)
      return null;

    try {
      const datos = JSON.parse(crudo);
      if (!datos || !Array.isArray(datos.mensajes))
        return null;
      estado.mensajes = datos.mensajes
        .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
        .map((m) => ({ role: m.role, content: m.content }));
      estado.sinExportar = !!datos.sinExportar;
      return typeof datos.modelo === "string" ? datos.modelo : null;
    } catch {
      return null;
    }
  }

  function hayCharlaSinExportar() {
    return !!estado.sinExportar && estado.mensajes.some((m) =>
      m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim() !== "");
  }

  function refrescarControles() {
    window.ui.actualizarControles({
      activo: ollamaActivo,
      hayModelos,
      generando: estado.generando,
    });
  }

  function programarPintado(forzar) {
    const ahora = performance.now();
    if (forzar || ahora - ultimoPintado >= 80) {
      clearTimeout(timerPintado);
      ultimoPintado = ahora;
      window.ui.actualizarUltimoAsistente();
      return;
    }
    clearTimeout(timerPintado);
    timerPintado = setTimeout(() => {
      ultimoPintado = performance.now();
      window.ui.actualizarUltimoAsistente();
    }, 80);
  }

  async function leerLineas(respuesta, asistente, signal) {
    const lector = respuesta.body.getReader();
    const decodificador = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await lector.read();
      if (done)
        break;
      buffer += decodificador.decode(value, { stream: true });
      const lineas = buffer.split(/\r?\n/);
      buffer = lineas.pop() ?? "";
      consumirLineas(lineas, asistente);
      if (signal.aborted)
        break;
    }

    buffer += decodificador.decode();
    if (buffer.trim())
      consumirLineas([buffer], asistente);
    programarPintado(true);
  }

  function consumirLineas(lineas, asistente) {
    let cambio = false;
    for (const linea of lineas) {
      const texto = linea.trim();
      if (!texto)
        continue;
      let obj;
      try {
        obj = JSON.parse(texto);
      } catch {
        continue;
      }
      if (typeof obj.error === "string" && obj.error) {
        asistente.error = obj.error;
        cambio = true;
        continue;
      }
      const trozo = obj.message && typeof obj.message.content === "string" ? obj.message.content : "";
      if (trozo) {
        asistente.content += trozo;
        estado.sinExportar = true;
        cambio = true;
      }
    }
    if (cambio)
      programarPintado(false);
  }

  async function enviarTexto() {
    const texto = entrada.value;
    if (estado.generando || !ollamaActivo || !hayModelos || texto.trim() === "")
      return;

    const usuario = { role: "user", content: texto };
    estado.mensajes.push(usuario);
    estado.sinExportar = true;
    entrada.value = "";
    entrada.style.height = "auto";
    window.ui.agregarMensajeUsuario(usuario);
    window.actualizarBotonExportar();

    const asistente = { role: "assistant", content: "" };
    const historial = estado.mensajes.slice();
    estado.mensajes.push(asistente);
    window.ui.actualizarUltimoAsistente();
    const controlador = new AbortController();
    estado.controlador = controlador;
    estado.generando = true;
    refrescarControles();

    try {
      const resp = await window.api.enviarChat(armarPeticion(historial), controlador.signal);
      if (!resp.ok || !resp.body) {
        let datos = {};
        try {
          datos = await resp.json();
        } catch {
          datos = {};
        }
        asistente.error = typeof datos.error === "string" ? datos.error : "No se pudo obtener la respuesta.";
        programarPintado(true);
        return;
      }

      await leerLineas(resp, asistente, controlador.signal);
    } catch (error) {
      if (error?.name === "AbortError")
        return;
      asistente.error = "Se cortó la conexión con Ollama.";
      programarPintado(true);
    } finally {
      if (!asistente.content.trim() && !asistente.error) {
        const indice = estado.mensajes.indexOf(asistente);
        if (indice >= 0)
          estado.mensajes.splice(indice, 1);
      }
      estado.generando = false;
      estado.controlador = null;
      window.ui.pintarCharla();
      window.actualizarBotonExportar();
      refrescarControles();
    }
  }

  function vaciarCharla() {
    if (estado.controlador) {
      estado.controlador.abort();
      estado.controlador = null;
    }
    estado.generando = false;
    estado.mensajes = [];
    estado.sinExportar = false;
    window.ui.pintarCharla();
    window.actualizarBotonExportar();
    refrescarControles();
    entrada.focus();
  }

  function pedirDescarte(accion) {
    accionPendiente = accion;
    modalDescarte.show();
  }

  async function cargarPagina(preferido) {
    try {
      const datos = await window.api.obtenerEstado();
      ollamaActivo = window.ui.pintarEstadoOllama(datos);
    } catch {
      ollamaActivo = window.ui.pintarEstadoOllama({
        ollama: "inactivo",
        detalle: "Ejecuta ollama server .",
      });
    }

    if (!ollamaActivo) {
      hayModelos = false;
      document.getElementById("aviso-modelos").classList.add("d-none");
      refrescarControles();
      return;
    }

    try {
      const modelos = await window.api.obtenerModelos();
      hayModelos = window.ui.pintarModelos(modelos, preferido || selectorModelo.value);
    } catch {
      hayModelos = false;
      document.getElementById("aviso-modelos").classList.remove("d-none");
    }
    refrescarControles();
  }

  formMensaje.addEventListener("submit", (evento) => {
    evento.preventDefault();
    enviarTexto();
  });

  entrada.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter" && !evento.shiftKey && !evento.isComposing) {
      evento.preventDefault();
      enviarTexto();
    }
  });

  entrada.addEventListener("input", () => {
    entrada.style.height = "auto";
    entrada.style.height = Math.min(entrada.scrollHeight, 160) + "px";
  });

  btnDetener.addEventListener("click", () => {
    estado.controlador?.abort();
  });

  btnNueva.addEventListener("click", () => {
    if (hayCharlaSinExportar())
      pedirDescarte("nueva");
    else
      vaciarCharla();
  });

  btnReintentar.addEventListener("click", () => {
    cargarPagina(selectorModelo.value);
  });

  enlaceConfig.addEventListener("click", () => {
    permitirSalida = true;
    guardarSnapshot();
  });

  btnExportarDescarte.addEventListener("click", () => {
    modalDescarte.hide();
    window.exportarCharla?.();
  });

  btnConfirmarDescarte.addEventListener("click", () => {
    const accion = accionPendiente;
    accionPendiente = null;
    modalDescarte.hide();
    if (accion === "recargar") {
      permitirSalida = true;
      estado.sinExportar = false;
      location.reload();
      return;
    }
    vaciarCharla();
  });

  window.addEventListener("keydown", (evento) => {
    const recarga = evento.key === "F5" || ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "r");
    if (!recarga || !hayCharlaSinExportar())
      return;
    evento.preventDefault();
    pedirDescarte("recargar");
  });

  window.addEventListener("beforeunload", (evento) => {
    if (permitirSalida || !hayCharlaSinExportar())
      return;
    evento.preventDefault();
    evento.returnValue = "";
  });

  document.getElementById("mensajes").addEventListener("click", async (evento) => {
    const boton = evento.target.closest(".btn-copiar");
    if (!boton)
      return;
    const codigo = boton.closest(".bloque-codigo")?.querySelector("code");
    const etiqueta = boton.querySelector(".btn-copiar-texto");
    if (!codigo || !etiqueta)
      return;

    const texto = codigo.textContent ?? "";
    let copiado = false;
    try {
      await navigator.clipboard.writeText(texto);
      copiado = true;
    } catch {
      copiado = false;
    }
    if (!copiado)
      return;

    etiqueta.textContent = "¡Copiado!";
    setTimeout(() => {
      etiqueta.textContent = "Copiar";
    }, 1500);
  });

  const modeloRestaurado = restaurarCharla();
  window.ui.pintarCharla();
  window.actualizarBotonExportar();
  const params = new URLSearchParams(location.search);
  if (params.get("nueva") === "1") {
    history.replaceState(null, "", "index.html");
    if (hayCharlaSinExportar())
      pedirDescarte("nueva");
    else
      vaciarCharla();
  }
  cargarPagina(modeloRestaurado);
})();
