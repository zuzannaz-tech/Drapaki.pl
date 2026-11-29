# Boska Anomalia — specyfikacja produkcyjna

Dokument roboczy dla wszystkich etapów. Zasada: **LOCKED** = nie wolno zmieniać, **FREE** = swoboda artystyczna.
Źródło prawdy o wyglądzie kotów: prawdziwe zdjęcia w `private/references/photo-*` (poza Gitem).
Plansze `sheet-*` i `inspiration-*` są pomocnicze — nie nadpisują cech ze zdjęć.

## 1. Art direction (system)

| Obszar | LOCKED | FREE |
|---|---|---|
| Paleta | głęboka czerń `#050505`, ciemny brąz, ciepły beż, naturalne drewno, mosiądz `#c9a24a` jako jedyny akcent | proporcje akcentu w kadrze |
| Światło | kierunkowe ciepłe (2700–3200 K) + chłodny kontr (6500 K, słaby) + odbite; brak płaskiego światła | pozycja smugi, intensywność |
| Materiały | drewno z widocznym słojem, sizal, bouclé, szczotkowany mosiądz/czarna stal, gięte drewno; brak połysku „plastik” i nadmiaru złota | wybarwienia, wzór bouclé |
| Kamera | ruch płynny (bez szarpnięć), widok eksploracji z góry pod kątem, najazdy ≤ 4 s, użytkownik zawsze przerywa ujęcie | ogniskowe, czas ujęć |
| Typografia | szeryf (Cormorant Garamond) w nagłówkach, sans (Manrope) w treści, małe metadane, cienkie linie | skala, odstępy |
| Koty | nie mówią ludzkim głosem, brak animacji ust do mowy; osobowość przez ruch i zachowanie | — |

## 2. Postacie — cechy LOCKED

**Hania** — młoda, bardzo smukła, niewielka szylkretka (≈2 kg).
- czarne futro z rudymi plamkami/pręgowaniem (więcej czerni niż rudego);
- jasna plamka przy dolnej **lewej** części pyszczka (lewa strona kota);
- jasna, prawie biała plama na piersi przechodząca w podgardle;
- duże zielono-żółte oczy, duże uszy, wąski klinowaty pyszczek, ciemny nos;
- długie, delikatne łapy; długi, gładki ogon; **nie** puchata, **nie** krępa.

**Skaza** — młody kocur, większy od Hani, objętość z futra (nie z tuszy).
- szaro-brązowe pręgowanie (mackerel), jaśniejszy pyszczek, broda, pierś i brzuch;
- bardzo duże uszy z czarnymi pędzelkami i dużą ilością jasnego futra w środku;
- duże łapy, długi bardzo puszysty ogon w pierścienie z ciemną końcówką;
- złocisto-zielonkawe oczy, różowo-ceglasty nos.

**Dodatki (tylko ekran wyboru, wariant do akceptacji):** mikrodiadem Hani, muszka Skazy (może być lekko przekrzywiona). W świecie 3D — nigdy.

## 3. Pipeline modeli interaktywnych (GLB)

Kontrakt techniczny już istnieje i jest testowany: `src/data/anatomy.ts` (RIG_SPEC: 32 kości, hierarchia, osie, proporcje),
`validateRig()` i test eksport→import w studiu (`#studio`). Każdy model — wygenerowany AI czy od grafika — musi go spełnić.

Kolejność (dla **jednego** kota — Hani — zanim ruszy drugi):
1. **Referencje wielowidokowe** (REF-H-01…05 niżej) z prawdziwych zdjęć — spójne proporcje we wszystkich widokach.
2. **Image-to-3D wielowidokowe** (Meshy / Tripo lub podobne) → siatka + tekstura.
3. **Ocena** wg kryteriów §5. Odrzucenie, jeśli pyszczek/umaszczenie nie są rozpoznawalne.
4. **Retopologia i rig** wg RIG_SPEC (Blender; auto-rig tylko jeśli spełni hierarchię i osie).
5. **Futro w czasie rzeczywistym:** shell fur z aplikacji na siatce GLB (długość futra z mapy/vertex color `furLen`), opcjonalnie karty włosów na pędzelki uszu i ogon.
6. Eksport GLB (Draco/Meshopt, tekstury KTX2), `def.model.gltfUrl` → walidacja → animator przejmuje sterowanie.

