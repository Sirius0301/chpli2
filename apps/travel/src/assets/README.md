# Offline basemap tiles

`offline-tiles/{z}/{x}/{y}.png` is a bundled low-resolution tile pyramid
(zoom 0–4, 256×128 equirectangular tiles). The map tab crops the tiles to the
current trip view and overlays Travel nodes/routes; no online tile server or
network request is required.

The tiles are generated from Natural Earth public-domain country geometry
(https://www.naturalearthdata.com/) at 110m resolution. Only low zoom levels
are bundled, so the map is intended for rough route orientation rather than
street-level detail.
