<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Game;
use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\JsonResource;

class GameSettingController extends Controller
{
    /**
     * The settings a kiosk should be playing with, so it can reload between guests when they change.
     */
    public function show(Game $game): JsonResource
    {
        return JsonResource::make($game->settings());
    }
}
