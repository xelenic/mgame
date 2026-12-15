<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>@yield('title') · Games admin</title>
    @fonts
    @vite(['resources/css/app.css'])
</head>
<body class="min-h-screen bg-zinc-50 font-sans text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100">
    @auth
        <header class="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <nav class="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-sm">
                <a href="{{ route('admin.dashboard') }}" class="font-semibold">Games admin</a>
                <a href="{{ route('admin.dashboard') }}" @class(['text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white', 'text-zinc-900! dark:text-white!' => request()->routeIs('admin.dashboard')])>Dashboard</a>
                @foreach (App\Enums\Game::cases() as $navGame)
                    <a href="{{ route('admin.games.settings.edit', $navGame) }}" @class(['text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white', 'text-zinc-900! dark:text-white!' => request()->route('game') === $navGame])>{{ $navGame->title() }}</a>
                @endforeach
                <div class="ml-auto flex items-center gap-4">
                    <a href="{{ route('games.index') }}" class="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">Kiosk launcher</a>
                    <form method="POST" action="{{ route('admin.logout') }}">
                        @csrf
                        <button type="submit" class="cursor-pointer text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">Sign out</button>
                    </form>
                </div>
            </nav>
        </header>
    @endauth

    <main class="mx-auto max-w-5xl px-6 py-10">
        @if (session('status'))
            <p role="status" class="mb-8 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200">
                {{ session('status') }}
            </p>
        @endif

        @yield('content')
    </main>
</body>
</html>
