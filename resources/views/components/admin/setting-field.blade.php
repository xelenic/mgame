@props(['name', 'field', 'value'])

@php($current = old($name, $value))

<div {{ $attributes->merge(['class' => 'flex flex-col gap-1.5']) }}>
    @if ($field['type'] === 'boolean')
        <input type="hidden" name="{{ $name }}" value="0">
        <label class="flex items-center gap-3">
            <input type="checkbox" id="{{ $name }}" name="{{ $name }}" value="1" @checked((bool) $current)
                class="size-4 rounded border-zinc-300 dark:border-zinc-700">
            <span class="text-sm font-medium">{{ $field['label'] }}</span>
        </label>
    @else
        <label for="{{ $name }}" class="text-sm font-medium">{{ $field['label'] }}</label>
        @if ($field['type'] === 'integer')
            <input type="number" id="{{ $name }}" name="{{ $name }}" value="{{ $current }}" min="{{ $field['min'] }}" max="{{ $field['max'] }}" step="1" required
                @class(['w-40 rounded-lg border bg-white px-3 py-2 tabular-nums focus:outline-none dark:bg-zinc-950', 'border-zinc-300 focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-300' => ! $errors->has($name), 'border-red-500' => $errors->has($name)])>
        @else
            <input type="text" id="{{ $name }}" name="{{ $name }}" value="{{ $current }}" maxlength="{{ $field['max'] }}" required
                @class(['w-full rounded-lg border bg-white px-3 py-2 focus:outline-none dark:bg-zinc-950', 'border-zinc-300 focus:border-zinc-900 dark:border-zinc-700 dark:focus:border-zinc-300' => ! $errors->has($name), 'border-red-500' => $errors->has($name)])>
        @endif
    @endif

    @error($name)
        <p class="text-sm text-red-600 dark:text-red-400">{{ $message }}</p>
    @enderror

    <p class="text-sm text-zinc-500 dark:text-zinc-400">
        @isset($field['help']){{ $field['help'] }} @endisset
        @if ($field['type'] === 'integer')
            {{ Number::format($field['min']) }} to {{ Number::format($field['max']) }}.
        @endif
        Default: {{ $field['type'] === 'boolean' ? ($field['default'] ? 'on' : 'off') : ($field['type'] === 'integer' ? Number::format($field['default']) : $field['default']) }}.
    </p>
</div>
