FROM php:8.3-cli-alpine

RUN apk add --no-cache \
    libpq-dev \
    icu-dev \
    libzip-dev \
    oniguruma-dev \
    libpng-dev \
    libjpeg-turbo-dev \
    git \
    unzip \
    $PHPIZE_DEPS \
    && docker-php-ext-configure pdo_pgsql \
    && docker-php-ext-configure gd --with-jpeg \
    && docker-php-ext-install -j$(nproc) pdo_pgsql pdo_mysql bcmath intl zip opcache gd \
    && pecl install pcov \
    && docker-php-ext-enable pcov \
    && apk del $PHPIZE_DEPS

# Code coverage for `make test-coverage` / `make test-all`. Off by default so the dev server pays nothing; the test
# command turns it on with `php -d pcov.enabled=1`.
RUN echo 'pcov.enabled=0' > /usr/local/etc/php/conf.d/zz-pcov.ini

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html

COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENTRYPOINT ["docker-entrypoint.sh"]

EXPOSE 8000

CMD ["sh", "-c", "composer install --no-interaction && php artisan key:generate --force && php artisan migrate --force && php artisan db:seed --class=ShopSeeder --force && php artisan db:seed --class=HousingUnitSeeder --force && php artisan housing:purge-legacy && php artisan serve --host=0.0.0.0 --port=8000"]
