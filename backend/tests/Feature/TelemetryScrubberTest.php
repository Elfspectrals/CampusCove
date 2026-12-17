<?php

namespace Tests\Feature;

use App\Exceptions\ApiRejectedException;
use App\Support\TelemetryScrubber;
use Sentry\Breadcrumb;
use Sentry\Event;
use Sentry\ExceptionDataBag;
use Sentry\Frame;
use Sentry\Stacktrace;
use Sentry\Tracing\Span;
use Sentry\UserDataBag;
use Tests\TestCase;

class TelemetryScrubberTest extends TestCase
{
    public function test_reports_are_scrubbed_and_never_read_a_request_body(): void
    {
        // phpunit.xml wins over a DSN that the dev container copied into .env: tests never report
        $this->assertEmpty(config('sentry.dsn'));
        $this->assertSame([TelemetryScrubber::class, 'beforeSend'], config('sentry.before_send'));
        $this->assertSame([TelemetryScrubber::class, 'beforeSend'], config('sentry.before_send_transaction'));
        $this->assertSame([TelemetryScrubber::class, 'beforeBreadcrumb'], config('sentry.before_breadcrumb'));
        $this->assertFalse(config('sentry.send_default_pii'));
        $this->assertFalse(config('sentry.data_collection.stack_frame_variables'));
        $this->assertSame([], config('sentry.data_collection.http_bodies'));
        $this->assertSame('off', config('sentry.data_collection.cookies.mode'));
        $this->assertSame('off', config('sentry.data_collection.url_query_params.mode'));
        $this->assertSame('allowList', config('sentry.data_collection.http_headers.mode'));
        $this->assertSame([ApiRejectedException::class], config('sentry.ignore_exceptions'));
    }

    public function test_stack_frames_lose_the_function_arguments_that_carry_headers_and_passwords(): void
    {
        $frame = new Frame('MakesHttpRequests::json', '/vendor/laravel/framework/MakesHttpRequests.php', 471, null, null, [
            'uri' => '/api/admin/housing/units/missing',
            'headers' => ['Authorization' => 'Bearer 55|plain-api-token'],
            'data' => ['password' => 'hunter22'],
        ]);
        $event = Event::createEvent();
        $event->setExceptions([new ExceptionDataBag(new \RuntimeException('boom'), new Stacktrace([$frame]))]);

        TelemetryScrubber::beforeSend($event);

        $this->assertSame([], $frame->getVars());
    }

    public function test_an_error_report_keeps_no_secret_header_body_query_string_or_user(): void
    {
        $event = Event::createEvent();
        $event->setUser(UserDataBag::createFromUserIpAddress('203.0.113.7'));
        $event->setRequest([
            'method' => 'POST',
            'url' => 'http://localhost:8000/api/password/reset?token=plain-reset-token',
            'query_string' => 'token=plain-reset-token',
            'data' => ['email' => 'player@example.com', 'password' => 'hunter22'],
            'cookies' => ['laravel_session' => 'abc'],
            'headers' => [
                'Authorization' => ['Bearer 12|plain-api-token'],
                'X-Realtime-Secret' => ['shared-secret'],
                'X-Origin-Secret' => ['cloudflare-secret'],
                'X-Realtime-Client-Ip' => ['203.0.113.7'],
                'CF-Connecting-IP' => ['203.0.113.7'],
                'User-Agent' => ['Firefox'],
                'Accept' => ['application/json'],
            ],
        ]);
        $event->setExceptions([new ExceptionDataBag(new \RuntimeException('Stripe call to https://api.stripe.com/v1/checkout?session=cs_test_1 failed'))]);

        $clean = TelemetryScrubber::beforeSend($event);

        $this->assertNull($clean->getUser());
        $this->assertSame([
            'method' => 'POST',
            'url' => 'http://localhost:8000/api/password/reset',
            'headers' => ['User-Agent' => ['Firefox'], 'Accept' => ['application/json']],
        ], $clean->getRequest());
        $this->assertSame('Stripe call to https://api.stripe.com/v1/checkout failed', $clean->getExceptions()[0]->getValue());
    }

    public function test_breadcrumbs_and_spans_lose_their_query_strings(): void
    {
        $crumb = new Breadcrumb(Breadcrumb::LEVEL_INFO, Breadcrumb::TYPE_HTTP, 'http', null, [
            'url' => 'http://socket:3000/internal/housing?account=7',
            'http.query' => 'account=7',
            'method' => 'POST',
        ]);
        $span = new Span;
        $span->setDescription('GET https://api.stripe.com/v1/checkout/sessions?expand=line_items');
        $span->setData(['http.url' => 'https://api.stripe.com/v1/checkout/sessions?expand=line_items', 'http.query' => 'expand=line_items', 'http.response.status_code' => 200]);
        $transaction = Event::createTransaction();
        $transaction->setTransaction('/api/gems/orders/{order}');
        $transaction->setBreadcrumb([$crumb]);
        $transaction->setSpans([$span]);

        $clean = TelemetryScrubber::beforeSend($transaction);

        $this->assertSame(['url' => 'http://socket:3000/internal/housing', 'method' => 'POST'], $clean->getBreadcrumbs()[0]->getMetadata());
        $this->assertSame('GET https://api.stripe.com/v1/checkout/sessions', $span->getDescription());
        $this->assertSame('https://api.stripe.com/v1/checkout/sessions', $span->getData('http.url'));
        $this->assertNull($span->getData('http.query'));
        $this->assertSame(200, $span->getData('http.response.status_code'));
        $this->assertSame('/api/gems/orders/{order}', $clean->getTransaction());
    }

    public function test_an_artisan_command_breadcrumb_keeps_its_name_but_not_its_arguments(): void
    {
        $crumb = new Breadcrumb(Breadcrumb::LEVEL_INFO, Breadcrumb::TYPE_DEFAULT, 'artisan.command', 'Starting Artisan command: set-admin', [
            'input' => 'set-admin player@example.com',
        ]);

        $clean = TelemetryScrubber::beforeBreadcrumb($crumb);

        $this->assertSame('Starting Artisan command: set-admin', $clean->getMessage());
        $this->assertSame([], $clean->getMetadata());
    }
}
