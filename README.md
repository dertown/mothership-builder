# Crew & Ship Builder for Mothership 1e

A free web page that builds a Mothership 1e character or refits a ship, and downloads the result as a fillable PDF. It has no server, no accounts and no libraries. Everything you enter stays in your browser.

**Use it:** open `index.html`, or host the folder on any static site.

## Host it on GitHub Pages
1. Put the contents of this folder in a public GitHub repository.
2. In the repository, open Settings > Pages. Under "Deploy from a branch", choose `main` and `/ (root)`.
3. After a minute or so the site is at `https://<your username>.github.io/<repository>/`.

## Trinkets and Patches
The 100 Trinkets and 100 Patches are the publisher's writing, so they are not included. The page rolls the number and you look it up in the book. If you have your own copy as a file, load it in the Gear step and the page fills the text in. It is JSON with 100 entries in each list, starting from 00:

    { "trinkets": ["...", "..."], "patches": ["...", "..."] }

## Rules notes
- Characters follow the Player's Survival Guide v1.2, p.4-9. Ships follow the Shipbreaker's Toolkit v1.2, p.6-29.
- Refit prices use the ship's Class as sold. Removing something gives no refund, and putting original equipment back is free.
- The book does not say how many times most upgrades can be repeated. Hardpoints, hangars, fuel bays and contraband holds can be; the rest are limited to one.
- The Raider, Freighter and Patrol Craft can each carry one small craft without a hangar. This is a reading of their descriptions.

## Tests
    node tests/run.mjs

Unofficial fan project, not affiliated with Tuesday Knight Games. Mothership is their trademark.
