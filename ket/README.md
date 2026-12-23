# KET Word Review flashcards

Lives in the ket/ folder of studyenglishwithteacheredwin-tech/word-review (the Movers app stays at the root).
Live: https://studyenglishwithteacheredwin-tech.github.io/word-review/ket/
- index.html: only sets window.BOOK. The app itself is ../app/app.js and ../app/app.css, shared by all four books.
- data/ket/uNN.json: one file per unit (words, Vietnamese, IPA, picture, normal + slow audio).
- sw.js (cache word-review-ket-vN; bump N when data changes) + manifest.json for offline use and "Add to Home Screen".
- export.py: rebuilds data/ from the KET book kit + audio.
