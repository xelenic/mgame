<?php

use App\Enums\Game;
use App\Models\GameSetting;
use App\Models\User;

/**
 * Every Choco Crush setting as the admin form submits it: strings, with the switch as "0" or "1".
 *
 * @param  array<string, string>  $changes
 * @return array<string, string>
 */
function chocoCrushSettingsForm(array $changes = []): array
{
    return [
        'time' => '60', 'target' => '6000', 'colors' => '5', 'boosters' => '1', 'endOnTarget' => '0',
        'resultIdle' => '25', 'menuIdle' => '45', 'winText' => 'You beat the target!', 'loseText' => 'Have another go!',
        ...$changes,
    ];
}

it('redirects guests to the sign-in page', function (string $method, string $route) {
    $this->call($method, route($route, Game::ChocoCrush))->assertRedirect(route('admin.login'));

    expect(GameSetting::count())->toBe(0);
})->with([
    'edit' => ['GET', 'admin.games.settings.edit'],
    'update' => ['PUT', 'admin.games.settings.update'],
    'reset' => ['DELETE', 'admin.games.settings.destroy'],
]);

it('renders every setting of the game with its current value', function () {
    GameSetting::factory()->forGame(Game::MixAndMatch, ['time' => 30])->create();

    $this->actingAs(User::factory()->create())
        ->get(route('admin.games.settings.edit', Game::MixAndMatch))
        ->assertOk()
        ->assertSee('Using the settings saved here.')
        ->assertSee('<input type="number" id="time" name="time" value="30" min="10" max="600"', escape: false)
        ->assertSee('<input type="number" id="pairs" name="pairs" value="6" min="2" max="6"', escape: false)
        ->assertSee('value="Show this screen to our team to collect your gift."', escape: false)
        ->assertSee('Reset to defaults');
});

it('saves the settings with the types the game script expects', function () {
    $this->actingAs(User::factory()->create())
        ->put(route('admin.games.settings.update', Game::ChocoCrush), chocoCrushSettingsForm([
            'time' => '90', 'target' => '8000', 'endOnTarget' => '1', 'winText' => 'Sweet win!',
        ]))
        ->assertRedirect(route('admin.games.settings.edit', Game::ChocoCrush))
        ->assertSessionHas('status', 'Choco Crush settings saved. Kiosks switch to them the next time they\'re on the start screen.');

    expect(GameSetting::sole()->settings)->toBe([
        'time' => 90, 'target' => 8000, 'colors' => 5, 'boosters' => 1, 'endOnTarget' => true,
        'resultIdle' => 25, 'menuIdle' => 45, 'winText' => 'Sweet win!', 'loseText' => 'Have another go!',
    ]);
});

it('replaces earlier saved settings', function () {
    GameSetting::factory()->forGame(Game::ChocoCrush, ['time' => 90, 'endOnTarget' => true])->create();

    $this->actingAs(User::factory()->create())
        ->put(route('admin.games.settings.update', Game::ChocoCrush), chocoCrushSettingsForm(['time' => '75']))
        ->assertRedirect();

    expect(GameSetting::sole()->settings)
        ->toMatchArray(['time' => 75, 'endOnTarget' => false]);
});

it('returns the admin to the form with a message for each invalid setting', function (array $changes, string $field, string $message) {
    $this->actingAs(User::factory()->create())
        ->from(route('admin.games.settings.edit', Game::ChocoCrush))
        ->put(route('admin.games.settings.update', Game::ChocoCrush), chocoCrushSettingsForm($changes))
        ->assertRedirect(route('admin.games.settings.edit', Game::ChocoCrush))
        ->assertSessionHasErrors([$field => $message]);

    expect(GameSetting::count())->toBe(0);
})->with([
    'clock too short' => [['time' => '5'], 'time', 'The seconds on the clock field must be at least 10.'],
    'clock too long' => [['time' => '601'], 'time', 'The seconds on the clock field must not be greater than 600.'],
    'fractional score' => [['target' => '6000.5'], 'target', 'The score to win field must be an integer.'],
    'too many colours' => [['colors' => '7'], 'colors', 'The candy colours field must not be greater than 6.'],
    'switch left out' => [['endOnTarget' => null], 'endOnTarget', 'The end the round when the target is hit field is required.'],
    'empty win message' => [['winText' => ''], 'winText', 'The win message field is required.'],
    'long lose message' => [['loseText' => str_repeat('a', 161)], 'loseText', 'The lose message field must not be greater than 160 characters.'],
]);

it('rejects needing more pairs to win than there are on the board', function () {
    $this->actingAs(User::factory()->create())
        ->put(route('admin.games.settings.update', Game::MixAndMatch), [
            'time' => '45', 'pairs' => '4', 'winPairs' => '5', 'peek' => '3', 'matchPoints' => '100', 'streakBonus' => '50',
            'secondPoints' => '10', 'resultIdle' => '25', 'menuIdle' => '45', 'winText' => 'Gift!', 'loseText' => 'Again!',
        ])
        ->assertSessionHasErrors(['winPairs' => 'The pairs needed to win a gift field must be less than or equal to 4.']);

    expect(GameSetting::count())->toBe(0);
});

it('resets a game to its default settings', function () {
    GameSetting::factory()->forGame(Game::ChocoCrush, ['time' => 90])->create();
    GameSetting::factory()->forGame(Game::MixAndMatch, ['time' => 30])->create();

    $this->actingAs(User::factory()->create())
        ->delete(route('admin.games.settings.destroy', Game::ChocoCrush))
        ->assertRedirect(route('admin.games.settings.edit', Game::ChocoCrush))
        ->assertSessionHas('status', 'Choco Crush is back on its default settings.');

    expect(Game::ChocoCrush->settings()['time'])->toBe(60)
        ->and(Game::MixAndMatch->settings()['time'])->toBe(30);
});

it('returns 404 for a game that does not exist', function () {
    $this->actingAs(User::factory()->create())
        ->get('/admin/games/space-invaders/settings')
        ->assertNotFound();
});
