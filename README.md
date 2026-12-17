# Search Service

Trabajo final de IAW: registra sitios, los crawlea con la frecuencia configurada, guarda una "foto" (snapshot) por corrida y permite buscar en los documentos extraídos.

## Arquitectura

| Servicio | Qué hace |
|---|---|
| `api` (NestJS) | Administración (`/api/*`, con token de Auth0), búsqueda pública (`/search`, con la API key de la cuenta) y sirve el front en Angular |
| `crawler` (NestJS) | Job programado: toma los sitios vencidos, los recorre y guarda los documentos |
| `mongo` | Base compartida (índice `$text`) |

`api` y `crawler` salen del mismo código y la misma imagen, y se comunican a través de la base.

## Usar el endpoint de búsqueda

```bash
curl -H "Authorization: <API key>" "https://<dominio>/search?q=palabra1+palabra2"
```

Cada cuenta tiene una sola API key: se genera desde la pantalla **Búsqueda** y se muestra completa una única vez (se guarda solo su hash). Si se pierde, se genera otra y la anterior deja de funcionar.

Busca en la última corrida completada de todos los sitios de la cuenta; con `&site=<id>` se limita a uno. Devuelve hasta 50 documentos ordenados por relevancia, cada uno con su `site` (`_id` y `name`). Alcanza con que contengan una de las palabras; con `"comillas"` se exige la frase exacta.

## Snippets

Son funciones JavaScript. `response.$` es [cheerio](https://cheerio.js.org) con la página cargada y `request.url` es su URL.

```js
function extract(request, response) {
  let $ = response.$;
  return [{ name: $('title').text(), url: request.url, description: $('p').text() }];
}
```

El *page resolver* es opcional y devuelve la lista de links a seguir. Si está vacío se siguen todos los `<a href>`. Siempre se queda dentro del mismo dominio, hasta 200 páginas por corrida.

La profundidad cuenta los niveles incluyendo el home: con 2 se visitan el home y las páginas que enlaza.

## Configurar Auth0

1. *Applications → Create Application → Single Page Application*. En **Allowed Callback URLs**, **Allowed Logout URLs** y **Allowed Web Origins** poner `http://localhost:4200` y el dominio de producción.
2. *Applications → APIs → Create API* con identifier `https://search-service/api` (RS256).
3. En la aplicación, pestaña **Connections**, habilitar `google-oauth2`.
4. Completar `frontend/src/environments/environment.ts` (domain, clientId, audience).
5. El back usa las variables `AUTH0_DOMAIN` y `AUTH0_AUDIENCE`.

## Desarrollo local

Requiere Node 24 y Docker.

```bash
docker run -d --name search-mongo -p 127.0.0.1:27017:27017 mongo:8

cd backend
cp .env.example .env
npm install
npm run start:dev             # api en :3000
npm run start:crawler         # en otra terminal

cd frontend
npm install
npm start                     # http://localhost:4200
```

Tests del crawler: `cd backend && npm test`.

## Deploy en Coolify

1. **+ New → Public Repository** y pegar la URL del repo.
2. Build pack **Docker Compose**, Base Directory `/`, Docker Compose Location `/docker-compose.yml`.
3. En *Environment Variables* cargar `AUTH0_DOMAIN` y `AUTH0_AUDIENCE`.
4. Asignar el dominio al servicio `api`, puerto `3000`.
5. **Deploy**, y agregar ese dominio en las URLs de la aplicación de Auth0.

Auth0 exige HTTPS (o `localhost`): el dominio tiene que ser `https://`.

## Limitaciones conocidas

- Los snippets corren con `node:vm`, que **no es un sandbox de seguridad**: solo deberían registrar sitios personas de confianza. Se ejecutan en el contenedor `crawler`, que no tiene credenciales de Auth0.
- El crawler puede pedir direcciones de la red interna si alguien las registra.
- Los sitios se recorren de a uno, y no se borran las corridas viejas.
- No ejecuta JavaScript de las páginas: un sitio que renderiza todo en el navegador devuelve poco contenido.
