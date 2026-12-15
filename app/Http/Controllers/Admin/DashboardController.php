<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Game;
use App\Http\Controllers\Controller;
use App\Models\GamePlay;
use App\Models\GameSetting;
use Illuminate\View\View;

class DashboardController extends Controller
{
    /**
     * Today's rounds for each game and the latest rounds across all kiosks.
     */
    public function __invoke(): View
    {
        $todayByGame = GamePlay::query()
            ->playedToday()
            ->groupBy('game')
            ->selectRaw('game, count(*) as rounds, sum(case when won then 1 else 0 end) as wins, max(score) as best')
            ->toBase()
            ->get()
            ->keyBy('game');

        return view('admin.dashboard', [
            'games' => Game::cases(),
            'todayByGame' => $todayByGame,
            'customisedGames' => GameSetting::query()->pluck('game'),
            'recentPlays' => GamePlay::query()->latest()->limit(15)->get(),
        ]);
    }
}
