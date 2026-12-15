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
    | Game Settings
    |--------------------------------------------------------------------------
    |
    | Each setting has its default value and how the admin panel edits it:
    | an "integer" between min and max, a "boolean" switch, or "text" of at
    | most max characters. Values saved in the admin panel override the
    | defaults. To add a setting, add it here and read it in the game's
    | script as KIOSK.<key>.
    |
    */

    'choco-crush' => [
        'title' => 'Choco Crush',
        'heading' => ['choco', 'crush'],
        'settings' => [
            'time' => [
                'default' => 60, 'type' => 'integer', 'min' => 10, 'max' => 600,
                'label' => 'Seconds on the clock',
                'help' => 'Matching a +5s candy adds time.',
            ],
            'target' => [
                'default' => 6000, 'type' => 'integer', 'min' => 100, 'max' => 100000,
                'label' => 'Score to win',
                'help' => 'The second and third markers on the score bar sit at 1.5 and 2.2 times this score.',
            ],
            'colors' => [
                'default' => 5, 'type' => 'integer', 'min' => 4, 'max' => 6,
                'label' => 'Candy colours',
                'help' => 'Fewer colours make bigger combos, so the round is easier.',
            ],
            'boosters' => [
                'default' => 1, 'type' => 'integer', 'min' => 0, 'max' => 9,
                'label' => 'Uses of each booster',
                'help' => 'Applies to the hammer, row clear, column clear and colour clear. 0 turns boosters off.',
            ],
            'endOnTarget' => [
                'default' => false, 'type' => 'boolean',
                'label' => 'End the round when the target is hit',
                'help' => 'When off, guests keep playing until the clock runs out.',
            ],
            'resultIdle' => [
                'default' => 25, 'type' => 'integer', 'min' => 5, 'max' => 300,
                'label' => 'Result card timeout (seconds)',
                'help' => 'How long the win or lose card stays up before the start screen comes back.',
            ],
            'menuIdle' => [
                'default' => 45, 'type' => 'integer', 'min' => 10, 'max' => 600,
                'label' => 'Menu timeout (seconds)',
                'help' => 'How long an untouched start card or pause menu stays up.',
            ],
            'winText' => [
                'default' => 'You beat the target!', 'type' => 'text', 'max' => 160,
                'label' => 'Win message',
            ],
            'loseText' => [
                'default' => 'Have another go!', 'type' => 'text', 'max' => 160,
                'label' => 'Lose message',
            ],
        ],
    ],

    'mix-and-match' => [
        'title' => 'Mix & Match',
        'heading' => ['mix &', 'match'],
        'settings' => [
            'time' => [
                'default' => 45, 'type' => 'integer', 'min' => 10, 'max' => 600,
                'label' => 'Seconds on the clock',
            ],
            'pairs' => [
                'default' => 6, 'type' => 'integer', 'min' => 2, 'max' => 6,
                'label' => 'Pairs on the board',
                'help' => '6 uses all twelve cards.',
            ],
            'winPairs' => [
                'default' => 6, 'type' => 'integer', 'min' => 1, 'max' => 6, 'rules' => ['lte:pairs'],
                'label' => 'Pairs needed to win a gift',
                'help' => 'Lower it to make winning easier. It can’t be more than the pairs on the board.',
            ],
            'peek' => [
                'default' => 3, 'type' => 'integer', 'min' => 0, 'max' => 10,
                'label' => 'Peek before the clock starts (seconds)',
                'help' => 'Every card is shown face up for this long. 0 turns the peek off.',
            ],
            'matchPoints' => [
                'default' => 100, 'type' => 'integer', 'min' => 0, 'max' => 10000,
                'label' => 'Points for each pair',
            ],
            'streakBonus' => [
                'default' => 50, 'type' => 'integer', 'min' => 0, 'max' => 10000,
                'label' => 'Streak bonus',
                'help' => 'Extra points for each pair found in a row without a miss.',
            ],
            'secondPoints' => [
                'default' => 10, 'type' => 'integer', 'min' => 0, 'max' => 1000,
                'label' => 'Points per second left',
                'help' => 'Awarded when the board is cleared before the clock runs out.',
            ],
            'resultIdle' => [
                'default' => 25, 'type' => 'integer', 'min' => 5, 'max' => 300,
                'label' => 'Result card timeout (seconds)',
                'help' => 'How long the win or lose card stays up before the start screen comes back.',
            ],
            'menuIdle' => [
                'default' => 45, 'type' => 'integer', 'min' => 10, 'max' => 600,
                'label' => 'Menu timeout (seconds)',
                'help' => 'How long an untouched start card or pause menu stays up.',
            ],
            'winText' => [
                'default' => 'Show this screen to our team to collect your gift.', 'type' => 'text', 'max' => 160,
                'label' => 'Win message',
                'help' => 'Shown on a yellow panel under the score.',
            ],
            'loseText' => [
                'default' => 'Have another go!', 'type' => 'text', 'max' => 160,
                'label' => 'Lose message',
            ],
        ],
    ],

];
