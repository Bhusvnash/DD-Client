// Dibuja la charla y el estado de Ollama. No llama a la API.
(function () {

  const listaMensajes = document.getElementById("mensajes");
  const selectorModelo = document.getElementById("selector-modelo");
  const avisoModelos = document.getElementById("aviso-modelos");
  const avisoOllama = document.getElementById("aviso-ollama");
  const detalleOllama = document.getElementById("detalle-ollama");
  const cajaEstado = document.getElementById("estado-ollama");
  const textoOllama = document.getElementById("texto-ollama");
  const btnEnviar = document.getElementById("btn-enviar");
  const btnDetener = document.getElementById("btn-detener");

  function cercaDelFinal() {
    return listaMensajes.scrollHeight - listaMensajes.scrollTop - listaMensajes.clientHeight < 120;
  }

  function bajarSiHaceFalta(estabaAbajo) {
    if (estabaAbajo)
      listaMensajes.scrollTop = listaMensajes.scrollHeight;
  }

  function crearMensaje(mensaje) {
    const articulo = document.createElement("article row");
    const rol = document.createElement("div col-8");
    rol.className = "rol";

    if (mensaje.role === "user") {
      articulo.className = "msg msg-usuario";
      rol.textContent = "Usuario";
      const texto = document.createElement("p");
      texto.className = "texto-usuario";
      texto.textContent = mensaje.content;
      articulo.append(rol, texto);
      return articulo;
    }

    articulo.className = "msg msg-asistente";
    rol.classList.add("rol-asistente");
    rol.textContent = "Asistente";
    const cuerpo = document.createElement("div");
    cuerpo.className = "cuerpo-asistente";
    llenarCuerpo(cuerpo, mensaje);
    articulo.append(rol, cuerpo);
    return articulo;
  }

  function llenarCuerpo(cuerpo, mensaje) {
    cuerpo.replaceChildren(window.markdown.renderizarMarkdown(mensaje.content));
    if (mensaje.error) {
      const aviso = document.createElement("p");
      aviso.className = "error-respuesta";
      aviso.textContent = mensaje.error;
      cuerpo.append(aviso);
    }
  }

  function pintarCharla() {
    const abajo = cercaDelFinal();
    listaMensajes.replaceChildren(...window.estado.mensajes.map(crearMensaje));
    bajarSiHaceFalta(abajo);
  }

  function actualizarUltimoAsistente() {
    const mensaje = [...window.estado.mensajes].reverse().find((m) => m.role === "assistant");
    if (!mensaje)
      return;
    const abajo = cercaDelFinal();
    let articulo = listaMensajes.querySelector(".msg-asistente:last-child");
    const ultimo = window.estado.mensajes[window.estado.mensajes.length - 1];
    if (!articulo || ultimo !== mensaje) {
      articulo = crearMensaje(mensaje);
      listaMensajes.append(articulo);
    } else {
      const cuerpo = articulo.querySelector(".cuerpo-asistente");
      llenarCuerpo(cuerpo, mensaje);
    }
    bajarSiHaceFalta(abajo);
  }

  function agregarMensajeUsuario(mensaje) {
    const abajo = cercaDelFinal();
    listaMensajes.append(crearMensaje(mensaje));
    bajarSiHaceFalta(abajo || true);
  }

  function pintarEstadoOllama(datos) {
    const activo = datos.ollama === "activo" || datos.ollama === "iniciado";
    cajaEstado.classList.toggle("inactivo", !activo);
    textoOllama.textContent = activo ? "Ollama conectado" : "Ollama no responde";
    avisoOllama.classList.toggle("d-none", activo);
    if (!activo)
      detalleOllama.textContent = datos.detalle || "No se pudo iniciar Ollama.";
    return activo;
  }

  function pintarModelos(modelos, preferido) {
    const nombres = modelos
      .map((m) => (typeof m?.name === "string" && m.name) || (typeof m?.model === "string" && m.model) || "")
      .filter(Boolean);

    selectorModelo.replaceChildren();
    if (nombres.length === 0) {
      avisoModelos.classList.remove("d-none");
      return false;
    }

    avisoModelos.classList.add("d-none");
    for (const nombre of nombres) {
      const opcion = document.createElement("option");
      opcion.value = nombre;
      opcion.textContent = nombre;
      selectorModelo.append(opcion);
    }

    if (preferido && nombres.includes(preferido))
      selectorModelo.value = preferido;
    else
      selectorModelo.selectedIndex = 0;
    return true;
  }

  function actualizarControles({ activo, hayModelos, generando }) {
    const puedeEnviar = activo && hayModelos && !generando;
    selectorModelo.disabled = generando || !activo || !hayModelos;
    btnEnviar.disabled = !puedeEnviar;
    btnDetener.classList.toggle("d-none", !generando);
    listaMensajes.setAttribute("aria-busy", generando ? "true" : "false");
  }

  window.ui = {
    pintarCharla,
    actualizarUltimoAsistente,
    agregarMensajeUsuario,
    pintarEstadoOllama,
    pintarModelos,
    actualizarControles,
  };
})();
