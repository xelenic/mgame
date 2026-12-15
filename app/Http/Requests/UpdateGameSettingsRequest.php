<?php

namespace App\Http\Requests;

use App\Enums\Game;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateGameSettingsRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return array_map(fn (array $field): array => [
            ...match ($field['type']) {
                'integer' => ['required', 'integer', "min:{$field['min']}", "max:{$field['max']}"],
                'boolean' => ['required', 'boolean'],
                'text' => ['required', 'string', "max:{$field['max']}"],
            },
            ...($field['rules'] ?? []),
        ], $this->game()->settingFields());
    }

    /**
     * Name each field by its label in error messages.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return array_map(fn (array $field): string => mb_strtolower($field['label']), $this->game()->settingFields());
    }

    /**
     * The validated settings with the types the game script expects: numbers, not form strings.
     *
     * @return array<string, int|bool|string>
     */
    public function gameSettings(): array
    {
        $validated = $this->validated();

        return collect($this->game()->settingFields())
            ->map(fn (array $field, string $key): int|bool|string => match ($field['type']) {
                'integer' => (int) $validated[$key],
                'boolean' => (bool) $validated[$key],
                'text' => (string) $validated[$key],
            })
            ->all();
    }

    private function game(): Game
    {
        return $this->route('game');
    }
}
