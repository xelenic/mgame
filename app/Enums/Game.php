<?php

namespace App\Enums;

use Illuminate\Support\Number;

enum Game: string
{
    case ChocoCrush = 'choco-crush';
    case MixAndMatch = 'mix-and-match';

    public function title(): string
    {
        return config("games.{$this->value}.title");
    }

    /**
     * The words of the start-screen heading, one per line.
     *
     * @return list<string>
     */
    public function headingLines(): array
    {
        return config("games.{$this->value}.heading");
    }

    /**
     * The round settings the game script reads on boot.
     *
     * @return array<string, int|bool|string>
     */
    public function settings(): array
    {
        return config("games.{$this->value}.settings");
    }

    /**
     * What a guest has to do, e.g. "6,000 points in 60 seconds".
     */
    public function summary(): string
    {
        $settings = $this->settings();

        $goal = match ($this) {
            self::ChocoCrush => Number::format($settings['target']).' points',
            self::MixAndMatch => $settings['pairs'].' pairs',
        };

        return "{$goal} in {$settings['time']} seconds";
    }

    public function view(): string
    {
        return "games.{$this->value}";
    }
}
