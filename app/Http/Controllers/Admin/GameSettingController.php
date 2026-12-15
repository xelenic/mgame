<?php

namespace App\Http\Controllers\Admin;

use App\Enums\Game;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateGameSettingsRequest;
use App\Models\GameSetting;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;

class GameSettingController extends Controller
{
    public function edit(Game $game): View
    {
        return view('admin.games.settings', [
            'game' => $game,
            'fields' => $game->settingFields(),
            'settings' => $game->settings(),
            'isCustomised' => GameSetting::query()->where('game', $game)->exists(),
        ]);
    }

    public function update(UpdateGameSettingsRequest $request, Game $game): RedirectResponse
    {
        GameSetting::updateOrCreate(['game' => $game], ['settings' => $request->gameSettings()]);

        return to_route('admin.games.settings.edit', $game)
            ->with('status', "{$game->title()} settings saved. Kiosks switch to them the next time they're on the start screen.");
    }

    /**
     * Go back to the defaults in config/games.php.
     */
    public function destroy(Game $game): RedirectResponse
    {
        GameSetting::query()->where('game', $game)->delete();

        return to_route('admin.games.settings.edit', $game)
            ->with('status', "{$game->title()} is back on its default settings.");
    }
}
