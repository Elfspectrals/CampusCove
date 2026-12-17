<?php

namespace App\Support;

use Sentry\Breadcrumb;
use Sentry\Event;
use Sentry\EventHint;
use Sentry\Stacktrace;
use Sentry\Tracing\Span;

/**
 * What an error or performance report may carry once it leaves the API for GlitchTip (docs/TELEMETRY.md), wired in
 * config/sentry.php. A request keeps its method, its path and a few harmless headers. It never keeps the body
 * (passwords), the query string (tokens), cookies, the user, Authorization, X-Realtime-Secret, X-Origin-Secret or a
 * client IP header. Headers are an allowlist: one added later stays out until someone decides it is safe. Stack
 * frames lose their function arguments, which can hold any of these.
 */
final class TelemetryScrubber
{
    /** Headers that say nothing about who the player is, lowercase. config/sentry.php reads it too. */
    public const SAFE_HEADERS = ['accept', 'accept-language', 'content-length', 'content-type', 'host', 'origin', 'user-agent'];

    /** A URL or an absolute path followed by its query string or fragment, wherever it sits in a text. */
    private const URL_WITH_QUERY = '~((?:https?://|/)[^\s?#"\'<>]*)[?#][^\s"\'<>]*~';

    public static function beforeSend(Event $event, ?EventHint $hint = null): ?Event
    {
        $event->setUser(null);

        $request = $event->getRequest();
        if ($request !== []) {
            $event->setRequest(array_filter([
                'method' => $request['method'] ?? null,
                'url' => isset($request['url']) ? self::stripQueries($request['url']) : null,
                'headers' => self::safeHeaders($request['headers'] ?? []),
            ]));
        }

        if ($event->getTransaction() !== null) {
            $event->setTransaction(self::stripQueries($event->getTransaction()));
        }
        if ($event->getMessage() !== null) {
            $event->setMessage(self::stripQueries($event->getMessage()));
        }
        foreach ($event->getExceptions() as $exception) {
            $exception->setValue(self::stripQueries($exception->getValue()));
            self::dropFrameVariables($exception->getStacktrace());
        }
        self::dropFrameVariables($event->getStacktrace());

        $event->setBreadcrumb(array_values(array_filter(array_map(
            static fn (Breadcrumb $crumb): ?Breadcrumb => self::beforeBreadcrumb($crumb),
            $event->getBreadcrumbs(),
        ))));

        foreach ($event->getSpans() as $span) {
            self::scrubSpan($span);
        }

        return $event;
    }

    public static function beforeBreadcrumb(Breadcrumb $crumb): ?Breadcrumb
    {
        // an Artisan command keeps its name (in the message), not its arguments: `set-admin` takes an e-mail
        $crumb = $crumb->withoutMetadata('input');
        if ($crumb->getMessage() !== null) {
            $crumb = $crumb->withMessage(self::stripQueries($crumb->getMessage()));
        }
        foreach ($crumb->getMetadata() as $key => $value) {
            if (self::isQueryKey((string) $key)) {
                $crumb = $crumb->withoutMetadata((string) $key);
            } elseif (is_string($value)) {
                $crumb = $crumb->withMetadata((string) $key, self::stripQueries($value));
            }
        }

        return $crumb;
    }

    public static function stripQueries(string $text): string
    {
        return preg_replace(self::URL_WITH_QUERY, '$1', $text) ?? $text;
    }

    private static function dropFrameVariables(?Stacktrace $stacktrace): void
    {
        foreach ($stacktrace?->getFrames() ?? [] as $frame) {
            $frame->setVars([]);
        }
    }

    private static function scrubSpan(Span $span): void
    {
        if ($span->getDescription() !== null) {
            $span->setDescription(self::stripQueries($span->getDescription()));
        }
        // setData merges into the span's data and cannot remove a key: a query key is emptied instead
        $data = [];
        foreach ($span->getData() as $key => $value) {
            if (self::isQueryKey((string) $key)) {
                $data[$key] = null;
            } elseif (is_string($value)) {
                $data[$key] = self::stripQueries($value);
            }
        }
        $span->setData($data);
    }

    private static function isQueryKey(string $key): bool
    {
        return in_array($key, ['http.query', 'http.fragment', 'url.query'], true) || str_starts_with($key, 'query.');
    }

    /**
     * @param  array<array-key, mixed>  $headers
     * @return array<array-key, mixed>
     */
    private static function safeHeaders(array $headers): array
    {
        return array_filter(
            $headers,
            static fn ($name): bool => in_array(strtolower((string) $name), self::SAFE_HEADERS, true),
            ARRAY_FILTER_USE_KEY,
        );
    }
}
