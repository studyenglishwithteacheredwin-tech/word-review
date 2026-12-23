# Word Review flashcards (Movers)

Static web app: open index.html on any web host (GitHub Pages).
- app/app.js + app/app.css — the whole app (Learn / Listen / Spell / Test / My tricky words), shared by all four books. Progress is saved on the phone.
- index.html (here and in starters/, flyers/, ket/) — only sets window.BOOK: the book's id, name and saved-progress key.
- data/movers/uNN.json — one file per unit: words, Vietnamese, tricky part, picture and audio.
- sw.js + manifest.json — offline cache and "Add to Home Screen". Raise the cache number only when a unit file in data/ changes: raising it throws away the units saved on every phone.
- export.py — rebuilds data/ from the Movers book kit + audio (run again after any word or picture change).
To add Starters / Flyers / KET later: export to data/<level>/ and add a level picker.


## Flyers
flyers/ — Flyers Word Review app (27 units, 477 words). Live at /word-review/flyers/. Own service worker cache and progress keys.

## Word games
game/ — Captain Snap's Word Party (Hot Tiles, Bumper Bash, Captain Says) for one child alone; the only computer player is the bumper in Bumper Bash, who never goes for a picture. All four apps open it from a unit ("Play the word games", or #u05-play) and hand it that unit's words, pictures and audio, so new words need no change here. Own service worker (word-review-game-vN): raise N when a file in game/assets/ changes.
