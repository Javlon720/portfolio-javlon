# Stadium Portfolio — o'ynaladigan 3D futbol portfolio

Sayt futbol o'yini bilan ochiladi: kamera stadionga tashqaridan yaqinlashadi, chiroqlar yonadi,
o'yinchi maydon markazida paydo bo'lib to'p bilan yura boshlaydi. Tashrifchi uni boshqarib gol
uradi — sekin kadr, mushaklar, takror (replay) — so'ng to'p kameraga uchib keladi va stadion
portfolioga aylanadi. O'ynashni istamaganlar uchun har doim **Skip** tugmasi bor.

**Stack:** Next.js 15 · React 19 · TypeScript · Tailwind CSS 4 · Three.js · React Three Fiber ·
Drei · Rapier (fizika) · Zustand · GSAP ScrollTrigger · Framer Motion · Lenis · Web Audio API ·
postprocessing · Vitest

## Ishga tushirish

```bash
pnpm install
pnpm dev            # ishlab chiqish: http://localhost:3000
pnpm build          # production build
pnpm start          # FAQAT `pnpm build` dan keyin ishlaydi
pnpm test           # unit va fizika testlari (Vitest)
pnpm typecheck
```

`pnpm start` "Could not find a production build" desa — avval `pnpm build` ni ishga tushiring.

## Boshqaruv

| | Klaviatura / sichqoncha | Telefon |
| --- | --- | --- |
| Harakat | `W` `A` `S` `D` yoki strelkalar | chap joystik (yarmigacha — yurish) |
| Sprint | `Shift` | **Sprint** tugmasi |
| Zarba | `Space` — ushlab turing, qo'yib yuboring. Belgidan o'tsa — kuchli zarba | **Shoot** |
| Chip (darvozabon ustidan) | `E` | **Chip** |
| Lob (baland yoy) | `Q` | **Lob** |
| Kurl (burama zarba) | zarba paytida `A` / `D` | joystikni yonga |
| Kamera | sichqoncha bilan sudrash (`A`/`D` ham buradi) | ekranni sudrash |

Zarba o'yinchi qarab turgan tomonga ketadi; yerdagi chiziq va darvozadagi halqa taxminiy nishonni
ko'rsatadi. Gol urish yo'llari: burchakka zarba, darvozabon oldinga chiqqanda chip, yoki uni aylanib
o'tish. Markazga zarbalarni darvozabon oladi.

## Sozlash

| Fayl | Nima |
| --- | --- |
| [`src/config/portfolio.config.ts`](src/config/portfolio.config.ts) | ism, forma, raqam, reyting, avatar, biografiya, ko'nikmalar, loyihalar, karyera, aloqa, havolalar |
| [`src/config/game.config.ts`](src/config/game.config.ts) | harakat tezliklari, zarba kuchi va burchaklari, to'p fizikasi, darvozabon reaksiyasi, kamera, sifat darajalari, ovoz |

