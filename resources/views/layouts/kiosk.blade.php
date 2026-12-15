<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#ffd100">
<title>@yield('title')</title>
<style>
  /* the brand fonts ship with the artwork in public/{{ config('games.asset_path') }} */
  @font-face{font-family:'All Together Serif';src:url('{{ $assetUrl }}/fonts/AllTogetherSerif-CnBold.otf') format('opentype');font-weight:700;font-display:block}
  @font-face{font-family:'All Together Serif Wide';src:url('{{ $assetUrl }}/fonts/AllTogetherSerif-WideBlk.otf') format('opentype');font-weight:900;font-display:block}
  @font-face{font-family:'All Together Sans';src:url('{{ $assetUrl }}/fonts/AllTogetherSans-CnBold.otf') format('opentype');font-weight:700;font-display:block}
  @stack('kiosk-styles')
</style>
@stack('kiosk-assets')
</head>
<body>
@yield('content')
@isset($gameConfig)
<script type="application/json" id="game-config">@json($gameConfig)</script>
@endisset
</body>
</html>
