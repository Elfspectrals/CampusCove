<?php

use Illuminate\Console\Scheduling\Schedule;
use App\Http\Middleware\BlockBannedIps;
use App\Http\Middleware\DetectSuspiciousRequests;
use App\Http\Middleware\EnsureAccountIsActive;
use App\Http\Middleware\EnsureAccountIsAdmin;
use App\Http\Middleware\EnsureRealtimeServer;
use App\Http\Middleware\RequireCloudflareOrigin;
use App\Models\IpReputation;
use App\Models\SecurityEvent;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\HandleCors;
use Illuminate\Http\Request;
use Sentry\Laravel\Integration;
use Symfony\Component\HttpFoundation\Response;

$defaultAllowedOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
];

$envAllowedOrigins = env('CORS_ALLOWED_ORIGINS');
$allowedOrigins = is_string($envAllowedOrigins) && $envAllowedOrigins !== ''
    ? array_values(array_filter(array_map('trim', explode(',', $envAllowedOrigins))))
    : $defaultAllowedOrigins;

return Application::configure(basePath: dirname(__DIR__))
    ->withSchedule(function (Schedule $schedule): void {
        $schedule->command('housing:collect-taxes')->everyMinute();
        $schedule->command('market:close')->everyMinute()->withoutOverlapping();
        $schedule->command('sports:close-boards')->hourly();
        $schedule->command('accounts:purge-inactive')->dailyAt('04:00');
        // safety net behind the Stripe webhook; does nothing while Stripe is not configured
        $schedule->command('gems:reconcile')->everyTenMinutes()->withoutOverlapping();
        $schedule->command('model:prune', ['--model' => [SecurityEvent::class, IpReputation::class]])->dailyAt('04:30');
        $schedule->command('security:sync-cloudflare')->everyTenMinutes()->withoutOverlapping();
    })
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // In production only Caddy can reach PHP: trust its X-Forwarded-* so URLs are https
        // and the login throttle sees the player's IP, not the proxy's.
        $middleware->trustProxies(at: '*');
        // Empty inventory slots are sent as "" — keep them as strings for layout validation.
        $middleware->convertEmptyStringsToNull(except: [
            fn (Request $request) => $request->is('api/inventory/layout'),
        ]);
        $middleware->append(RequireCloudflareOrigin::class);
        $middleware->append(BlockBannedIps::class);
        $middleware->append(DetectSuspiciousRequests::class);
        $middleware->api(prepend: [
            HandleCors::class,
        ]);
        $middleware->alias([
            'admin' => EnsureAccountIsAdmin::class,
            'account.active' => EnsureAccountIsActive::class,
            'realtime' => EnsureRealtimeServer::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) use ($allowedOrigins): void {
        // unhandled exceptions go to GlitchTip when SENTRY_LARAVEL_DSN is set (config/sentry.php)
        Integration::handles($exceptions);
        $exceptions->respond(function (Response $response) use ($allowedOrigins): Response {
            if (request()->is('api/*') && request()->header('Origin')) {
                $origin = request()->header('Origin');
                if (in_array($origin, $allowedOrigins, true)) {
                    $response->headers->set('Access-Control-Allow-Origin', $origin);
                    $response->headers->set('Access-Control-Allow-Credentials', 'true');
                    $response->headers->set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
                    $response->headers->set('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept');
                }
            }

            return $response;
        });
    })->create();
