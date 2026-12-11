# Servidor MCP

Ghamusinos expone tus datos de entrenamiento a clientes MCP (Claude Code, Claude Desktop, claude.ai y cualquier otro cliente compatible) en `https://<dominio>/mcp`. El diseño está en la [ADR 0005](../decisions/0005-mcp-server.md).

## Crear un token

1. En la app, abre **Perfil → Acceso para clientes MCP**.
2. Pon un nombre que identifique dónde lo usarás (por ejemplo «Claude Code en el portátil»), elige el permiso y la caducidad, y pulsa **Crear token**.
3. Copia el token (`ghm_…`). **Solo se muestra una vez**: Ghamusinos guarda su huella SHA-256, no el token.

| Permiso | Qué permite |
| --- | --- |
| Solo lectura | Las herramientas de consulta. Las de escritura aparecen en la lista, pero al llamarlas devuelven un error que lo explica. |
| Lectura y escritura | Todo lo anterior, más crear y modificar sesiones planificadas, bloques y carreras. Nunca borrar. |

La caducidad por defecto es de 90 días; también hay 30 días, 1 año y sin caducidad. Puedes tener hasta 20 tokens activos. **Revocar** un token lo invalida en la siguiente petición.

## Conectar un cliente

### Claude Code

```bash
claude mcp add --transport http ghamusinos https://<dominio>/mcp \
  --header "Authorization: Bearer ghm_…"
```

La tarjeta de Perfil muestra este comando con tu dominio y tu token. Comprueba la conexión con `/mcp` dentro de Claude Code.

### Claude Desktop y claude.ai

Añade un **conector personalizado** con la URL `https://<dominio>/mcp` y la cabecera `Authorization: Bearer ghm_…`. Claude llama a los conectores remotos desde la nube de Anthropic, así que `/mcp` tiene que ser accesible desde internet (en el despliegue de referencia, Caddy en `ghamusinos.es`).

### Otros clientes

- Transporte: Streamable HTTP, sin estado. Cada petición es un `POST /mcp` con `Authorization: Bearer ghm_…`; no hay `Mcp-Session-Id`, y `GET` y `DELETE` responden 405.
- Respuestas en JSON (`application/json`), no en SSE.
- Sin OAuth por ahora: el token se envía como cabecera fija.

## Herramientas

| Herramienta | Permiso | Qué devuelve |
| --- | --- | --- |
| `get_profile` | lectura | FC máxima y umbral, FTP, nivel y zona horaria del atleta. |

El resto del catálogo llega en #373 (lectura) y #374 (escritura). Todas actúan sobre el dueño del token. Las fechas van en ISO 8601 en la zona horaria del atleta; las distancias, en metros, y las duraciones, en segundos, salvo que el nombre del campo diga otra cosa.

## Errores y límites

| Situación | Respuesta |
| --- | --- |
| Sin token, token desconocido, revocado o caducado, o usuario bloqueado | HTTP 401 con `WWW-Authenticate: Bearer`. No se distingue el motivo. |
| Más de 60 llamadas por minuto con el mismo token (ráfaga de 20) | HTTP 429 con `Retry-After`. |
| Token de solo lectura llamando a una herramienta de escritura | Resultado de herramienta con `isError: true` y la explicación. |
| Argumentos no válidos o dato inexistente | Resultado con `isError: true` y un mensaje en español que el modelo puede usar. |
| Fallo interno | Resultado con `isError: true` y un mensaje genérico; el detalle solo va al log. |

## Registro

Cada llamada deja una línea `mcp tool call` con la herramienta, el `user_id`, el prefijo del token (`ghm_` y 4 caracteres), el resultado y la duración. Nunca se registran los argumentos, la salida ni el token.

## Endpoints de gestión

Detrás de la sesión de Clerk, igual que el resto de `/api/v1`. Un token MCP no sirve aquí.

| Método y ruta | Qué hace |
| --- | --- |
| `GET /api/v1/me/tokens` | Lista tus tokens, revocados incluidos, sin secreto ni huella. |
| `POST /api/v1/me/tokens` | Crea uno. Cuerpo `{"name", "scope": "read"\|"write", "expires_in": "30d"\|"90d"\|"1y"\|"never"}`. Responde 201 con el token y su `secret`, con `Cache-Control: no-store`. 422 si el cuerpo no es válido; 409 si ya tienes 20 activos. |
| `DELETE /api/v1/me/tokens/{id}` | Revoca. 204; 404 si no existe, no es tuyo o ya estaba revocado. |
