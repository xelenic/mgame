<?php

use App\Enums\Game;
use App\Models\GameSetting;

it('returns the default settings when none are saved', function () {
    $this->getJson(route('api.v1.games.settings.show', Game::MixAndMatch))
        ->assertOk()
        ->assertExactJson(['data' => [
            'time' => 45, 'pairs' => 6, 'winPairs' => 6, 'peek' => 3, 'matchPoints' => 100, 'streakBonus' => 50,
            'secondPoints' => 10, 'resultIdle' => 25, 'menuIdle' => 45,
            'winText' => 'Show this screen to our team to collect your gift.', 'loseText' => 'Have another go!',
        ]]);
});

it('returns saved settings over the defaults and drops settings that no longer exist', function () {
    GameSetting::factory()->forGame(Game::ChocoCrush, ['time' => 90, 'endOnTarget' => true, 'retiredSetting' => 1])->create();

    $response = $this->getJson(route('api.v1.games.settings.show', Game::ChocoCrush));

    $response->assertOk()
        ->assertJsonPath('data.time', 90)
        ->assertJsonPath('data.endOnTarget', true)
        ->assertJsonPath('data.target', 6000)
        ->assertJsonMissingPath('data.retiredSetting');
});

it('returns 404 for a game that does not exist', function () {
    $this->getJson('/api/v1/games/space-invaders/settings')->assertNotFound();
});
