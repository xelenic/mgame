<?php

use App\Http\Controllers\Api\V1\GamePlayController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->name('api.v1.')->group(function () {
    // Kiosks post here without a session: a CSRF token would expire on a page left open all day.
    Route::post('/games/{game}/plays', [GamePlayController::class, 'store'])
        ->middleware('throttle:60,1')
        ->name('games.plays.store');
});
