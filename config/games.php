<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Kiosk Day
    |--------------------------------------------------------------------------
    |
    | "Today's best" resets at midnight in this timezone. Set it to the
    | timezone the kiosks stand in, e.g. Asia/Colombo.
    |
    */

    'timezone' => env('GAMES_TIMEZONE', 'UTC'),

    /*
    |--------------------------------------------------------------------------
    | Artwork
    |--------------------------------------------------------------------------
    |
    | Folder under public/ that holds the logo, crew picture, fonts and cards.
    | The brand rules for this artwork are in its README.txt.
    |
    */

    'asset_path' => 'games/mandm',

    /*
    |--------------------------------------------------------------------------
    | Choco Crush
    |--------------------------------------------------------------------------
    |
    | One timed match-3 round per guest, no levels.
    |
    */

    'choco-crush' => [
        'title' => 'Choco Crush',
        'heading' => ['choco', 'crush'],
        'settings' => [
            'time' => 60,              // seconds on the clock
            'target' => 6000,          // score needed to win
            'colors' => 5,             // candy colours on the board (fewer = bigger combos = easier)
            'boosters' => 1,           // how many of each booster every guest gets
            'endOnTarget' => false,    // true: the round ends with a win the moment the target is hit
            'resultIdle' => 25,        // seconds the win / lose card stays up before returning to the start screen
            'menuIdle' => 45,          // seconds an untouched start card or pause menu stays up before returning
            'winText' => 'You beat the target!',
            'loseText' => 'Have another go!',
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Mix & Match
    |--------------------------------------------------------------------------
    |
    | One timed memory round per guest: pair each character with their candy.
    |
    */

    'mix-and-match' => [
        'title' => 'Mix & Match',
        'heading' => ['mix &', 'match'],
        'settings' => [
            'time' => 45,              // seconds on the clock
            'pairs' => 6,              // pairs on the board, 2 to 6 (6 = all twelve cards)
            'winPairs' => 6,           // pairs a guest needs to win a gift (lower it to make winning easier)
            'peek' => 3,               // seconds every card is shown face up before the clock starts (0 = no peek)
            'matchPoints' => 100,      // points for each pair
            'streakBonus' => 50,       // extra points for each pair found in a row without a miss
            'secondPoints' => 10,      // bonus points for every second left when the board is cleared
            'resultIdle' => 25,        // seconds the win / lose card stays up before returning to the start screen
            'menuIdle' => 45,          // seconds an untouched menu stays up before returning
            'winText' => 'Show this screen to our team to collect your gift.',
            'loseText' => 'Have another go!',
        ],
    ],

];
