<?php

namespace App\Models;

use App\Enums\Game;
use Database\Factories\GamePlayFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['game', 'score', 'won', 'duration_seconds', 'stats'])]
class GamePlay extends Model
{
    /** @use HasFactory<GamePlayFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'game' => Game::class,
            'score' => 'integer',
            'won' => 'boolean',
            'duration_seconds' => 'integer',
            'stats' => 'array',
        ];
    }

    /**
     * The highest score of the kiosk day so far, or 0 before the first round.
     */
    public static function todaysBest(Game $game): int
    {
        return (int) static::query()->forGame($game)->playedToday()->max('score');
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function forGame(Builder $query, Game $game): void
    {
        $query->where('game', $game);
    }

    /**
     * Rounds played since midnight in the kiosks' timezone.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function playedToday(Builder $query): void
    {
        $startOfKioskDay = now(config('games.timezone'))
            ->startOfDay()
            ->setTimezone(config('app.timezone'));

        $query->where('created_at', '>=', $startOfKioskDay);
    }
}
