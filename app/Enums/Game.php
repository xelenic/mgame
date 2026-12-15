<?php

namespace App\Enums;

use App\Models\GameSetting;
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
     * How each setting is defined and edited, keyed by the name the game script reads.
     *
     * @return array<string, array{default: int|bool|string, type: 'integer'|'boolean'|'text', label: string, help?: string, min?: int, max?: int, rules?: list<string>}>
     */
    public function settingFields(): array
    {
        return config("games.{$this->value}.settings");
    }

    /**
     * @return array<string, int|bool|string>
     */
    public function defaultSettings(): array
    {
        return array_map(fn (array $field): int|bool|string => $field['default'], $this->settingFields());
    }

    /**
     * The settings a round is played with: the defaults, overridden by whatever the admin panel saved.
     * Saved values for settings that no longer exist are ignored.
     *
     * @return array<string, int|bool|string>
     */
    public function settings(): array
    {
        $defaults = $this->defaultSettings();
        $saved = GameSetting::query()->where('game', $this)->value('settings') ?? [];

        return array_replace($defaults, array_intersect_key($saved, $defaults));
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
