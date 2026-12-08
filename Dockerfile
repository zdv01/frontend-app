# ---------- Etapa 1: build (compila React + Vite a archivos estáticos) ----------
FROM node:22-alpine AS build
WORKDIR /app

# Se copian primero los manifiestos para aprovechar la caché de dependencias
COPY package.json package-lock.json ./
RUN npm ci

# Copia el código fuente (lo excluido en .dockerignore no entra, incluidos .env y node_modules)
COPY . .

# Las variables VITE_* se hornean en tiempo de compilación (pasan desde docker-compose.yml)
ARG VITE_APP_NAME=SportManager
ARG VITE_API_URL=http://localhost:8181
ARG VITE_GESTION_API_URL=http://localhost:8182/api
ARG VITE_GESTION_SOCKET_URL=http://localhost:8182
ARG VITE_USE_MOCKS=false
ARG VITE_FIREBASE_API_KEY=""
ARG VITE_FIREBASE_AUTH_DOMAIN=""
ARG VITE_FIREBASE_PROJECT_ID=""
ARG VITE_FIREBASE_APP_ID=""
ARG VITE_EPAYCO_PUBLIC_KEY=""

# Compila la aplicación a /app/dist
RUN npm run build

# ---------- Etapa 2: runtime (nginx ligero sirviendo solo /app/dist) ----------
FROM nginx:alpine AS runtime

# Configuración con fallback SPA para React Router
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Trae únicamente el bundle estático compilado en la etapa anterior
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
