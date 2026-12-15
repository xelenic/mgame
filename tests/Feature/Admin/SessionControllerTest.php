<?php

use App\Enums\Game;
use App\Models\User;

it('renders the sign-in form for guests', function () {
    $this->get(route('admin.login'))
        ->assertOk()
        ->assertSee('Sign in to change the kiosk game settings.');
});

it('signs an admin in and sends them to the dashboard', function () {
    $admin = User::factory()->create(['email' => 'staff@example.com']);

    $this->post(route('admin.login.store'), ['email' => 'staff@example.com', 'password' => 'password'])
        ->assertRedirect(route('admin.dashboard'));

    $this->assertAuthenticatedAs($admin);
});

it('returns the admin to the page they asked for after signing in', function () {
    User::factory()->create(['email' => 'staff@example.com']);

    $this->get(route('admin.games.settings.edit', Game::MixAndMatch))
        ->assertRedirect(route('admin.login'));

    $this->post(route('admin.login.store'), ['email' => 'staff@example.com', 'password' => 'password'])
        ->assertRedirect(route('admin.games.settings.edit', Game::MixAndMatch));
});

it('rejects a wrong password', function () {
    User::factory()->create(['email' => 'staff@example.com']);

    $this->from(route('admin.login'))
        ->post(route('admin.login.store'), ['email' => 'staff@example.com', 'password' => 'not-the-password'])
        ->assertRedirect(route('admin.login'))
        ->assertSessionHasErrors(['email' => 'That email and password don’t match an admin account.'])
        ->assertSessionHasInput('email', 'staff@example.com');

    $this->assertGuest();
});

it('returns 429 after five failed sign-ins in a minute', function () {
    User::factory()->create(['email' => 'staff@example.com']);
    $attempt = fn () => $this->post(route('admin.login.store'), ['email' => 'staff@example.com', 'password' => 'guess']);

    foreach (range(1, 5) as $failedAttempt) {
        $attempt()->assertRedirect();
    }

    $attempt()->assertTooManyRequests();
});

it('sends a signed-in admin from the sign-in page to the dashboard', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('admin.login'))
        ->assertRedirect(route('admin.dashboard'));
});

it('signs the admin out', function () {
    $this->actingAs(User::factory()->create())
        ->post(route('admin.logout'))
        ->assertRedirect(route('admin.login'));

    $this->assertGuest();
});
