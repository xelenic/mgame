<?php

use App\Enums\Game;
use App\Models\GamePlay;

it('saves a finished round and returns 201 with today\'s best', function () {
    $response = $this->postJson(route('api.v1.games.plays.store', Game::MixAndMatch), [
        'score' => 1250,
        'won' => true,
        'duration_seconds' => 31,
        'stats' => ['pairs' => 6, 'misses' => 2],
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.game', 'mix-and-match')
        ->assertJsonPath('data.score', 1250)
        ->assertJsonPath('data.won', true)
        ->assertJsonPath('meta', ['today_best' => 1250, 'is_new_best' => true]);

    $play = GamePlay::sole();
    expect($play->game)->toBe(Game::MixAndMatch)
        ->and($play->score)->toBe(1250)
        ->and($play->won)->toBeTrue()
        ->and($play->duration_seconds)->toBe(31)
        ->and($play->stats)->toBe(['pairs' => 6, 'misses' => 2]);
});

it('reports a new best only when the score beats today\'s best for that game', function (int $score, int $todayBest, bool $isNewBest) {
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 7000]);
    GamePlay::factory()->forGame(Game::MixAndMatch)->create(['score' => 99000]);

    $this->postJson(route('api.v1.games.plays.store', Game::ChocoCrush), ['score' => $score, 'won' => true])
        ->assertCreated()
        ->assertJsonPath('meta', ['today_best' => $todayBest, 'is_new_best' => $isNewBest]);
})->with([
    'lower' => [6500, 7000, false],
    'equal' => [7000, 7000, false],
    'higher' => [8200, 8200, true],
]);

it('starts today\'s best at midnight in the kiosks\' timezone', function () {
    config(['games.timezone' => 'Asia/Colombo']);
    // 00:10 on 15 December in Colombo is 18:40 UTC on the 14th
    $this->travelTo('2026-12-14 18:40:00');
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 9000, 'created_at' => '2026-12-14 18:20:00']);
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 3000, 'created_at' => '2026-12-14 18:35:00']);

    $this->postJson(route('api.v1.games.plays.store', Game::ChocoCrush), ['score' => 4000, 'won' => false])
        ->assertCreated()
        ->assertJsonPath('meta', ['today_best' => 4000, 'is_new_best' => true]);
});

it('returns 422 when a round is missing its score and result', function () {
    $this->postJson(route('api.v1.games.plays.store', Game::ChocoCrush), [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([
            'score' => 'The score field is required.',
            'won' => 'The won field is required.',
        ]);

    expect(GamePlay::count())->toBe(0);
});

it('returns 422 for an invalid round', function (array $round, string $field) {
    $this->postJson(route('api.v1.games.plays.store', Game::ChocoCrush), [...['score' => 100, 'won' => false], ...$round])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(GamePlay::count())->toBe(0);
})->with([
    'negative score' => [['score' => -5], 'score'],
    'fractional score' => [['score' => 10.5], 'score'],
    'impossible score' => [['score' => 1000001], 'score'],
    'result that is not a boolean' => [['won' => 'maybe'], 'won'],
    'round longer than an hour' => [['duration_seconds' => 3601], 'duration_seconds'],
    'stats that are not numbers' => [['stats' => ['pairs' => 'six']], 'stats.pairs'],
    'too many stats' => [['stats' => array_fill_keys(range('a', 'k'), 1)], 'stats'],
]);

it('returns 404 for a game that does not exist', function () {
    $this->postJson('/api/v1/games/space-invaders/plays', ['score' => 100, 'won' => true])
        ->assertNotFound();
});
