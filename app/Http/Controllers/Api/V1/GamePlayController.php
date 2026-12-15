<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Game;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreGamePlayRequest;
use App\Http\Resources\GamePlayResource;
use App\Models\GamePlay;

class GamePlayController extends Controller
{
    /**
     * Save a finished kiosk round and report where it stands against today's best.
     */
    public function store(StoreGamePlayRequest $request, Game $game): GamePlayResource
    {
        $previousBest = GamePlay::todaysBest($game);

        $play = GamePlay::create([
            'game' => $game,
            ...$request->safe()->only(['score', 'won', 'duration_seconds', 'stats']),
        ]);

        return GamePlayResource::make($play)->additional([
            'meta' => [
                'today_best' => max($previousBest, $play->score),
                'is_new_best' => $play->score > $previousBest,
            ],
        ]);
    }
}
