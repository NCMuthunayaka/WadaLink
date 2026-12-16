FROM php:8.2-apache
RUN apt-get update && apt-get install -y --no-install-recommends libcurl4-openssl-dev \
    && docker-php-ext-install curl && rm -rf /var/lib/apt/lists/*
WORKDIR /var/www/html
COPY admin/index.php admin/login.php admin/logout.php ./
COPY admin/includes/ ./includes/
COPY admin/pages/ ./pages/
COPY admin/api/ ./api/
COPY admin/assets/ ./assets/
COPY deploy/admin-apache.conf /etc/apache2/conf-enabled/strict.conf
ENV WEDALINK_SESSION_DIR=/tmp/wedalink-sessions
