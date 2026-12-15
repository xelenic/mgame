<?php

namespace App\Http\Controllers;

use App\Enums\Game;
use App\Models\GamePlay;
use Illuminate\View\View;

class GameController extends Controller
{
    /**
     * The launcher: staff pick which game this kiosk runs.
     */
    public function index(): View
    {
        $todaysBestByGame = GamePlay::query()
            ->playedToday()
            ->groupBy('game')
            ->selectRaw('game, max(score) as best')
            ->toBase()
            ->pluck('best', 'game');

        return view('games.index', [
            'games' => Game::cases(),
            'todaysBestByGame' => $todaysBestByGame,
            'assetUrl' => $this->assetUrl(),
        ]);
    }

    public function show(Game $game): View
    {
        return view($game->view(), [
            'game' => $game,
            'assetUrl' => $this->assetUrl(),
            'gameConfig' => [
                'settings' => $game->settings(),
                'assetUrl' => $this->assetUrl(),
                'playsUrl' => route('api.v1.games.plays.store', $game),
                'settingsUrl' => route('api.v1.games.settings.show', $game),
            ],
        ]);
    }

    private function assetUrl(): string
    {
        return asset(config('games.asset_path'));
    }
}
