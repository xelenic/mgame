@extends('layouts.admin')

@section('title', "{$game->title()} settings")

@section('content')
<div class="flex flex-wrap items-start justify-between gap-4">
    <div>
        <h1 class="text-2xl font-semibold">{{ $game->title() }} settings</h1>
        <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {{ $isCustomised ? 'Using the settings saved here.' : 'Using the default settings.' }}
            Kiosks switch to saved changes the next time they’re on the start screen, within a minute.
        </p>
    </div>
    <a href="{{ route('games.show', $game) }}" target="_blank" class="rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">Open game</a>
</div>

@if ($errors->any())
    <p role="alert" class="mt-8 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
        Nothing was saved. Fix the {{ $errors->count() === 1 ? 'setting' : 'settings' }} marked below and save again.
    </p>
@endif

<form method="POST" action="{{ route('admin.games.settings.update', $game) }}" class="mt-8">
    @csrf
    @method('PUT')

    <div class="flex flex-col gap-7 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        @foreach ($fields as $key => $field)
            <x-admin.setting-field :name="$key" :field="$field" :value="$settings[$key]" />
        @endforeach
    </div>

    <div class="mt-6 flex items-center gap-3">
        <button type="submit" class="cursor-pointer rounded-lg bg-zinc-900 px-4 py-2.5 font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
            Save settings
        </button>
        <a href="{{ route('admin.dashboard') }}" class="px-2 py-2.5 text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">Cancel</a>
    </div>
</form>

@if ($isCustomised)
    <form method="POST" action="{{ route('admin.games.settings.destroy', $game) }}" class="mt-10 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        @csrf
        @method('DELETE')
        <p class="text-sm text-zinc-500 dark:text-zinc-400">Forget the saved settings and go back to the defaults.</p>
        <button type="submit" class="mt-3 cursor-pointer rounded-lg border border-red-300 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950">
            Reset to defaults
        </button>
    </form>
@endif
@endsection
