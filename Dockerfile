FROM nginx:alpine

# Copy custom Nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy static frontend web game assets
COPY . /usr/share/nginx/html

# Clean up unwanted files from target web directory
RUN rm -f /usr/share/nginx/html/Dockerfile \
    /usr/share/nginx/html/nginx.conf \
    /usr/share/nginx/html/cloudbuild.yaml \
    /usr/share/nginx/html/README.md \
    /usr/share/nginx/html/DESIGN.md

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]
