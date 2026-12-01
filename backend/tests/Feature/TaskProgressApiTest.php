<?php

namespace Tests\Feature;

use App\Enums\ActionCounter;
use App\Models\ItemDef;
use App\Services\AccountInventoryService;
use App\Services\ActionCounterService;
use App\Services\OrchardService;
use Database\Seeders\ShopSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Tests\Concerns\SetsWalletBalance;
use Tests\TestCase;

class TaskProgressApiTest extends TestCase
{
    use RefreshDatabase, SetsWalletBalance;

    private const SECRET = 'test-realtime-secret';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ShopSeeder::class);
        config(['services.realtime.secret' => self::SECRET]);
    }

    public function test_each_successful_pick_counts_one_apple(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->postJson('/api/orchard/pick', [], $headers)->assertOk();
        $this->travel(OrchardService::MIN_PICK_INTERVAL_MS)->milliseconds();
        $this->postJson('/api/orchard/pick', [], $headers)->assertOk();

        $this->assertSame(2, $this->applesPicked($player['account_id']));
        $this->assertSame([], $this->tiers($player['account_id']));
    }

    public function test_a_rejected_pick_counts_nothing(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_apple', 20);

        $this->postJson('/api/orchard/pick', [], $headers)->assertStatus(422)->assertJsonPath('code', 'basket_full');

        $this->assertSame(0, $this->applesPicked($player['account_id']));
    }

    public function test_the_hundredth_apple_reaches_the_first_orchard_tier_once(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->setApplesPicked($player['account_id'], 99);

        $this->postJson('/api/orchard/pick', [], $headers)->assertOk();
        $this->assertSame(100, $this->applesPicked($player['account_id']));
        $this->assertSame([['orchard', 1]], $this->tiers($player['account_id']));

        $this->travel(OrchardService::MIN_PICK_INTERVAL_MS)->milliseconds();
        $this->postJson('/api/orchard/pick', [], $headers)->assertOk();
        $this->assertSame([['orchard', 1]], $this->tiers($player['account_id']));
    }

    public function test_a_bump_past_two_thresholds_reaches_both_tiers(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');

        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::ApplesPicked, 1000);

        $this->assertSame([['orchard', 1], ['orchard', 2]], $this->tiers($player['account_id']));
    }

    public function test_a_tier_missed_earlier_is_recorded_at_the_next_bump(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $this->setApplesPicked($player['account_id'], 150);

        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::ApplesPicked);

        $this->assertSame([['orchard', 1]], $this->tiers($player['account_id']));
    }

    public function test_a_counter_never_goes_down(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');

        $this->expectException(InvalidArgumentException::class);
        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::ApplesPicked, 0);
    }

    public function test_selling_apples_counts_each_apple_sold(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_apple', 5);

        $this->postJson('/api/orchard/sell', ['quantity' => 6], $headers)->assertStatus(422);
        $this->assertSame(0, $this->counter($player['account_id'], ActionCounter::ApplesSold));

        $this->postJson('/api/orchard/sell', ['quantity' => 5], $headers)->assertOk();
        $this->assertSame(5, $this->counter($player['account_id'], ActionCounter::ApplesSold));
    }

    public function test_apples_sold_to_the_orchard_buyer_in_game_are_counted(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_apple', 4);

        $this->postJson('/api/zone/sell', ['zone' => 'orchard', 'area' => 'apple_buyer', 'code' => 'farm_apple', 'quantity' => 5], $headers)->assertStatus(422);
        $this->assertSame(0, $this->counter($player['account_id'], ActionCounter::ApplesSold));

        $this->postJson('/api/zone/sell', ['zone' => 'orchard', 'area' => 'apple_buyer', 'code' => 'farm_apple', 'quantity' => 4], $headers)->assertOk();
        $this->assertSame(4, $this->counter($player['account_id'], ActionCounter::ApplesSold));
    }

    public function test_each_bite_counts_one_food_eaten(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_apple', 1);

        $this->postJson('/api/survival/consume', ['code' => 'farm_apple'], $headers)->assertOk();
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::FoodEaten));
        $this->postJson('/api/survival/consume', ['code' => 'farm_apple'], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::FoodEaten));

        $this->postJson('/api/survival/consume', ['code' => 'farm_apple'], $headers)->assertStatus(422);
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::FoodEaten));
    }

    public function test_each_deposit_counts_once_whatever_the_amount(): void
    {
        $player = $this->registerAndCreditWallet(80, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->postJson('/api/bank/deposit', ['ref' => 'atm-1', 'amount' => 50], $headers)->assertOk();
        $this->postJson('/api/bank/deposit', ['ref' => 'atm-1', 'amount' => 50], $headers)->assertStatus(409);
        $this->postJson('/api/bank/deposit', ['ref' => 'atm-2', 'amount' => 31], $headers)->assertStatus(422);
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::AtmDeposits));

        $this->postJson('/api/bank/deposit', ['ref' => 'atm-3', 'amount' => 1], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::AtmDeposits));
    }

    public function test_each_finished_darts_game_counts_even_on_reward_cooldown(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->postJson('/api/pub/reward', ['game' => 'darts', 'placement' => 1, 'score' => 50], $headers)->assertOk()->assertJsonPath('cooldown', false);
        $this->postJson('/api/pub/reward', ['game' => 'darts', 'placement' => 2, 'score' => 10], $headers)->assertOk()->assertJsonPath('cooldown', true);
        $this->postJson('/api/pub/reward', ['game' => 'drink_fast', 'placement' => 1, 'score' => 9000], $headers)->assertOk();

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::DartsPlayed));
    }

    public function test_the_tenth_darts_game_reaches_the_first_darts_tier(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');

        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::DartsPlayed, 9);
        $this->assertSame([], $this->tiers($player['account_id']));
        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::DartsPlayed);

        $this->assertSame([['darts', 1]], $this->tiers($player['account_id']));
    }

    public function test_the_socket_is_told_once_when_a_tier_is_reached(): void
    {
        config(['services.realtime.url' => 'http://socket.test:3000']);
        Http::fake(['socket.test:3000/*' => Http::response(['ok' => true])]);
        $player = $this->registerAndCreditWallet(0, 'cash');
        $counters = app(ActionCounterService::class);

        $counters->bump($player['account_id'], ActionCounter::DartsPlayed, 9);
        Http::assertNothingSent();
        $counters->bump($player['account_id'], ActionCounter::DartsPlayed);
        $counters->bump($player['account_id'], ActionCounter::DartsPlayed);

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $request): bool => $request->url() === 'http://socket.test:3000/internal/task-tier-reached'
            && $request->header('X-Realtime-Secret') === [self::SECRET]
            && $request->data() === ['accountId' => $player['account_id'], 'task' => 'darts', 'tier' => 1, 'threshold' => 10]);
    }

    public function test_the_tasks_menu_lists_every_task_with_its_progress(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        app(ActionCounterService::class)->bump($player['account_id'], ActionCounter::ApplesPicked, 340);

        $this->getJson('/api/tasks', $this->auth($player['token']))
            ->assertOk()
            ->assertExactJson(['tasks' => [
                ['task' => 'orchard', 'value' => 340, 'tiers' => [100, 1000, 5000], 'reached' => [1]],
                ['task' => 'darts', 'value' => 0, 'tiers' => [10, 50, 200], 'reached' => []],
                ['task' => 'sharp_eye', 'value' => 0, 'tiers' => [1, 10, 50], 'reached' => []],
                ['task' => 'gourmet', 'value' => 0, 'tiers' => [5, 15, 30], 'reached' => []],
                ['task' => 'explorer', 'value' => 0, 'tiers' => [5, 10, 15], 'reached' => []],
                ['task' => 'loyal', 'value' => 0, 'tiers' => [7, 30, 100], 'reached' => []],
                ['task' => 'market_gardener', 'value' => 0, 'tiers' => [100, 1000, 5000], 'reached' => []],
                ['task' => 'trader', 'value' => 0, 'tiers' => [50, 500, 2500], 'reached' => []],
                ['task' => 'cook', 'value' => 0, 'tiers' => [10, 100, 500], 'reached' => []],
                ['task' => 'loyal_customer', 'value' => 0, 'tiers' => [10, 100, 300], 'reached' => []],
                ['task' => 'dapper', 'value' => 0, 'tiers' => [3, 10, 25], 'reached' => []],
                ['task' => 'regular', 'value' => 0, 'tiers' => [3, 15, 50], 'reached' => []],
                ['task' => 'pub_games', 'value' => 0, 'tiers' => [10, 50, 150], 'reached' => []],
                ['task' => 'duellist', 'value' => 0, 'tiers' => [1, 5, 15], 'reached' => []],
                ['task' => 'insider', 'value' => 0, 'tiers' => [1, 4, 12], 'reached' => []],
                ['task' => 'football', 'value' => 0, 'tiers' => [5, 25, 100], 'reached' => []],
                ['task' => 'basketball', 'value' => 0, 'tiers' => [10, 40, 150], 'reached' => []],
                ['task' => 'hat_trick', 'value' => 0, 'tiers' => [1, 10, 40], 'reached' => []],
                ['task' => 'sharpshooter', 'value' => 0, 'tiers' => [1, 5, 15], 'reached' => []],
                ['task' => 'races_run', 'value' => 0, 'tiers' => [10, 50, 200], 'reached' => []],
                ['task' => 'fast_400', 'value' => 0, 'tiers' => [1, 10, 50], 'reached' => []],
                ['task' => 'tennis', 'value' => 0, 'tiers' => [5, 25, 100], 'reached' => []],
                ['task' => 'tennis_whitewash', 'value' => 0, 'tiers' => [1, 5, 15], 'reached' => []],
                ['task' => 'songs_danced', 'value' => 0, 'tiers' => [10, 50, 200], 'reached' => []],
                ['task' => 'full_combo_hard', 'value' => 0, 'tiers' => [1, 10, 50], 'reached' => []],
                ['task' => 'routes_topped', 'value' => 0, 'tiers' => [10, 50, 200], 'reached' => []],
                ['task' => 'black_route', 'value' => 0, 'tiers' => [1, 10, 30], 'reached' => []],
                ['task' => 'boxer', 'value' => 0, 'tiers' => [1, 5, 15], 'reached' => []],
                ['task' => 'races_skated', 'value' => 0, 'tiers' => [10, 50, 150], 'reached' => []],
                ['task' => 'skate_3_clean', 'value' => 0, 'tiers' => [1, 10, 30], 'reached' => []],
                ['task' => 'petanque', 'value' => 0, 'tiers' => [5, 25, 75], 'reached' => []],
                ['task' => 'carreau', 'value' => 0, 'tiers' => [1, 10, 50], 'reached' => []],
                ['task' => 'swimmer', 'value' => 0, 'tiers' => [5, 25, 100], 'reached' => []],
                ['task' => 'fast_lane', 'value' => 0, 'tiers' => [1, 5, 20], 'reached' => []],
                ['task' => 'high_diver', 'value' => 0, 'tiers' => [10, 50, 200], 'reached' => []],
            ]]);
    }

    public function test_the_tasks_menu_needs_a_signed_in_player(): void
    {
        $this->getJson('/api/tasks')->assertUnauthorized();
    }

    public function test_only_darts_duels_of_eighty_or_more_count_for_sharp_eye(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        foreach ([[1, 80], [2, 95], [0, 120], [1, 79]] as [$placement, $score]) {
            $this->postJson('/api/pub/reward', ['game' => 'darts', 'placement' => $placement, 'score' => $score], $headers)->assertOk();
        }

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::DartsDuels80));
        $this->assertContains(['sharp_eye', 1], $this->tiers($player['account_id']));
        $this->assertNotContains(['sharp_eye', 2], $this->tiers($player['account_id']));
    }

    public function test_gourmet_counts_each_food_once_and_never_care_items(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_apple', 2);
        $this->grant($player['account_id'], 'drink_stout', 1);
        $this->grant($player['account_id'], 'med_bandage', 1);

        foreach (['farm_apple', 'farm_apple', 'farm_apple', 'drink_stout', 'med_bandage'] as $code) {
            $this->postJson('/api/survival/consume', ['code' => $code], $headers)->assertOk();
        }

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::FoodsTasted));
        $this->assertSame(5, $this->counter($player['account_id'], ActionCounter::FoodEaten));
    }

    public function test_each_zone_counts_once_for_the_explorer(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        foreach (['orchard', 'orchard', 'greencart', 'mall'] as $zone) {
            $this->postJson('/api/tasks/zone-visited', ['zone' => $zone], $headers)->assertOk();
        }
        $this->postJson('/api/tasks/zone-visited', ['zone' => 'Orchard!'], $headers)->assertStatus(422);

        $this->assertSame(3, $this->counter($player['account_id'], ActionCounter::ZonesVisited));
    }

    public function test_an_active_day_counts_once_per_day_in_paris(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->travelTo(now()->parse('2026-11-13 22:30:00', 'UTC'));
        $this->postJson('/api/tasks/active-day', [], $headers)->assertOk();
        $this->postJson('/api/tasks/active-day', [], $headers)->assertOk();
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::ActiveDays));

        $this->travelTo(now()->parse('2026-11-13 23:00:00', 'UTC'));
        $this->postJson('/api/tasks/active-day', [], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::ActiveDays));
    }

    public function test_activity_routes_need_the_realtime_server(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');

        $this->postJson('/api/tasks/zone-visited', ['zone' => 'orchard'], $this->auth($player['token']))->assertForbidden();
        $this->postJson('/api/tasks/active-day', [], $this->auth($player['token']))->assertForbidden();
        $this->postJson('/api/tasks/pub-game', ['game' => 'drink_fast', 'intoxication' => 0], $this->auth($player['token']))->assertForbidden();
        $this->postJson('/api/tasks/secret-room', [], $this->auth($player['token']))->assertForbidden();
        $this->postJson('/api/tasks/skate-race', ['ref' => 'race-1', 'penaltyMs' => 0], $this->auth($player['token']))->assertForbidden();
    }

    public function test_each_farm_harvest_counts_for_the_market_gardener(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->postJson('/api/farm/pick', ['crop' => 'corn'], $headers)->assertOk();
        $this->travel(3)->seconds();
        $this->postJson('/api/farm/pick', ['crop' => 'potato'], $headers)->assertOk();
        $this->postJson('/api/farm/pick', ['crop' => 'potato'], $headers)->assertStatus(422);

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::FarmHarvests));
    }

    public function test_the_trader_counts_items_sold_to_buyers_but_not_apples(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'farm_corn', 3);
        $this->grant($player['account_id'], 'farm_apple', 2);

        $this->postJson('/api/zone/sell', ['zone' => 'farm', 'area' => 'stand', 'code' => 'farm_corn', 'quantity' => 3], $headers)->assertOk();
        $this->postJson('/api/zone/sell', ['zone' => 'orchard', 'area' => 'apple_buyer', 'code' => 'farm_apple', 'quantity' => 2], $headers)->assertOk();

        $this->assertSame(3, $this->counter($player['account_id'], ActionCounter::ItemsSoldToBuyers));
    }

    public function test_each_dish_cooked_counts_for_the_cook(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->grant($player['account_id'], 'food_fish_raw', 1);

        $this->postJson('/api/survival/cook', ['code' => 'food_fish_raw'], $headers)->assertOk();
        $this->postJson('/api/survival/cook', ['code' => 'food_fish_raw'], $headers)->assertStatus(422);

        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::DishesCooked));
    }

    public function test_one_basket_per_shop_and_per_clock_hour_in_paris_counts(): void
    {
        $player = $this->registerAndCreditWallet(500, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $coffee = fn (): array => $this->basket('greencart', [$this->catalogId('food_coffee')]);

        $this->travelTo(now()->parse('2026-11-13 13:05:00', 'UTC'));
        $this->postJson('/api/zone/checkout', $coffee(), $headers)->assertOk();
        $this->travelTo(now()->parse('2026-11-13 13:50:00', 'UTC'));
        $this->postJson('/api/zone/checkout', $coffee(), $headers)->assertOk();
        $this->postJson('/api/pub/order', ['code' => 'drink_stout'], $headers)->assertOk();
        $this->postJson('/api/pub/order', ['code' => 'drink_stout'], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::ShopBaskets));

        $this->travelTo(now()->parse('2026-11-13 14:01:00', 'UTC'));
        $this->postJson('/api/zone/checkout', $coffee(), $headers)->assertOk();
        $this->assertSame(3, $this->counter($player['account_id'], ActionCounter::ShopBaskets));
    }

    public function test_dapper_counts_each_different_piece_of_clothing_once(): void
    {
        $player = $this->registerAndCreditWallet(1_000, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $basket = fn (): array => $this->basket('fashion', [$this->catalogId('COS_WEAR_BOTTOM_JEANS'), $this->catalogId('COS_WEAR_BOTTOM_SHORTS')]);

        $this->postJson('/api/zone/checkout', $basket(), $headers)->assertOk();
        foreach (['COS_WEAR_BOTTOM_JEANS', 'COS_WEAR_BOTTOM_SHORTS'] as $code) {
            app(AccountInventoryService::class)->revokeItem($player['account_id'], ItemDef::query()->where('code', $code)->firstOrFail(), 1);
        }
        $this->travel(2)->hours();
        $this->postJson('/api/zone/checkout', $basket(), $headers)->assertOk();

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::ClothesBought));
    }

    public function test_the_regular_counts_one_day_per_paris_day_with_a_pub_order(): void
    {
        $player = $this->registerAndCreditWallet(500, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->travelTo(now()->parse('2026-11-13 20:00:00', 'UTC'));
        $this->postJson('/api/pub/order', ['code' => 'drink_stout'], $headers)->assertOk();
        $this->postJson('/api/pub/order', ['code' => 'drink_stout'], $headers)->assertOk();
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::PubOrderDays));

        $this->travelTo(now()->parse('2026-11-13 23:05:00', 'UTC'));
        $this->postJson('/api/pub/order', ['code' => 'drink_stout'], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::PubOrderDays));
    }

    public function test_pub_games_count_five_a_day_and_none_above_fifty_drunkenness(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->travelTo(now()->parse('2026-11-13 12:00:00', 'UTC'));

        $this->postJson('/api/tasks/pub-game', ['game' => 'meter_shot', 'intoxication' => 51], $headers)->assertOk();
        $this->assertSame(0, $this->counter($player['account_id'], ActionCounter::PubGames));
        foreach (range(1, 6) as $game) {
            $this->postJson('/api/tasks/pub-game', ['game' => 'drink_fast', 'intoxication' => 50], $headers)->assertOk();
        }
        $this->assertSame(5, $this->counter($player['account_id'], ActionCounter::PubGames));

        $this->travelTo(now()->parse('2026-11-14 12:00:00', 'UTC'));
        $this->postJson('/api/tasks/pub-game', ['game' => 'meter_shot', 'intoxication' => 0], $headers)->assertOk();
        $this->assertSame(6, $this->counter($player['account_id'], ActionCounter::PubGames));

        $this->postJson('/api/tasks/pub-game', ['game' => 'darts', 'intoxication' => 0], $headers)->assertStatus(422);
        $this->postJson('/api/tasks/pub-game', ['game' => 'meter_shot', 'intoxication' => 101], $headers)->assertStatus(422);
    }

    public function test_skate_races_count_only_counted_matches_five_a_day_and_clean_three_lap_runs_count_as_the_feat(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);
        $this->travelTo(now()->parse('2026-11-13 12:00:00', 'UTC'));
        $race = fn (string $ref, int $laps, int $timeMs, bool $counted = true, string $result = 'finished') => $this->skateMatch($player['account_id'], $ref, $laps, $timeMs, $counted, $result);

        $race('clean', 3, 58_000);
        $race('penalty', 3, 58_000);
        $race('slow', 3, 60_001);
        $race('long', 5, 50_000);
        $race('solo', 3, 50_000, false);
        $race('dnf', 3, 50_000, true, 'dnf');
        foreach (['clean' => 0, 'penalty' => 2000, 'slow' => 0, 'long' => 0, 'solo' => 0, 'dnf' => 0, 'unknown' => 0] as $ref => $penaltyMs) {
            $this->postJson('/api/tasks/skate-race', ['ref' => $ref, 'penaltyMs' => $penaltyMs], $headers)->assertOk();
        }
        $this->postJson('/api/tasks/skate-race', ['ref' => 'clean', 'penaltyMs' => 0], $headers)->assertOk();
        $this->assertSame(4, $this->counter($player['account_id'], ActionCounter::SkateRaces));
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::SkateCleanRuns));

        foreach (['a', 'b', 'c'] as $ref) {
            $race($ref, 1, 20_000);
            $this->postJson('/api/tasks/skate-race', ['ref' => $ref, 'penaltyMs' => 0], $headers)->assertOk();
        }
        $this->assertSame(5, $this->counter($player['account_id'], ActionCounter::SkateRaces));
        $this->postJson('/api/tasks/skate-race', ['ref' => '', 'penaltyMs' => 0], $headers)->assertStatus(422);
        $this->postJson('/api/tasks/skate-race', ['ref' => 'clean', 'penaltyMs' => -1], $headers)->assertStatus(422);
    }

    private function skateMatch(int $accountId, string $ref, int $laps, int $timeMs, bool $counted, string $result): void
    {
        $id = DB::table('sports_matches')->insertGetId([
            'ref' => $ref, 'sport' => 'skating', 'venue' => 'rink_skating', 'settings' => json_encode(['laps' => $laps]),
            'started_at' => now()->subSeconds(90), 'ended_at' => now(), 'counts_for_tasks' => $counted,
        ]);
        DB::table('sports_match_players')->insert([
            'match_id' => $id, 'account_id' => $accountId, 'team' => null, 'result' => $result,
            'place' => $result === 'finished' ? 1 : null, 'time_ms' => $result === 'finished' ? $timeMs : null,
        ]);
    }

    public function test_every_duel_won_at_darts_or_drink_fast_counts(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        foreach ([['darts', 1], ['drink_fast', 1], ['darts', 2], ['darts', 0], ['meter_shot', 0]] as [$game, $placement]) {
            $this->postJson('/api/pub/reward', ['game' => $game, 'placement' => $placement, 'score' => 50], $headers)->assertOk();
        }

        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::DuelsWon));
    }

    public function test_the_insider_counts_one_week_per_monday_to_sunday_in_paris(): void
    {
        $player = $this->registerAndCreditWallet(0, 'cash');
        $headers = $this->auth($player['token'], self::SECRET);

        $this->travelTo(now()->parse('2026-11-16 09:00:00', 'UTC'));
        $this->postJson('/api/tasks/secret-room', [], $headers)->assertOk();
        $this->travelTo(now()->parse('2026-11-22 22:30:00', 'UTC'));
        $this->postJson('/api/tasks/secret-room', [], $headers)->assertOk();
        $this->assertSame(1, $this->counter($player['account_id'], ActionCounter::SecretRoomWeeks));

        $this->travelTo(now()->parse('2026-11-22 23:30:00', 'UTC'));
        $this->postJson('/api/tasks/secret-room', [], $headers)->assertOk();
        $this->assertSame(2, $this->counter($player['account_id'], ActionCounter::SecretRoomWeeks));
    }

    public function test_a_climb_line_counts_from_a_recorded_top_of_an_account_older_than_72_hours_once_a_day(): void
    {
        $climber = $this->registerAndCreditWallet(0, 'cash');
        $rival = $this->registerAndCreditWallet(0, 'cash');
        $newcomer = $this->registerAndCreditWallet(0, 'cash');
        DB::table('accounts')->whereIn('account_id', [$climber['account_id'], $rival['account_id']])->update(['created_at' => now()->subHours(100)]);
        $headers = $this->auth($climber['token'], self::SECRET);
        $this->travelTo(now()->parse('2026-11-16 09:00:00', 'UTC'));
        $record = function (string $ref, string $venue, array $players) use ($headers): void {
            $end = now()->getTimestampMs();
            $this->postJson('/api/sports/matches', ['ref' => $ref, 'sport' => 'climbing', 'venue' => $venue, 'settings' => [],
                'startedAt' => $end - 9000, 'endedAt' => $end, 'players' => $players], $headers)->assertOk();
        };
        $solo = fn (array $player, string $ref, string $line) => $record($ref, $line, [['accountId' => $player['account_id'], 'team' => null, 'result' => 'finished', 'timeMs' => 5000]]);
        $solo($climber, 'r1', 'route_1');
        $solo($climber, 'r1b', 'route_1');
        $solo($climber, 'r4', 'route_4');
        $solo($newcomer, 'n1', 'route_1');
        $record('duel-1', 'climbing_duel', [
            ['accountId' => $climber['account_id'], 'team' => null, 'result' => 'win', 'timeMs' => 9000],
            ['accountId' => $rival['account_id'], 'team' => null, 'result' => 'loss'],
        ]);

        foreach ([['r1', 'route_1', 'green'], ['r1b', 'route_1', 'green'], ['r4', 'route_4', 'black'], ['r4', 'boulder_4', 'black'], ['unknown', 'route_2', 'blue'], ['duel-1', 'speed_1', 'red']] as [$ref, $line, $colour]) {
            $this->postJson('/api/tasks/climb-topped', ['ref' => $ref, 'line' => $line, 'colour' => $colour], $headers)->assertOk();
        }
        $this->assertSame(3, $this->counter($climber['account_id'], ActionCounter::ClimbLinesTopped));
        $this->assertSame(1, $this->counter($climber['account_id'], ActionCounter::BlackLinesTopped));

        $this->postJson('/api/tasks/climb-topped', ['ref' => 'duel-1', 'line' => 'speed_1', 'colour' => 'red'], $this->auth($rival['token'], self::SECRET))->assertOk();
        $this->postJson('/api/tasks/climb-topped', ['ref' => 'n1', 'line' => 'route_1', 'colour' => 'green'], $this->auth($newcomer['token'], self::SECRET))->assertOk();
        $this->assertSame(0, $this->counter($rival['account_id'], ActionCounter::ClimbLinesTopped));
        $this->assertSame(0, $this->counter($newcomer['account_id'], ActionCounter::ClimbLinesTopped));
        $this->postJson('/api/tasks/climb-topped', ['ref' => 'r1', 'line' => 'route_1', 'colour' => 'purple'], $headers)->assertUnprocessable();
        $this->postJson('/api/tasks/climb-topped', ['ref' => 'r1', 'line' => 'route_1', 'colour' => 'green'], $this->auth($climber['token']))->assertForbidden();
    }

    private function catalogId(string $code): int
    {
        $id = DB::table('shop_catalog_items')
            ->join('item_defs', 'item_defs.item_def_id', '=', 'shop_catalog_items.item_def_id')
            ->where('item_defs.code', $code)
            ->value('shop_catalog_items.shop_catalog_item_id');
        $this->assertNotNull($id, $code);

        return (int) $id;
    }

    private function counter(int $accountId, ActionCounter $counter): int
    {
        return app(ActionCounterService::class)->value($accountId, $counter);
    }

    private function applesPicked(int $accountId): int
    {
        return app(ActionCounterService::class)->value($accountId, ActionCounter::ApplesPicked);
    }

    private function setApplesPicked(int $accountId, int $value): void
    {
        DB::table('account_counters')->insert([
            'account_id' => $accountId,
            'counter' => ActionCounter::ApplesPicked->value,
            'value' => $value,
        ]);
    }

    /** @return list<array{0: string, 1: int}> */
    private function tiers(int $accountId): array
    {
        return DB::table('account_task_tiers')
            ->where('account_id', $accountId)
            ->orderBy('task')
            ->orderBy('tier')
            ->get()
            ->map(fn (object $row): array => [(string) $row->task, (int) $row->tier])
            ->all();
    }

    private function auth(string $token, ?string $secret = null): array
    {
        $this->app['auth']->forgetGuards();

        return array_filter([
            'Authorization' => 'Bearer '.$token,
            'X-Realtime-Secret' => $secret,
        ]);
    }

    private function grant(int $accountId, string $code, int $quantity): void
    {
        app(AccountInventoryService::class)->grantItem($accountId, ItemDef::query()->where('code', $code)->firstOrFail(), $quantity);
    }

    /** @return array{token: string, account_id: int, username: string} */
    private function registerAndCreditWallet(int $coins, string $currency): array
    {
        $email = 'u'.uniqid('', true).'@test.com';
        $username = 'u'.substr(str_replace('.', '', uniqid('', true)), 0, 10);

        $reg = $this->postJson('/api/register', [
            'email' => $email,
            'username' => $username,
            'password' => 'password1x',
            'password_confirmation' => 'password1x',
            'accepted_terms' => true,
            'age_confirmed' => true,
        ]);
        $reg->assertCreated();
        $accountId = (int) $reg->json('user.account_id');
        $token = (string) $reg->json('token');

        $this->setWalletBalance($accountId, $currency, $coins);

        return ['token' => $token, 'account_id' => $accountId, 'username' => $username];
    }

    /** A zone basket in the cart format (docs/SHOP_CART.md): one of each item, a fresh checkout key. */
    private function basket(string $zone, array $itemIds): array
    {
        return [
            'zone' => $zone,
            'checkout_key' => (string) Str::uuid(),
            'items' => array_map(fn (int $id): array => ['shop_catalog_item_id' => $id, 'quantity' => 1], $itemIds),
        ];
    }
}
