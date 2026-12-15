<?php

namespace App\Models;

use App\Enums\Game;
use Database\Factories\GameSettingFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * The settings saved for one game in the admin panel. Defaults live in config/games.php.
 */
#[Fillable(['game', 'settings'])]
class GameSetting extends Model
{
    /** @use HasFactory<GameSettingFactory> */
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
            'settings' => 'array',
        ];
    }
}
