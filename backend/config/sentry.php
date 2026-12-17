<?php

use App\Exceptions\ApiRejectedException;
use App\Support\TelemetryScrubber;

/**
 * Error and performance reports to the self-hosted GlitchTip, which speaks the Sentry protocol (docs/TELEMETRY.md).
 * Off while SENTRY_LARAVEL_DSN is empty. Keys left out keep the package defaults (vendor/sentry/sentry-laravel/config).
 * Callables are [class, method] pairs so `php artisan config:cache` still works.
 */
return [

    'dsn' => env('SENTRY_LARAVEL_DSN', env('SENTRY_DSN')),

    // empty: APP_ENV
    'environment' => env('SENTRY_ENVIRONMENT'),

    // share of requests traced; errors are always sent
    'traces_sample_rate' => env('SENTRY_TRACES_SAMPLE_RATE') === null ? null : (float) env('SENTRY_TRACES_SAMPLE_RATE'),

    'send_default_pii' => false,

    // What the SDK may read at all. Function arguments are off: a stack frame would carry a request's headers or a
    // password passed to a method. TelemetryScrubber checks the same things again before a report leaves.
    'data_collection' => [
        'user_info' => false,
        'cookies' => ['mode' => 'off'],
        'http_headers' => ['mode' => 'allowList', 'terms' => TelemetryScrubber::SAFE_HEADERS],
        'http_bodies' => [],
        'url_query_params' => ['mode' => 'off'],
        'gen_ai' => ['inputs' => false, 'outputs' => false],
        'database_query_data' => false,
        'queues' => false,
        'stack_frame_variables' => false,
    ],

    'before_send' => [TelemetryScrubber::class, 'beforeSend'],
    'before_send_transaction' => [TelemetryScrubber::class, 'beforeSend'],
    'before_breadcrumb' => [TelemetryScrubber::class, 'beforeBreadcrumb'],

    // a business refusal (not enough coins, house taken...) is an answer to the player, not an error to fix
    'ignore_exceptions' => [ApiRejectedException::class],

    'ignore_transactions' => ['/up'],

];
