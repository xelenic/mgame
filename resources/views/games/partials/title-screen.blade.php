{{-- START: the seven characters on a plain white backdrop, all at one scale (brand rules: public/games/mandm/README.txt) --}}
<section id="titleScreen" class="screen active">
  <div class="ts-arc"></div>
  <div class="ts-stage" id="tsStage">
    <img class="brand ts-brand" src="{{ $assetUrl }}/brand-logo.png" alt="M&amp;M'S">
    <h1 class="ts-title">@foreach ($game->headingLines() as $line)@unless ($loop->first)<br>@endunless{{ $line }}@endforeach</h1>
    <p class="ts-dare" id="tsDare"></p>
    <img class="ts-crew" src="{{ $assetUrl }}/crew.webp" width="1175" height="697" alt="Yellow, Purple, Blue, Red, Brown, Green and Orange">
    <button class="btn ts-play" id="btnPlay">Play</button>
    <button class="sq ts-gear" id="btnTitleSettings" aria-label="Settings"></button>
  </div>
</section>
