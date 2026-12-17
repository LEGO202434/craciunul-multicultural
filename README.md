# Crăciunul Multicultural – Japonia 🎄🗡️

Mini-jocuri pentru sceneta „Moș Crăciun cu sabie” (Kichibei, Tokyo 1874).
Merge pe telefon, tabletă și calculator, fără cont și fără instalare.

## Unde e ce
- `index.html`, `css/`, `js/`, `assets/` – site-ul
- `js/quiz-questions.js` – **întrebările quiz-ului** (singurul fișier de schimbat pentru quiz)
- `js/firebase-config.js` – configurația Firebase pentru clasament
- `js/filtru.js` – filtru cuvinte urâte pentru numele din clasament
- regulile de securitate ale bazei de date sunt puse direct în Firebase (Firestore → Rules)
- `qr.png` – codul QR către site

## Muzica
`assets/music/craciun.mp3` – „クリスマスは君のもの！” de ©️techan (Ohana Music Spot),
https://www.youtube.com/watch?v=xObil0cVB-I , licență Creative Commons Attribution (CC BY).
Dacă o folosești și pe afiș, în prezentare sau pe scenă, scrie „©️techan” (cererea autorului).

## Cum schimb întrebările quiz-ului
Deschide `js/quiz-questions.js`. Fiecare întrebare are `intrebare`, `variante` (2–4),
`corect` (1 = prima variantă) și `explicatie`. Salvează și publică din nou.

## Cum golesc clasamentele înainte de eveniment
Firebase Console → proiectul tău → Firestore Database → Data → pe fiecare colecție
(`catch`, `slice`, `duel`, `runner`, `defense`, `rhythm`, `rpg`) apasă ⋮ → **Delete collection**.
Colecțiile se creează singure la primul scor salvat.
