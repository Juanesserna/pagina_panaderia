# Backend · Al Horno

Express + PostgreSQL. Arquitectura por capas: `domain` (reglas) → `application`
(casos de uso) → `infrastructure` (repositorios: memoria o Postgres) → `presentation` (rutas HTTP).
`src/main/container.js` es el único lugar donde se conectan las piezas.

## Puesta en marcha

1. Instala dependencias: `npm install`
2. Copia `.env.example` como `.env` y pon la contraseña de **tu PostgreSQL local** en `DATABASE_URL`.
   El `.env` no se sube a git. Nunca pongas contraseñas en el `.env.example` ni en el chat.
3. Crea la base local con los scripts: `npm run db:reset`
4. Arranca: `npm run dev` → revisa `http://localhost:3000/health/db` (debe decir `ok`).

Sin `DATABASE_URL` el backend arranca igual, con los datos en memoria (se pierden al reiniciar).

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga automática |
| `npm run db:reset` | Borra y crea la base **local** con `database/01…NN`. No toca Supabase (se niega si la URL no es localhost) |
| `npm test` | Tests. Los de la base se saltan si no hay `TEST_DATABASE_URL` |
| `npm run lint` | ESLint |

Tests contra la base local (PowerShell):

```powershell
$env:TEST_DATABASE_URL = "postgresql://postgres:TU_CLAVE_LOCAL@localhost:5432/alhorno_dev"; npm test
```

## La base de datos

- **Los scripts de `database/` son la única fuente de verdad.** Nombres de tablas y columnas
  salen de ahí. Nadie crea ni cambia tablas por su cuenta: un cambio = un script nuevo
  numerado (`09_...sql`) que se prueba con `npm run db:reset` y se revisa en el PR.
- Un script ya ejecutado en Supabase **no se edita**: se corrige con otro script.
- Los scripts corren en una transacción (`BEGIN … COMMIT`) y en UTF-8.
- En Supabase los corre una sola persona, con respaldo antes.

## Cómo conectar un módulo a Postgres

1. Crea el repositorio en `src/infrastructure/<modulo>/<Modulo>RepositoryPostgres.js` con
   **los mismos métodos** que el de memoria (el caso de uso no debe notar la diferencia).
2. Recibe `db` en el constructor y usa:
   ```js
   // Una consulta
   const { rows } = await this.db.consulta('SELECT … WHERE id_producto = $1', [id])

   // Varias escrituras que van juntas (venta + detalle, orden + historial…)
   await this.db.conTransaccion(async (tx) => {
     const { rows } = await tx.query('INSERT INTO tb_ventas (…) VALUES ($1, $2) RETURNING id_venta', [a, b])
     await tx.query('INSERT INTO tb_ventas_detalle (…) VALUES ($1, $2)', [rows[0].id_venta, c])
   })
   ```
3. En `container.js`: `db ? new XRepositoryPostgres({ db }) : new InMemoryXRepository()`.
4. Tests del repositorio en `tests/` con `{ skip: sinBase }` (mira `tests/db.test.js`).

### Reglas

- **Siempre parámetros** (`$1, $2…`). Nunca concatenes datos del usuario en el SQL.
- Si el caso de uso escribe en más de una tabla → `conTransaccion`.
- Convierte en el repositorio, no en el resto del código:
  - `estado` boolean ↔ `'Activo'` / `'Inactivo'` (lo que usa el frontend).
  - Nombres de columna `snake_case` ↔ propiedades `camelCase`.
  - `NUMERIC` y `count(*)` ya llegan como número (configurado en `db.js`).
- Ids numéricos (`id_cliente`, `id_empleado`, `id_producto`…). El documento va en `numero_documento`.
- Unidades: stock en `kg`, `L`, `und`; ficha técnica (por unidad de producto) en `g`, `ml`, `und`.
  Los triggers de `06_triggers_productos.sql` lo exigen.
- Un error de la base no se muestra al usuario tal cual: el manejador de errores responde
  "Error interno" y el detalle queda en el log del servidor.

## Producción (Supabase)

- `NODE_ENV=production` exige `DATABASE_URL`, un `JWT_SECRET` propio y `DATABASE_SSL` distinto de `off`;
  si falta algo, el servidor no arranca y dice qué.
- Conexión: cadena **Session pooler** de Supabase (*Connect → Direct*).
- `DATABASE_SSL=verify-full` con el certificado de Supabase en `DATABASE_SSL_CA`
  (*Database → Settings → SSL Configuration → Download certificate*).
