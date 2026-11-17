/**
 * Componente que renderiza un mensaje enviado por el usuario en el chat.
 */
// src/components/UserMessage.jsx

export default function UserMessage({ content }) {
  return (
    <article className="msg msg-usuario">
      <div className="rol">Usuario</div>
      <p className="texto-usuario">{content}</p>
    </article>
  )
}
