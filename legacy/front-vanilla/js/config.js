// Ajustes de la pestaña y modelos cargados. La charla sigue en index.html.
(function () {
  const CLAVE_AJUSTES = "ollamaClient.ajustes";
  const CLAVE_CHARLA = "ollamaClient.charla";

  const estado = window.estado ?? (window.estado = { mensajes: [], sinExportar: false });

  const selector = document.getElementById("selector-modelo");
  const cajaEstado = document.getElementById("estado-ollama");
  const textoOllama = document.getElementById("texto-ollama");
  const system = document.getElementById("system");
  const temperature = document.getElementById("temperature");
  const numCtx = document.getElementById("num-ctx");
  const pistaTemperature = document.getElementById("pista-temperature");
  const pistaCtx = document.getElementById("pista-ctx");
  const errorTemperature = document.getElementById("error-temperature");
  const errorNumCtx = document.getElementById("error-num-ctx");
  const form = document.getElementById("form-ajustes");
  const avisoGuardado = document.getElementById("aviso-guardado");
  const cuerpoPs = document.getElementById("cuerpo-ps");
  const vacioPs = document.getElementById("vacio-ps");
  const errorPs = document.getElementById("error-ps");
  const tablaPs = document.getElementById("tabla-ps");
  const btnActualizar = document.getElementById("btn-actualizar");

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

  function leerCharla() {
    try {
      const datos = JSON.parse(sessionStorage.getItem(CLAVE_CHARLA) || "null");
      if (!datos || typeof datos !== "object" || !Array.isArray(datos.mensajes))
        return null;
      return datos;
    } catch {
      return null;
    }
  }

  function cargarCharlaEnEstado() {
    const datos = leerCharla();
    if (!datos)
      return null;
    estado.mensajes = datos.mensajes
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role, content: m.content }));
    estado.sinExportar = !!datos.sinExportar;
    return typeof datos.modelo === "string" ? datos.modelo : null;
  }

  const modeloCharla = cargarCharlaEnEstado();

  function pintarAjustes() {
    const ajustes = leerAjustes();
    system.value = ajustes.system;
    temperature.value = ajustes.temperature === null ? "" : String(ajustes.temperature);
    const contexto = ajustes.num_ctx === null ? "" : String(ajustes.num_ctx);
    numCtx.value = [...numCtx.options].some((opcion) => opcion.value === contexto) ? contexto : "";
  }

  function leerTemperatura(texto) {
    const limpio = texto.trim().replace(",", ".");
    if (limpio === "")
      return { ok: true, valor: null };
    if (!/^\d+(\.\d+)?$/.test(limpio))
      return { ok: false, valor: null };
    const n = Number(limpio);
    if (n < 0 || n > 2)
      return { ok: false, valor: null };
    return { ok: true, valor: n };
  }

  const contextos = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768];

  function leerNumCtx(texto) {
    const limpio = texto.trim();
    if (limpio === "")
      return { ok: true, valor: null };
    const n = Number(limpio);
    if (!contextos.includes(n))
      return { ok: false, valor: null };
    return { ok: true, valor: n };
  }

  function marcarCampo(campo, pista, error, ok, mensaje) {
    campo.classList.toggle("invalido", !ok);
    campo.setAttribute("aria-invalid", ok ? "false" : "true");
    pista.classList.toggle("d-none", !ok);
    error.classList.toggle("d-none", ok);
    error.textContent = ok ? "" : mensaje;
  }

  function validar() {
    const t = leerTemperatura(temperature.value);
    const c = leerNumCtx(numCtx.value);
    marcarCampo(temperature, pistaTemperature, errorTemperature, t.ok, "Debe ser un número entre 0 y 2.");
    marcarCampo(numCtx, pistaCtx, errorNumCtx, c.ok, "Elige un valor de la lista, hasta 32768.");
    if (!t.ok || !c.ok)
      return null;
    return { temperature: t.valor, num_ctx: c.valor };
  }

  function guardarAjustes(evento) {
    evento.preventDefault();
    avisoGuardado.textContent = "";
    const numeros = validar();
    if (!numeros)
      return;
    sessionStorage.setItem(CLAVE_AJUSTES, JSON.stringify({
      system: system.value,
      temperature: numeros.temperature,
      num_ctx: numeros.num_ctx,
    }));
    avisoGuardado.textContent = "Guardado.";
  }

  function formatoTamano(bytes) {
    if (typeof bytes !== "number" || !Number.isFinite(bytes))
      return "";
    const unidades = ["B", "KB", "MB", "GB", "TB"];
    let valor = bytes;
    let i = 0;
    while (valor >= 1000 && i < unidades.length - 1) {
      valor /= 1000;
      i++;
    }
    const decimales = i === 0 || valor >= 10 ? 0 : 1;
    return valor.toFixed(decimales) + " " + unidades[i];
  }

  function formatoExpira(iso) {
    if (typeof iso !== "string" || !iso)
      return "";
    const fecha = new Date(iso);
    if (Number.isNaN(fecha.getTime()))
      return "";
    const diff = fecha.getTime() - Date.now();
    if (diff <= 0)
      return "expirado";
    const minutos = Math.round(diff / 60000);
    if (minutos < 1)
      return "en menos de 1 minuto";
    if (minutos === 1)
      return "en 1 minuto";
    if (minutos < 60)
      return "en " + minutos + " minutos";
    const horas = Math.round(minutos / 60);
    if (horas === 1)
      return "en 1 hora";
    if (horas < 48)
      return "en " + horas + " horas";
    const dias = Math.round(horas / 24);
    return dias === 1 ? "en 1 día" : "en " + dias + " días";
  }

  function celda(texto) {
    const td = document.createElement("td");
    td.textContent = texto;
    return td;
  }

  function pintarPs(modelos) {
    errorPs.textContent = "";
    errorPs.classList.add("d-none");
    cuerpoPs.replaceChildren();
    if (!modelos.length) {
      tablaPs.classList.add("d-none");
      vacioPs.classList.remove("d-none");
      return;
    }
    vacioPs.classList.add("d-none");
    tablaPs.classList.remove("d-none");
    for (const modelo of modelos) {
      if (!modelo || typeof modelo !== "object")
        continue;
      const nombre = (typeof modelo.name === "string" && modelo.name)
        || (typeof modelo.model === "string" && modelo.model)
        || "";
      const fila = document.createElement("tr");
      fila.append(
        celda(nombre),
        celda(formatoTamano(modelo.size)),
        celda(formatoTamano(modelo.size_vram)),
        celda(typeof modelo.context_length === "number" ? String(modelo.context_length) : ""),
        celda(formatoExpira(modelo.expires_at)),
      );
      cuerpoPs.append(fila);
    }
    if (!cuerpoPs.children.length) {
      tablaPs.classList.add("d-none");
      vacioPs.classList.remove("d-none");
    }
  }

  function pintarErrorPs(mensaje) {
    tablaPs.classList.add("d-none");
    vacioPs.classList.add("d-none");
    cuerpoPs.replaceChildren();
    errorPs.textContent = mensaje;
    errorPs.classList.remove("d-none");
  }

  function pintarEstado(datos) {
    const activo = datos.ollama === "activo" || datos.ollama === "iniciado";
    cajaEstado.classList.toggle("inactivo", !activo);
    textoOllama.textContent = activo ? "Ollama conectado" : "Ollama no responde";
    return activo;
  }

  function guardarModelo(nombre) {
    const actual = leerCharla() ?? {
      mensajes: estado.mensajes.map((m) => ({ role: m.role, content: m.content })),
      sinExportar: !!estado.sinExportar,
      modelo: nombre,
    };
    actual.modelo = nombre;
    sessionStorage.setItem(CLAVE_CHARLA, JSON.stringify(actual));
  }

  async function cargarModelos(preferido) {
    selector.replaceChildren();
    selector.disabled = true;
    try {
      const modelos = await window.api.obtenerModelos();
      const nombres = modelos
        .map((m) => (typeof m?.name === "string" && m.name) || (typeof m?.model === "string" && m.model) || "")
        .filter(Boolean);
      if (!nombres.length)
        return;
      for (const nombre of nombres) {
        const opcion = document.createElement("option");
        opcion.value = nombre;
        opcion.textContent = nombre;
        selector.append(opcion);
      }
      if (preferido && nombres.includes(preferido))
        selector.value = preferido;
      selector.disabled = false;
    } catch {
      selector.disabled = true;
    }
  }

  async function cargarPs() {
    btnActualizar.disabled = true;
    try {
      const modelos = await window.api.obtenerPs();
      pintarPs(modelos);
    } catch (error) {
      const mensaje = error instanceof Error && error.message
        ? error.message
        : "No se pudieron leer los modelos en memoria.";
      pintarErrorPs(mensaje);
    } finally {
      btnActualizar.disabled = false;
    }
  }

  async function iniciar() {
    pintarAjustes();
    let activo = false;
    let detalle = "No se pudo consultar el estado de Ollama.";
    try {
      const datos = await window.api.obtenerEstado();
      activo = pintarEstado(datos);
      if (typeof datos.detalle === "string" && datos.detalle)
        detalle = datos.detalle;
    } catch {
      activo = pintarEstado({ ollama: "inactivo" });
    }

    if (!activo) {
      selector.disabled = true;
      btnActualizar.disabled = true;
      pintarErrorPs(detalle);
      return;
    }

    await cargarModelos(modeloCharla);
    await cargarPs();
  }

  temperature.addEventListener("input", () => {
    avisoGuardado.textContent = "";
    const t = leerTemperatura(temperature.value);
    marcarCampo(temperature, pistaTemperature, errorTemperature, t.ok, "Debe ser un número entre 0 y 2.");
  });

  numCtx.addEventListener("change", () => {
    avisoGuardado.textContent = "";
    const c = leerNumCtx(numCtx.value);
    marcarCampo(numCtx, pistaCtx, errorNumCtx, c.ok, "Elige un valor de la lista, hasta 32768.");
  });

  system.addEventListener("input", () => {
    avisoGuardado.textContent = "";
  });

  selector.addEventListener("change", () => {
    guardarModelo(selector.value);
  });

  form.addEventListener("submit", guardarAjustes);
  btnActualizar.addEventListener("click", cargarPs);
  iniciar();
})();
