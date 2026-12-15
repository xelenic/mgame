@extends('layouts.admin')

@section('title', 'Sign in')

@section('content')
<div class="mx-auto mt-12 max-w-sm">
    <h1 class="text-2xl font-semibold">Games admin</h1>
    <p class="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Sign in to change the kiosk game settings.</p>

    <form method="POST" action="{{ route('admin.login.store') }}" class="mt-8 flex flex-col gap-5 rounded-xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        @csrf

        <div class="flex flex-col gap-1.5">
            <label for="email" class="text-sm font-medium">Email</label>
            <input id="email" name="email" type="email" value="{{ old('email') }}" required autofocus autocomplete="username"
                class="rounded-lg border border-zinc-300 bg-white px-3 py-2 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300">
            @error('email')
                <p class="text-sm text-red-600 dark:text-red-400">{{ $message }}</p>
            @enderror
        </div>

        <div class="flex flex-col gap-1.5">
            <label for="password" class="text-sm font-medium">Password</label>
            <input id="password" name="password" type="password" required autocomplete="current-password"
                class="rounded-lg border border-zinc-300 bg-white px-3 py-2 focus:border-zinc-900 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:focus:border-zinc-300">
            @error('password')
                <p class="text-sm text-red-600 dark:text-red-400">{{ $message }}</p>
            @enderror
        </div>

        <label class="flex items-center gap-2 text-sm">
            <input type="checkbox" name="remember" value="1" class="size-4 rounded border-zinc-300 dark:border-zinc-700">
            Keep me signed in
        </label>

        <button type="submit" class="cursor-pointer rounded-lg bg-zinc-900 px-4 py-2.5 font-medium text-white hover:bg-zinc-700 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
            Sign in
        </button>
    </form>
</div>
@endsection
