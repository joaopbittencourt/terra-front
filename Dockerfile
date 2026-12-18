# Multi-stage Dockerfile for building and serving the Angular app with nginx

# 1) Build stage
FROM node:22-alpine AS build
WORKDIR /app

# Instalação reprodutível: falha se package-lock.json estiver ausente ou desatualizado
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Copy source and build
COPY . .
RUN npm run build -- --configuration=production

# 2) Serve stage (nginx sem root, escutando na porta 8080)
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

# Copy built files from builder. Angular output goes to dist/<projectName>/browser
COPY --from=build --chown=nginx:nginx /app/dist/Terra/browser /usr/share/nginx/html

# Custom nginx config (SPA fallback + cabeçalhos de segurança)
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
