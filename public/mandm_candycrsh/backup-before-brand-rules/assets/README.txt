TITLE SCREEN ARTWORK
====================

assets/title/  (used by the welcome screen - keep this folder next to index.html)
  bg.webp              Candy-land background cut from the welcome-screen mockup,
                       with the logo, characters, candies and buttons removed.
  title.webp           "CHOCO CRUSH" logo.
  candy-*.webp         The 8 floating candies (each one floats and bobs).
  play.webp, gear.webp The PLAY and settings buttons.
  coco*.webp, berry*.webp
                       Original mascots standing on the chocolate (plus their
                       blink frames).

MAP SCREEN ARTWORK
==================

assets/map/  (used by the level map - keep this folder next to index.html)
  bg.webp              The candy-land river scene cut from the map mockup, with the
                       characters, pads, logo, top bar and buttons removed.
  pad-*.webp           Level pads with the numbers erased (the game draws the numbers).
                       brown/red come from the mockup; orange/green/blue/purple are
                       recoloured red pads; yellow = current level; lock = locked level.
  glow.webp, pin.webp  Glow ring around the current level and the marker above it
                       (the marker shows Coco's face).
  star.webp            Level star (grey when not earned).
  topbar.webp, coin.webp
                       Top bar (stars total, coins, logo).
  btn-gear.webp, btn-play.webp, btn-chest.webp
                       Settings, PLAY and daily-treasure buttons.
The map shows 9 levels per page; swipe up/down or use the arrow buttons to change page.
Coco and Berry reuse the mascot sprites from assets/title/.

OPTIONAL LICENSED ARTWORK
-------------------------
The welcome screen works without these. If you have the rights to use them
(for example, files supplied by the brand owner), drop PNGs here with these
exact names and refresh. They appear where they sit in the mockup:

  brand-logo.png   Brand logo above the "CHOCO CRUSH" title.
                   Transparent PNG, about 1100 x 500 px. When it is present the
                   title moves down to make room for it, as in the mockup.
                   It also appears in the map's top bar, above the small title.

  characters.png   Character artwork standing on the chocolate in the middle
                   of the screen (it replaces the Coco and Berry mascots). Transparent PNG,
                   about 1350 x 1080 px, feet touching the bottom edge.

  map-character-left.png    Map screen: character standing on the grass at the
                            left (replaces Coco there). Transparent PNG, about
                            430 x 450 px, feet touching the bottom edge.
  map-character-right.png   Map screen: character standing by the bushes at the
                            right (replaces Berry there). Transparent PNG, about
                            420 x 370 px, feet touching the bottom edge.

If a file is missing, its slot is simply hidden.
