# The public website: static pages served by nginx, which also forwards /api and /media to the backend.
FROM nginx:1.27-alpine
ENV API_UPSTREAM=qmona-backend:4000 ADMIN_UPSTREAM=qmona-admin:3000
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY public /usr/share/nginx/html
