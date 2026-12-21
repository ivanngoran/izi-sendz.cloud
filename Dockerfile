# Site vitrine izi sendz — brique « Site web » du produit izi sendz dans IZI Care (Coolify).
# Mise en service : construction « Dockerfile », dossier « / », port 80, domaines izi-sendz.cloud et www.izi-sendz.cloud.
# GitHub Pages (CNAME) continue de fonctionner tant que les DNS n'ont pas basculé : ce fichier ne le gêne pas.

FROM alpine:3.20 AS build
WORKDIR /site
COPY . .
RUN rm -rf .git .github tools Dockerfile .dockerignore deploy CNAME *.md package.json
# IZI_ANALYTICS_SNIPPET : posée par IZI Care avant chaque déploiement (script d'audience, sans cookie).
ARG IZI_ANALYTICS_SNIPPET=""
RUN if [ -n "$IZI_ANALYTICS_SNIPPET" ]; then \
      find . -name '*.html' -exec sed -i "s#</head>#${IZI_ANALYTICS_SNIPPET}</head>#" {} + ; \
    fi

FROM nginx:1.29-alpine
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /site /usr/share/nginx/html
EXPOSE 80
