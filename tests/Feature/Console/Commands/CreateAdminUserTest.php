<?php

use App\Models\User;
use Illuminate\Support\Facades\Hash;

it('creates an account that can sign in to the admin panel', function () {
    $this->artisan('admin:create', ['email' => 'staff@example.com', '--name' => 'Kiosk Staff'])
        ->expectsQuestion('Password', 'kiosk-pass-2026')
        ->expectsQuestion('Confirm password', 'kiosk-pass-2026')
        ->assertSuccessful();

    $admin = User::sole();
    expect($admin->email)->toBe('staff@example.com')
        ->and($admin->name)->toBe('Kiosk Staff')
        ->and(Hash::check('kiosk-pass-2026', $admin->password))->toBeTrue();
});

it('refuses an email that already has an account', function () {
    User::factory()->create(['email' => 'staff@example.com']);

    $this->artisan('admin:create', ['email' => 'staff@example.com'])
        ->expectsOutputToContain('An account for staff@example.com already exists.')
        ->assertFailed();

    expect(User::count())->toBe(1);
});

it('refuses an address that is not an email', function () {
    $this->artisan('admin:create', ['email' => 'staff'])
        ->expectsOutputToContain('must be a valid email address')
        ->assertFailed();

    expect(User::count())->toBe(0);
});

it('creates no account when the passwords do not match', function () {
    $this->artisan('admin:create', ['email' => 'staff@example.com'])
        ->expectsQuestion('Password', 'kiosk-pass-2026')
        ->expectsQuestion('Confirm password', 'kiosk-pass-2027')
        ->expectsOutputToContain('The passwords don’t match. No account was created.')
        ->assertFailed();

    expect(User::count())->toBe(0);
});