Ryzyka: generatory image-to-3D dają zwykle siatkę z „wypieczonym” futrem (bez włosów), słabą topologię do deformacji
i niepewny rig czworonogów — kroki 4–5 będą prawdopodobnie ręczne. Realny hiperrealizm postaci = grafik 3D (sculpt + groom).

## 4. Lista materiałów (pierwsza partia)

Wspólne dla REF: PNG, 1:1, 2048 px, neutralne szare tło `#6e6e6e`, równe miękkie światło bez twardych cieni,
obiektyw ~85 mm (minimalna perspektywa), kot cały w kadrze, poza neutralna (stoi, łapy pod sobą, ogon wzdłuż ciała).
Model: **Nano Banana Pro** (edycja z referencjami: 2–3 prawdziwe zdjęcia + plansza jako input). Koszt: do potwierdzenia
przed uruchomieniem — konto ElevenLabs jest obecnie na planie **free**.

| Plik | Użycie | Kadr | LOCKED | Akceptacja |
|---|---|---|---|---|
| `REF-H-01_front.png` | image-to-3D, tekstura | przód, oczy na osi | §2 Hania, plamka lewa dolna, biała pierś | zgodność znaczeń ze zdjęciem 2 |
| `REF-H-02_side_L.png` | image-to-3D | lewy bok (widać plamkę) | proporcje: długie łapy, smukły tułów | linia grzbietu i wysokość = REF-H-01 |
| `REF-H-03_back.png` | image-to-3D | tył | ogon gładki, długi | wysokość uszu = REF-H-01 |
| `REF-H-04_34.png` | image-to-3D, kontrola | 3/4 przód-lewo | całość §2 | rozpoznawalna bez podpisu |
| `REF-H-05_face.png` | tekstura głowy | portret, frontalny | oczy, nos, znaczenia | porównanie z twarzą na zdjęciach 1–2 |
| `REF-S-01…05` | j.w. dla Skazy | j.w. | §2 Skaza, pędzelki, futro w uszach | j.w. — **dopiero po akceptacji Hani** |

Prompt bazowy (REF-H-02, do wariantów zmienić tylko widok):
> Photorealistic studio reference of THIS exact cat from the reference photos (young slim tortoiseshell female, ~2 kg).
> Strict left side view, standing neutral pose, full body in frame, 85mm lens, neutral grey seamless background #6e6e6e,
> soft even light, no harsh shadows. Keep exactly: black coat with sparse rust-orange patches, near-white chest blaze,
> light patch on the lower left of the muzzle, large green-yellow eyes, large ears, long slender legs, long smooth thin tail.
> Do not stylize, do not add accessories, do not change markings. Anatomically correct, real fur detail.

Wideo (osobny tor, nie zastępuje 3D) — **Kling 4.0** lub **Veo 3.1**, 16:9, 1080p, bez audio:

| Plik | Użycie | Ujęcie | Czas | LOCKED | FREE |
|---|---|---|---|---|---|
| `VID-INTRO-01_neural.mp4` | warstwa otwarcia intro | złote organiczne włókna w ciemności, powolny dolly-in, płytka GO | 6 s | paleta §1, brak kotów | układ włókien |
| `VID-INTRO-02_brass.mp4` | przejście do makro | makro mosiężnego łącznika na słupku z sizalem, smuga ciepłego światła przesuwa się po metalu | 5 s | materiały §1 | kierunek smugi |
| `VID-INTRO-03_boucle.mp4` | przejście do makro | bouclé hamaka napięte między słupkami, rack focus z tkaniny na drewno | 5 s | materiały §1 | ogniskowa |

Ostatnia klatka każdego klipu ma odpowiadać kadrowi startowemu kamery 3D (keyframe K0 w `IntroScene.tsx`),
żeby przejście film → 3D było jednym ujęciem (crossfade ≤ 0,6 s).

