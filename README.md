# DRAPAKI — Luxury 3D Cat Architecture Studio

Interaktywny prototyp premium: filmowe intro, świat 3D z kamerą „GTA”, w którym podążasz za **Hanią** albo **Skazą**, modularny konfigurator konstrukcji z walidacją, generator 5 różnych propozycji i wycena.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + build produkcyjny do dist/
```

## Ścieżka użytkownika

1. **Intro** — złota sieć neuronowa rośnie w ciemności, kamera prześlizguje się po makrodetalach (mosiądz, bouclé, dąb, sizal), odjazd i reveal modelu referencyjnego, pojawiają się Hania i Skaza. `A WORLD DESIGNED FOR THEM.` → **ENTER THEIR WORLD** (Esc/Spacja pomija intro).
2. **Wybór przewodnika** — Explore with Hania / Explore with Skaza (hover = kamera na kocie).
3. **Świat 3D** — 7 rozdziałów (Kot → Potrzeby → Przestrzeń → Elementy → Materiały → Projekty → Wycena). Kot prowadzi, komentuje i reaguje na decyzje.

### Sterowanie

| Akcja | Klawiatura / mysz | Dotyk |
|---|---|---|
| Ruch kota | WASD / strzałki, Shift = bieg | tap w podłogę |
| Idź / wskocz na element | klik w podłogę / element | tap |
| Skok w górę / zeskok | Spacja / C | przyciski ⤒ ⤓ |
| Sprawdź punkt zainteresowania | F (lub klik w złoty okrąg) | przycisk „Sprawdź” |
| Obrót kamery | przeciąganie, Q / E | przeciąganie, ⟲ ⟳ |
| Zoom | kółko, Z / X | szczypanie, ＋ － |
| Wycieczka z przewodnikiem | T | ✦ |

Hania i Skaza mają **różne trasy i zachowania**: Hania zagląda do domków, testuje hamaki i małe przestrzenie; Skaza biegnie do legowiska XL, kręci się w nim, wspina się po konstrukcji na najwyższy osiągalny poziom.

## Architektura

```
src/
  data/            # model domeny — czyste dane
    types.ts           typy: StructureConfig, Post, StructureElement, CatProfile…
    characters.ts      Hania i Skaza: osobowość, dialogi, parametry ruchu, punkt podmiany modelu
    modules.ts         katalog modułów (platforma, hamak, domek, tunel, mostek, drabinka,
                       legowisko, drapak, półka, gięty łuk) + schemat parametrów dla UI + ceny
    materials.ts       drewno / metal / tkaniny / liny
    referenceModel.ts  PIERWSZY MODEL REFERENCYJNY (50×100, 3 słupki, 1 do sufitu, domek, 4 hamaki)
    referenceMedia.ts  manifest prawdziwych zdjęć/filmów kotów
  lib/             # logika bez Reacta (testowalna)
    recommend.ts       profil kota → rekomendacje konstrukcyjne (waga projektowa = max(aktualna, docelowa))
    validation.ts      walidacja geometrii, podparcia, mocowania, stateczności, przewyższeń
    generator.ts       5 typologii: Monolith, Pavilion, Gallery Wall, Canopy, Neural Grove
    pricing.ts         szacunkowa wycena (DANE PRZYKŁADOWE)
    aiImage.ts         interfejs pod AI image generation (nieskonfigurowany)
    quote.ts           wysyłka zapytania (endpoint lub eksport JSON)
  state/store.ts   # zustand: etap, rozdział, profil, konfiguracja, dialogi (persist w localStorage)
  three/
    intro/             IntroScene (GSAP timeline), NeuralNetwork (shader)
    world/             WorldScene, CatController (ruch, skoki, BFS planowania wspinaczki,
                       zachowania), FollowCamera (kamera GTA), navigation, showroom
    structure/         Structure + parts — proceduralny renderer konstrukcji z konfiguracji
    characters/        CatAvatar (GLB albo placeholder), ProceduralCat
    materials/         MaterialLibrary — proceduralne tekstury PBR (canvas)
    Effects.tsx        bloom / vignette / SMAA (tylko HQ, ładowane leniwie)
  ui/              # HUD, panele (profil, konfigurator, materiały, propozycje, wycena)
```

Wydajność: scena świata i postprocessing są ładowane leniwie, tekstury są generowane proceduralnie (brak ciężkich plików). Tryb **Lite** (domyślny na telefonach/ekranach dotykowych, przełącznik HQ/Lite w prawym górnym rogu) wyłącza odbicia podłogi, cienie dynamiczne i bloom, obniża DPR i liczbę cząsteczek — interakcje pozostają te same.

## Co jest placeholderem i wymaga integracji

| Obszar | Stan | Jak zintegrować |
|---|---|---|
| **Modele 3D Hani i Skazy** | Proceduralne zastępniki (oznaczone w UI). Nie są wierną kopią wyglądu. | Wrzuć `public/models/hania.glb`, ustaw `model.gltfUrl` w `src/data/characters.ts`. Klipy: `idle, walk, run, jump, sit, sniff`. |
| **Umaszczenie Skazy** | Neutralny szary placeholder — umaszczenie nie zostało opisane. | Uzupełnij `coat` w `characters.ts` na podstawie zdjęć. |
| **Zdjęcia i filmy kotów** | Nie dostarczono plików — UI pokazuje oznaczone miejsce. | `public/reference/<kot>/` + wpis w `src/data/referenceMedia.ts`. |
| **Aktualna waga Skazy** | Przykładowa 4,5 kg w presecie profilu; 8 kg to prognoza. | `SKAZA_PROFILE` w `src/lib/recommend.ts`. |
| **Ceny** | DANE PRZYKŁADOWE, oznaczone w UI. | `basePrice` w `modules.ts`, `priceFactor` w `materials.ts` lub API cennika. |
| **AI image generation** | Nieskonfigurowane — UI mówi to wprost, nic nie jest udawane. Działa kopiowanie promptu. | Endpoint serwerowy w `VITE_AI_IMAGE_ENDPOINT` (klucz API tylko po stronie serwera). |
| **Wysyłka zapytań** | Bez backendu: zapis specyfikacji do pliku JSON. | `VITE_QUOTE_ENDPOINT` (POST JSON). |
| **Walidacja konstrukcji** | Heurystyki projektowe. **Brak deklaracji wytrzymałości.** | Podmiana reguł w `validation.ts` na dane z obliczeń/testów konstrukcyjnych. |
