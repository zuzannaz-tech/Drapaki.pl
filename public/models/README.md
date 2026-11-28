# Modele 3D kotów

Tu trafiają autentyczne modele Hani i Skazy (`.glb`, najlepiej z kompresją Draco/Meshopt).

1. `public/models/hania.glb`, `public/models/skaza.glb`
2. W `src/data/characters.ts` ustaw `model.gltfUrl: '/models/hania.glb'`.
3. Skala: model w metrach, kot stoi na Y=0, przód w kierunku +Z.
4. Opcjonalne klipy animacji: `idle`, `walk`, `run`, `jump`, `sit`, `sniff`.

Do tego czasu używane są proceduralne zastępniki (`src/three/characters/ProceduralCat.tsx`).