`/?edit` — jonli sozlash paneli (dev rejimida doim ko'rinadi). `/?debug` — o'yin holati konsolda
`window.__game` orqali ko'rinadi.

### Ovoz fayllari

Loyihada audio fayllar yo'q: hushtak, stadion shovqini, gol va fon musiqasi hozircha Web Audio'da
sintez qilingan zaxira ovozlardir. O'zingizda huquqi bor fayllarni `public/audio/` ga qo'yib,
`game.config.ts → audio.sources` da yo'lini yozing:

```ts
sources: {
  music: '/audio/music.mp3',
  whistle: '/audio/whistle.mp3',
  ambience: ['/audio/crowd-a.mp3', '/audio/crowd-b.mp3'], // krossfeyd bilan aylanadi
  goal: '/audio/goal.mp3',
},
ambienceOffsets: [15, 0], // har bir segment qaysi soniyadan boshlanadi
```

**Fon musiqasi YouTube'dan.** Portfolio qo'shiqlari `src/config/audio.sources.ts` dagi `playlist`
ro'yxatida turadi (YouTube linki yoki video ID). Ular YouTube pleeri orqali fonda ijro etiladi:
audio yuklab olinmaydi, sahifada pleer ko'rinmaydi. Musiqa o'yin tugab portfolio ochilganda
boshlanadi, skrollda qayta boshlanmaydi, yangi o'yinda to'xtaydi va ovoz sozlamalariga bo'ysunadi;
qo'shiq tugasa, ro'yxatdagi keyingisiga o'tadi. Ro'yxat bo'sh bo'lsa (`[]`) `music` fayli yoki
sintez zaxirasi ishlatiladi. Pleer yuklanmasa ham zaxiraga o'tadi.

### Yuzingizni qo'yish

1. Old tomondan tushgan rasmni `public/me.jpg` qilib saqlang.
2. `portfolio.config.ts` da `avatar.photo: '/me.jpg'` deb yozing (`faceZoom`, `faceOffsetY` bilan moslang).

Rasm o'yinchi boshining old qismiga tekstura sifatida yotqiziladi va teri rangi undan olinadi. Bu
**stilizatsiya qilingan** avatar — rasmdan haqiqiy 3D yuz geometriyasi yasalmaydi. To'liq o'xshash
model kerak bo'lsa, tayyor `.glb` faylni `public/avatar.glb` ga qo'yib `avatar.modelUrl` ni yozing;
faylda animatsiya kliplari bo'lsa, nomlarini `avatar.modelClips` da ko'rsating.

## Arxitektura

Mantiq, fizika va ko'rinish ajratilgan. Sof mantiq modullari React yoki three.js'ni import
qilmaydi — shuning uchun testlarda brauzersiz ishlaydi.

```
src/
  config/        portfolio.config.ts, game.config.ts
  types/         portfolio.ts, game.ts
  game/
    state/       store.ts (Zustand: bosqich, hisob) · runtime.ts (har kadrlik holat) · stage.ts (kirish)
    physics/     ballistics.ts (qarshilik, Magnus, bashorat) · world.ts (kollayderlar ta'rifi)
                 TimeScale.tsx (sekin kadr) · SpecColliders.tsx
    ball/        shots.ts (zarba turlari) · dribble.ts · ballSystem.ts · Ball.tsx
    player/      movement.ts (tezlanish, inersiya) · ik.ts (oyoq IK) · playerSystem.ts
                 Player.tsx · Footballer.tsx · ModelAvatar.tsx
    goalkeeper/  ai.ts (holat mashinasi) · keeperSystem.ts · Goalkeeper.tsx
    animations/  pose.ts (protsedura animatsiya mikseri)
    audio/       AudioManager.ts · states.ts (holat mashinasi) · synth.ts · settings.ts · AudioBridge.tsx
    camera/      CameraRig.tsx
    stadium/     Stadium.tsx · Crowd.tsx (instansli) · Scoreboard.tsx · Goal.tsx (to'r)
    effects/     Lights · AimGuide (raycast) · Celebration · TransitionBall · PostFX
    controls/    GameInput.tsx · TouchControls.tsx
    replay/      recorder.ts
    components/  GameCanvas · GameWorld · MatchDirector (o'yin oqimi) · Hud · GoalOverlay
  components/
    portfolio/   Hero · Profile · Skills · Projects · Career · Trophies · Contact
    navigation/  Navbar
    ui/          Loader · AudioControls · TechIcon · Cursor · Curtain · Magnetic · TiltCard · Reveal
    admin/       Customizer
```

**Bosqichlar:** `loading → intro → walk → play → goal → replay → transition → portfolio`

**Fizika qadami:** Rapier 1/60 s belgilangan qadamda ishlaydi, render kadrlar orasida
interpolyatsiya qilinadi. Barcha o'yin mantig'i (`MatchDirector`) shu qadamda chaqiriladi:
o'yinchi → to'p nazorati va zarba → darvozabon AI → to'p kuchlari → qoidalar (gol / to'p chiqdi).

**Gol** ikki shart bilan tasdiqlanadi: to'p darvoza ichidagi sensor bilan kesishadi (Rapier
hodisasi) va markazi chiziqni to'liq kesib o'tgan bo'ladi.

**Darvozabon** kelajakni bilmaydi: faqat to'pning hozirgi joyi va tezligini (kichik xato bilan)
ko'radi, reaksiya vaqtidan keyin qaror qiladi va jismoniy tezlik chegarasida harakatlanadi.

## Testlar

`pnpm test` — 62 ta test:

- to'p aerodinamikasi, trayektoriya bashorati;
- zarba turlari (past, kuchli, chip, lob, kurl);
- **haqiqiy Rapier dvigatelida**: yerdan sakrash, ustun va to'singa urilish, to'r, gol sensori,
  chipning to'siq ustidan oshishi;
- o'yinchi harakati (tezlanish, to'xtash masofasi, burilish inersiyasi, to'qnashuvlar), oyoq IK;
- dribling (yugurish, sprint, burilish, sekinlashish);
- darvozabon AI (zarbani tanish, reaksiya vaqti, teleportatsiya yo'qligi, tiklanish);
- ovoz holat mashinasi, replay buferi.

## Performance

- three.js, Rapier (WASM) va post-processing asosiy bundle'ga kirmaydi.
- Tashqi model/tekstura yo'q — hammasi protsedura usulida chiziladi.
- Tomoshabinlar bitta draw call (InstancedMesh, animatsiya vertex shaderda).
- Ikki sifat darajasi: `high` (bloom, projektorlar, 9000 tomoshabin) va `low` (telefon va kuchsiz
  qurilmalar; kadr tezligi pasaysa avtomatik o'tadi).
- Ekrandan chiqqan canvas render va fizikani to'xtatadi.
- `prefers-reduced-motion` yoqilgan bo'lsa o'yin o'tkazib yuboriladi.
