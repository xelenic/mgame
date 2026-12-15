@extends('layouts.kiosk')

@section('title', "M&M'S {$game->title()}")

@push('kiosk-styles')
  :root{--card-back:url('{{ $assetUrl }}/cards/back.png')}
@endpush

@push('kiosk-assets')
  @vite(['resources/css/games/mix-and-match.css', 'resources/js/games/mix-and-match.js'])
@endpush

@section('content')
<div id="app">
  @include('games.partials.title-screen', ['game' => $game, 'assetUrl' => $assetUrl])

  <section id="gameScreen" class="screen">
    <div class="topbar">
      <img class="brand game-brand" src="{{ $assetUrl }}/brand-logo.png" alt="M&amp;M'S">
      <div class="tb-side"><div class="tb-label">Pairs</div><div class="tb-num"><span id="hudPairs">0</span><small id="hudTotal">/{{ $game->settings()['pairs'] }}</small></div></div>
      <div class="tb-side"><div class="tb-label">Score</div><div class="tb-num" id="hudScore">0</div></div>
      <div class="tb-side"><div class="tb-label">Seconds left</div><div class="tb-num" id="timeBadge"><span id="hudTime"></span></div></div>
    </div>
    <div class="meters"><div class="meter"><i id="timeFill"></i></div><div class="note"><span id="note"></span></div></div>
    <div class="game-mid"><div class="grid" id="grid"></div></div>
    <div class="tray"><button class="sq" id="btnMenu" aria-label="Menu"></button></div>
  </section>
</div>

<div id="modal" class="modal hidden"><div class="card" id="card"></div></div>
<canvas id="fx"></canvas>
@endsection
