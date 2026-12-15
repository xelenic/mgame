<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreGamePlayRequest extends FormRequest
{
    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'score' => ['required', 'integer', 'min:0', 'max:1000000'],
            'won' => ['required', 'boolean'],
            'duration_seconds' => ['nullable', 'integer', 'min:0', 'max:3600'],
            'stats' => ['nullable', 'array', 'max:10'],
            'stats.*' => ['integer', 'min:0', 'max:1000000'],
        ];
    }
}
