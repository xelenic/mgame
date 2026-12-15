<?php

use App\Enums\Game;
use App\Models\GamePlay;
use App\Models\GameSetting;

it('lists every game with today\'s best on the launcher', function () {
    $this->freezeTime();
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 9400]);
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 12800, 'created_at' => now()->subDay()]);
    GamePlay::factory()->forGame(Game::MixAndMatch)->create(['score' => 1250]);

    $response = $this->get(route('games.index'));

    $response->assertOk()
        ->assertSeeInOrder(['Choco Crush', '6,000 points in 60 seconds', '9,400'])
        ->assertSeeInOrder(['Mix &amp; Match', '6 pairs in 45 seconds', '1,250'], escape: false)
        ->assertDontSee('12,800')
        ->assertSee(route('games.show', Game::MixAndMatch));
});

it('renders each game with its settings and where to save rounds', function (Game $game, string $heading) {
    $response = $this->get(route('games.show', $game));

    $response->assertOk()
        ->assertViewIs($game->view())
        ->assertSee($heading, escape: false)
        ->assertSee(asset('games/mandm/crew.webp'));

    $config = json_decode(
        str($response->getContent())->between('<script type="application/json" id="game-config">', '</script>'),
        true,
    );

    expect($config)->toBe([
        'settings' => $game->defaultSettings(),
        'assetUrl' => asset('games/mandm'),
        'playsUrl' => route('api.v1.games.plays.store', $game),
        'settingsUrl' => route('api.v1.games.settings.show', $game),
    ]);
})->with([
    'choco crush' => [Game::ChocoCrush, '<h1 class="ts-title">choco<br>crush</h1>'],
    'mix and match' => [Game::MixAndMatch, '<h1 class="ts-title">mix &amp;<br>match</h1>'],
]);

it('plays with the settings saved in the admin panel', function () {
    GameSetting::factory()->forGame(Game::MixAndMatch, ['time' => 30, 'pairs' => 4, 'winPairs' => 3])->create();

    $response = $this->get(route('games.show', Game::MixAndMatch));

    $response->assertOk()->assertSee('<small id="hudTotal">/4</small>', escape: false);
    $config = json_decode(
        str($response->getContent())->between('<script type="application/json" id="game-config">', '</script>'),
        true,
    );
    expect($config['settings'])->toMatchArray(['time' => 30, 'pairs' => 4, 'winPairs' => 3, 'peek' => 3]);

    $this->get(route('games.index'))->assertSee('4 pairs in 30 seconds');
});

it('returns 404 for a game that does not exist', function () {
    $this->get('/games/space-invaders')->assertNotFound();
});