## 5. Kryteria akceptacji postaci

Ocena zawsze na zestawieniu ze zdjęciami: przód, bok, tył, 3/4, neutralna poza (`#studio`).
1. Rozpoznawalność bez podpisu (Hania vs Skaza vs „jakiś kot”).
2. Pyszczek: kształt, oczy (kolor, wielkość, rozstaw), nos, znaczenia.
3. Uszy: wielkość, osadzenie, pędzelki/futro w środku (Skaza).
4. Sylwetka: Hania smukła i długonoga; Skaza większy przez futro, nie tuszę.
5. Umaszczenie zgodne ze zdjęciami (pozycje znaczeń).
6. Deformacja: chód, bieg, skok, siad bez łamania anatomii.
7. Wydajność: futro i model mieszczą się w budżecie Lite na telefonie (pomiar w `#studio`).

## 6. Materiały kolekcji i wspomnienia (etap 4)

**Materiały (PBR).** Każdy moduł ma maskę powierzchni w UV (`public/collection/masks/<ID>.png`: R drewno, G tkanina/drapak, B metal), wyliczoną z oryginalnych tekstur (`scripts/surface_masks.py`). Shader (`src/three/collection/finishMaterial.ts`) przemnaża nowy kolor przez względną jasność oryginalnej tekstury, więc słoje i splot zostają; normal/roughness/UV nietknięte. Każda instancja ma własny klon materiału (bez współdzielonej mutacji), program GPU jest wspólny. Biblioteka: `src/data/collectionMaterials.ts`. Ograniczenie: maski automatyczne — drobne nieścisłości na granicach wysp UV; docelowo osobne materiały w plikach źródłowych.

**Wspomnienia.** Manifest: `src/data/memories.ts` (plik, kot, moduł, długość, proporcje, plakat WebP, widoczna akcja, status, rodzaj, aiGenerated). Pliki w `public/memories/` pod oryginalnymi nazwami, bez zmian treści. Status `review` = nie pokazywane. Zasady: jeden film naraz, wyciszony, bez pętli, nic nie odtwarza się samo (tylko podpowiedź), opisy wyłącznie tego, co widać. Nowe filmy: dodać plik + plakat (`ffmpeg -ss 1.2 -i X.mp4 -frames:v 1 -vf scale='min(720,iw)':-2 -c:v libwebp -quality 72 posters/X.webp`) i wpis w manifeście; kota przypisywać tylko przy pewnym rozpoznaniu.

## 7. Walidacja etapu 4.1

**PLATFORM.** Oba przesłane pliki są ucięte (1,9 i 7,3 MB z 26,99 MB, ten sam początek). Dotarły wierzchołki i UV, nie dotarły indeksy trójkątów (od 9,44 MB) ani 3 tekstury (koniec pliku) — modelu nie da się odtworzyć bez zgadywania. Kształt z wierzchołków: leżanka ścienna (platforma z barierką, poducha, płyta ścienna z zastrzałem) — montaż do ściany, nie do łącznika. Pełny plik: `scripts/ingest_module.sh PLATFORM plik.glb` (najpierw sprawdza kompletność, potem HQ/Lite, maska, pomiar).

**Maski powierzchni.** `scripts/mask_islands.py <ID> [iter] [--soft-up THR]` — czyszczenie maski w 3D (większość na trójkąt + wygładzanie po sąsiadach), opcjonalnie podział z geometrii, gdy kolor tekstury jest niejednoznaczny. RIBBON: `--soft-up 0.35` (górna powierzchnia = sizal, zgodnie z oryginalnym renderem). RUNWAY_BRIDGE: zmiana materiałów wyłączona (`MATERIALS_UNAVAILABLE`) — plik bez map normalnych/chropowatości i z jednolicie beżową teksturą, podział niewiarygodny.

**Testy DEV.** W trybie deweloperskim `window.__baScenes` (sceny R3F) i `window.__baStore` (stan) służą testom automatycznym: render pojedynczego modułu z zamrożonej kamery i porównanie pikseli przed/po zmianie materiału. W buildzie produkcyjnym ich nie ma.
