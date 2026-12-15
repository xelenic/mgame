@extends('layouts.kiosk')

@section('title', "M&M'S Games")

@push('kiosk-assets')
  @vite(['resources/css/games/launcher.css'])
@endpush

@section('content')
<main class="launcher">
  <div class="ts-arc"></div>
  <div class="launcher-inner">
    <img class="brand launcher-brand" src="{{ $assetUrl }}/brand-logo.png" alt="M&amp;M'S">
    <h1 class="launcher-title">Pick a game</h1>

    <ul class="launcher-games">
      @foreach ($games as $game)
        <li class="launcher-game">
          <h2>{{ $game->title() }}</h2>
          <p>{{ $game->summary() }}</p>
          <p class="launcher-best">Today’s best <b>{{ Number::format($todaysBestByGame[$game->value] ?? 0) }}</b></p>
          <a class="btn" href="{{ route('games.show', $game) }}">Play</a>
        </li>
      @endforeach
    </ul>

    <a class="launcher-admin" href="{{ route('admin.dashboard') }}">Admin</a>
  </div>
</main>
@endsection
