# Wear Wisely frontend

The React/Vite client for Wear Wisely. It displays the clothing dashboard and searchable wardrobe, submits clothing CRUD requests with Axios, and sends optional images as multipart form data in the `image` field.

## Development

From the repository root:

```sh
npm --prefix Frontend ci
npm --prefix Frontend run dev
```

By default, the client calls `http://localhost:5000/api/clothes`. To use another backend, create a local `Frontend/.env` with:

```env
VITE_API_URL=http://localhost:5000/api/clothes
```

See the root [README](../README.md) for backend setup, MongoDB/GridFS configuration, API routes, test commands, and security notes.

## Checks

```sh
npm --prefix Frontend run lint
npm --prefix Frontend run build
```
