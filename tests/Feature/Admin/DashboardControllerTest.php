<?php

use App\Enums\Game;
use App\Models\GamePlay;
use App\Models\GameSetting;
use App\Models\User;

it('redirects guests to the sign-in page', function () {
    $this->get(route('admin.dashboard'))->assertRedirect(route('admin.login'));
});

it('shows today\'s rounds, wins and best score for each game', function () {
    $this->freezeTime();
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 7100, 'won' => true]);
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 3200, 'won' => false]);
    GamePlay::factory()->forGame(Game::ChocoCrush)->create(['score' => 9900, 'won' => true, 'created_at' => now()->subDay()]);
    GamePlay::factory()->forGame(Game::MixAndMatch)->create(['score' => 1450, 'won' => true]);

    $response = $this->actingAs(User::factory()->create())->get(route('admin.dashboard'));

    $response->assertOk()->assertViewHas('todayByGame', function ($todayByGame) {
        return (int) $todayByGame['choco-crush']->rounds === 2
            && (int) $todayByGame['choco-crush']->wins === 1
            && (int) $todayByGame['choco-crush']->best === 7100
            && (int) $todayByGame['mix-and-match']->rounds === 1;
    });
});

it('lists the latest rounds across both games', function () {
    $this->freezeTime();
    GamePlay::factory()->forGame(Game::MixAndMatch)->create(['score' => 1450, 'won' => true, 'duration_seconds' => 38]);

    $this->actingAs(User::factory()->create())
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertSeeInOrder(['Latest rounds', 'Mix &amp; Match', '1,450', 'Won', '38s'], escape: false);
});

it('marks which games run on saved settings', function () {
    GameSetting::factory()->forGame(Game::MixAndMatch, ['time' => 30])->create();

    $this->actingAs(User::factory()->create())
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertSeeInOrder(['Choco Crush', 'Default settings', 'Mix &amp; Match', '6 pairs in 30 seconds', 'Custom settings'], escape: false);
});
