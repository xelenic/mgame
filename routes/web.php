<?php

use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\GameSettingController;
use App\Http\Controllers\Admin\SessionController;
use App\Http\Controllers\GameController;
use Illuminate\Support\Facades\Route;

Route::get('/', [GameController::class, 'index'])->name('games.index');
Route::get('/games/{game}', [GameController::class, 'show'])->name('games.show');

Route::prefix('admin')->name('admin.')->group(function () {
    Route::middleware('guest')->group(function () {
        Route::get('/login', [SessionController::class, 'create'])->name('login');
        Route::post('/login', [SessionController::class, 'store'])
            ->middleware('throttle:admin-login')
            ->name('login.store');
    });

    Route::middleware('auth')->group(function () {
        Route::post('/logout', [SessionController::class, 'destroy'])->name('logout');

        Route::get('/', DashboardController::class)->name('dashboard');

        Route::get('/games/{game}/settings', [GameSettingController::class, 'edit'])->name('games.settings.edit');
        Route::put('/games/{game}/settings', [GameSettingController::class, 'update'])->name('games.settings.update');
        Route::delete('/games/{game}/settings', [GameSettingController::class, 'destroy'])->name('games.settings.destroy');
    });
});
