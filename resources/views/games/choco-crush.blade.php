@extends('layouts.kiosk')

@section('title', "M&M'S {$game->title()}")

@push('kiosk-assets')
  @vite(['resources/css/games/choco-crush.css', 'resources/js/games/choco-crush.js'])
@endpush

@section('content')
<div id="app">
  @include('games.partials.title-screen', ['game' => $game, 'assetUrl' => $assetUrl])

  <section id="gameScreen" class="screen">
    <div class="topbar" id="gameTop">
      <img class="brand game-brand" src="{{ $assetUrl }}/brand-logo.png" alt="M&amp;M'S">
      <div class="tb-side"><div class="tb-label">Score</div><div class="tb-num" id="hudScore">0</div></div>
      <div class="goals" id="hudGoals"></div>
      <div class="tb-side"><div class="tb-label">Seconds left</div><div class="tb-num" id="timeBadge"><span id="hudTime"></span></div></div>
    </div>
    <div class="game-mid">
      <div class="meters" id="goalRow">
        <div class="meter"><i id="scoreFill"></i><div class="mk" id="mk0"></div><div class="mk" id="mk1"></div><div class="mk" id="mk2"></div></div>
        <div class="meter time"><i id="timeFill"></i></div>
      </div>
      <div id="boardWrap"><canvas id="board"></canvas><div class="booster-tip" id="boosterTip"></div></div>
    </div>
    <div class="tray" id="tray">
      <div class="boosters" id="boosters"></div>
      <div class="sep"></div>
      <button class="sq booster" id="btnGameMenu" aria-label="Menu"></button>
    </div>
  </section>
</div>
<div id="toast"></div>

<div id="modal" class="modal hidden"><div class="card" id="card"></div></div>
<canvas id="fx"></canvas>
@endsection
