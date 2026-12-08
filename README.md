# TARKAM! Final Gang Melati vs Gang Kenanga

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Samwell22/tarkam-gang-melati/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Samwell22/tarkam-gang-melati/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Game sepak bola jalanan 5 lawan 5 di atas lapangan kampung: Gang Melati (merah) melawan Gang Kenanga (biru) di final Tarkam Cup. Sekali main 90 detik, tanpa wasit, tanpa ampun — yang kalah traktir es teh.

## Cara main

- **WASD / panah**: gerakkan pemain yang dikontrol (otomatis pindah ke pemain Melati terdekat bola)
- **Shift**: lari cepat (menguras stamina, pulih saat tidak lari)
- **Spasi**: oper ke rekan setim searah hadap
- **Tahan J / Enter lalu lepas**: tembak (makin lama ditahan, makin keras)
- **Klik rekan setim**: oper langsung ke dia
- **K**: oper cepat
- **P / Esc**: jeda
- **M**: suara hidup/mati
- **R**: main lagi setelah peluit panjang

Lemparan ke dalam kalau bola keluar sisi lapangan, tendangan gawang kalau keluar di belakang gawang. Gol dirayakan penonton, skor dan jam selalu terlihat di papan skor atas.

## Menjalankan

Buka `game/index.html` di browser modern, atau sajikan folder `game/` lewat server statis apa pun:

```sh
cd game
python3 -m http.server
```

Game sepenuhnya statis dan offline: tanpa build step, tanpa library, tanpa request jaringan, tanpa gambar/font/audio luar. Suara (tendangan, peluit, sorakan) dibuat sintetis dengan WebAudio.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
