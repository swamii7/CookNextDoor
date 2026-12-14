---
name: Location-driven headings
description: Owner decision that Discover headings follow the customer's detected/chosen area, never a fixed city.
---
Discover headings name the customer's chosen or detected area (first part of the location label); before a location exists they name no city.
**Why:** owner said "map should detect user location"; a hard-coded "Panvel" heading was reported as a bug.
**How to apply:** device positions are named via reverse geocoding (Nominatim); if naming fails show "Current location", never a guessed area. Municipal ward names ("F/N Ward") are skipped in favour of locality names.
