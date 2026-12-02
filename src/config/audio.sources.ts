/* ===================================================================
   OVOZ MANBALARI — barcha qo'shiq va ovoz linklari shu yerda.

   Mahalliy fayllar: public/audio/ papkasiga qo'ying va yo'lini yozing,
   masalan '/audio/music.mp3'. Tashqi URL ham bo'ladi ('https://…/track.mp3').
   null bo'lsa — sintez qilingan zaxira ovoz ishlatiladi (src/game/audio/synth.ts).

   Bu obyekt game.config.ts → gameConfig.audio.sources orqali ulanadi.
   =================================================================== */

export const audioSources = {
   /* Portfolio fon musiqasi (audio fayl).
      Qayerda: src/game/audio/AudioManager.ts → startMusic() (o'yin tugagach boshlanadi),
      preload() da oldindan yuklanadi.
      Eslatma: pastdagi `playlist` bo'sh bo'lmasa, YouTube pleeri ustun turadi. */
   music: null as string | null,

   /* PORTFOLIO PLEYLISTI — portfolioda chalinadigan qo'shiqlar (YouTube).
      Qo'shiqni almashtirish: `youtube` ga YouTube linkini (yoki video ID ni) yozing.
      Yangi qo'shiq qo'shish: ro'yxatga yana bitta qator qo'shing.
      Birinchi qator birinchi bo'lib chalinadi; qo'shiq tugasa, keyingisiga o'tadi (oxirgisidan keyin — boshiga).
      Qayerda: src/game/audio/YoutubeMusic.tsx (fonda chaladi, sahifada pleer ko'rinmaydi).
      Ro'yxatni bo'sh qoldirsangiz ([]) — yuqoridagi `music` fayli yoki sintez musiqa chalinadi.
      Eslatma: ba'zi videolarni egasi boshqa saytlarda ijro etishni taqiqlagan — ular o'tkazib yuboriladi. */
   playlist: [
      { title: 'Simply Falling ', artist: 'Iyeoka', youtube: 'https://youtu.be/9Pes54J8PVw?si=jhGUAj7GTLz6CHEy' },
      // { title: 'Qoshiq nomi', artist: 'Ijrochi', youtube: 'https://www.youtube.com/watch?v=XXXXXXXXXXX' },
   ] as { title: string; artist?: string; youtube: string }[],

   /* Hakam hushtagi — har bir o'yin boshida bir marta.
      Qayerda: src/game/audio/AudioManager.ts → whistle() (MATCH_STARTING holatida). */
   whistle: null as string | null,

   /* Stadion shovqini (muxlislar) — o'yin davomida aylanib turadi, 2 ta trek crossfade bilan.
      Qayerda: src/game/audio/AudioManager.ts → startAmbience().
      Har bir trek boshlanish nuqtasi: game.config.ts → audio.ambienceOffsets. */
   ambience: [null, null] as (string | null)[],

   /* Gol bo'lganda muxlislar qichqirig'i.
      Qayerda: src/game/audio/AudioManager.ts → goal(). */
   goal: null as string | null,
}

/* ===================================================================
   SINTEZ OVOZLAR — yuqoridagi link null bo'lganda shular chalinadi.
   Hammasi src/game/audio/synth.ts da Web Audio API orqali yaratiladi.
   Bu yerdagi raqamlarni o'zgartirib, ovozni o'zingiz sozlashingiz mumkin.
   Chastota — Hz, vaqt — soniya, balandlik — 0..1 (taxminan).
   =================================================================== */

export const synthSounds = {
   /* Portfolio fon musiqasi (zaxira) — sekin akkordlar + arpedjio.
      Qayerda: synth.ts → createAmbientMusic(); AudioManager.startMusic() chaqiradi. */
   music: {
      /* Akkordlar ketma-ketligi (Hz). Har bir akkord: [bas, ...boshqa notalar].
         Arpedjio 2–5-notalardan (1 oktava yuqorida) olinadi, shuning uchun har akkordda kamida 5 ta nota bo'lsin.
         Nota chastotalari: A2=110, F2=87.31, C3=130.81, G2=98, C4=261.63, E4=329.63, A4=440, B4=493.88 */
      chords: [
         [110, 220, 261.63, 329.63, 493.88], // Am9
         [87.31, 174.61, 261.63, 329.63, 440], // Fmaj7
         [130.81, 196, 261.63, 329.63, 493.88], // Cmaj7
         [98, 196, 261.63, 293.66, 392], // Gsus
      ],
      /** Har bir akkord necha soniya chalinadi (arpedjio shuncha qadamga bo'linadi) */
      barSeconds: 8,
      /** Bas notasi va qolgan notalar balandligi */
      bassVolume: 0.16,
      chordVolume: 0.055,
      /** Arpedjio (yuqori "tiq-tiq" notalar) balandligi */
      arpeggioVolume: 0.03,
      /** Ovoz yumshoqligi: past qiymat — bo'g'iqroq */
      lowpassHz: 1500,
      /** Aks-sado: kechikish va qaytish kuchi (0 — aks-sadosiz) */
      echoDelay: 0.42,
      echoFeedback: 0.32,
   },

   /* Hakam hushtagi.
      Qayerda: synth.ts → playWhistleSynth(); AudioManager.whistle() chaqiradi. */
   whistle: {
      /** Ikki yaqin ton — "urilish" effekti beradi */
      tones: [3080, 3240],
      /** Hushtak davomiyligi */
      duration: 0.8,
      volume: 0.5,
      /** Titrash tezligi (no'xat aylanishi) */
      trillHz: 38,
   },

   /* To'pga zarba ("tup" + shapillash). Fayl varianti yo'q, doim sintez.
      Qayerda: synth.ts → playKickSynth(); AudioManager.kick() chaqiradi. */
   kick: {
      /** "Tup" boshlanish va tugash chastotasi */
      startHz: 190,
      endHz: 48,
      /** Eng kuchsiz zarbadagi balandlik + kuchga qarab qo'shimcha */
      baseVolume: 0.35,
      powerVolume: 0.55,
   },

   /* Stadion shovqini (muxlislar g'o'ng'irlashi).
      Qayerda: synth.ts → createCrowdAmbience(); AudioManager.startAmbience() chaqiradi. */
   crowd: {
      volume: 0.55,
      /** Shovqin "rangi": past — bo'g'iq, baland — yorqin */
      centerHz: 620,
      lowpassHz: 2600,
   },

   /* Gol / seyv paytidagi olomon reaksiyasi.
      Qayerda: synth.ts → playCrowdSwell(); AudioManager.goal() va save() chaqiradi. */
   goal: {
      /** Gol qichqirig'i davomiyligi va balandligi */
      duration: 6,
      volume: 1.6,
      /** Gol lahzasidagi past "bum" balandligi (0 — o'chirish) */
      boomVolume: 0.7,
   },
   save: {
      /** Seyvdagi "o-o-oh" davomiyligi va balandligi */
      duration: 1.8,
      volume: 0.9,
   },
}
