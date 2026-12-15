<?php

namespace Database\Factories;

use App\Enums\Game;
use App\Models\GameSetting;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GameSetting>
 */
class GameSettingFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'game' => Game::ChocoCrush,
            'settings' => [],
        ];
    }

    /**
     * Saved values for one game; settings left out keep their defaults.
     *
     * @param  array<string, int|bool|string>  $settings
     */
    public function forGame(Game $game, array $settings = []): static
    {
        return $this->state(fn (array $attributes) => [
            'game' => $game,
            'settings' => $settings,
        ]);
    }
}
