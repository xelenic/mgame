@extends('layouts.admin')

@section('title', 'Dashboard')

@section('content')
<h1 class="text-2xl font-semibold">Dashboard</h1>
<p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Today counts from midnight, {{ config('games.timezone') }} time.</p>

<div class="mt-8 grid gap-6 md:grid-cols-2">
    @foreach ($games as $game)
        @php($today = $todayByGame->get($game->value))
        <section class="flex flex-col rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
            <div class="flex items-start justify-between gap-4">
                <div>
                    <h2 class="text-lg font-semibold">{{ $game->title() }}</h2>
                    <p class="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{{ $game->summary() }}</p>
                </div>
                @if ($customisedGames->contains($game))
                    <span class="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">Custom settings</span>
                @else
                    <span class="shrink-0 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">Default settings</span>
                @endif
            </div>

            <dl class="mt-6 grid grid-cols-3 gap-4">
                <div>
                    <dt class="text-xs text-zinc-500 dark:text-zinc-400">Rounds today</dt>
                    <dd class="mt-1 text-2xl font-semibold tabular-nums">{{ Number::format($today->rounds ?? 0) }}</dd>
                </div>
                <div>
                    <dt class="text-xs text-zinc-500 dark:text-zinc-400">Won</dt>
                    <dd class="mt-1 text-2xl font-semibold tabular-nums">{{ Number::format($today->wins ?? 0) }}</dd>
                </div>
                <div>
                    <dt class="text-xs text-zinc-500 dark:text-zinc-400">Today’s best</dt>
                    <dd class="mt-1 text-2xl font-semibold tabular-nums">{{ Number::format($today->best ?? 0) }}</dd>
                </div>
            </dl>

            <div class="mt-6 flex gap-3 text-sm">
                <a href="{{ route('admin.games.settings.edit', $game) }}" class="rounded-lg bg-zinc-900 px-3.5 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">Edit settings</a>
                <a href="{{ route('games.show', $game) }}" target="_blank" class="rounded-lg border border-zinc-300 px-3.5 py-2 font-medium hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">Open game</a>
            </div>
        </section>
    @endforeach
</div>

<section class="mt-12">
    <h2 class="text-lg font-semibold">Latest rounds</h2>

    @if ($recentPlays->isEmpty())
        <p class="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No rounds have been played yet.</p>
    @else
        <div class="mt-4 overflow-x-auto rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <table class="w-full text-left text-sm">
                <thead class="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <tr>
                        <th class="px-4 py-3 font-medium">When</th>
                        <th class="px-4 py-3 font-medium">Game</th>
                        <th class="px-4 py-3 text-right font-medium">Score</th>
                        <th class="px-4 py-3 font-medium">Result</th>
                        <th class="px-4 py-3 text-right font-medium">Time played</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-zinc-100 dark:divide-zinc-800">
                    @foreach ($recentPlays as $play)
                        <tr>
                            <td class="px-4 py-3 whitespace-nowrap text-zinc-500 dark:text-zinc-400">{{ $play->created_at->timezone(config('games.timezone'))->format('D j M, H:i') }}</td>
                            <td class="px-4 py-3">{{ $play->game->title() }}</td>
                            <td class="px-4 py-3 text-right tabular-nums">{{ Number::format($play->score) }}</td>
                            <td class="px-4 py-3">
                                @if ($play->won)
                                    <span class="text-green-700 dark:text-green-400">Won</span>
                                @else
                                    <span class="text-zinc-500 dark:text-zinc-400">Lost</span>
                                @endif
                            </td>
                            <td class="px-4 py-3 text-right tabular-nums">{{ $play->duration_seconds !== null ? $play->duration_seconds.'s' : '—' }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif
</section>
@endsection
