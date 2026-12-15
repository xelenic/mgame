<?php

namespace Database\Factories;

use App\Enums\Game;
use App\Models\GamePlay;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<GamePlay>
 */
class GamePlayFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'game' => fake()->randomElement(Game::cases()),
            'score' => fake()->numberBetween(0, 12000),
            'won' => fake()->boolean(),
            'duration_seconds' => fake()->numberBetween(20, 90),
            'stats' => null,
        ];
    }

    public function forGame(Game $game): static
    {
        return $this->state(fn (array $attributes) => ['game' => $game]);
    }
}
