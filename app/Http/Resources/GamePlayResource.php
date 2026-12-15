<?php

namespace App\Http\Resources;

use App\Models\GamePlay;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin GamePlay
 */
class GamePlayResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'game' => $this->game,
            'score' => $this->score,
            'won' => $this->won,
            'duration_seconds' => $this->duration_seconds,
            'stats' => $this->stats,
            'played_at' => $this->created_at,
        ];
    }
}
