import { TextureLoader } from 'three';
import { GLTFLoader } from 'three-stdlib';

// ─────────────────────────────────────────────────────────────
//  TYLKO podgląd (VITE_MODEL_FORMAT=gltf-json). Host podglądu ma ścisłą
//  politykę CSP: fetch() adresów data:/blob: jest zablokowany, a modele
//  .gltf.json niosą bufor jako data:. Dlatego plik JSON pobieramy jako tekst
//  (same-origin), w pamięci składamy z niego binarny GLB i parsujemy bez
//  fetch; tekstury idą przez <img> (TextureLoader), nie przez fetch(blob:).
//  W buildzie produkcyjnym (.glb) moduł nic nie robi.
// ─────────────────────────────────────────────────────────────

type Json = { buffers?: { uri?: string; byteLength: number }[] } & Record<string, unknown>;

function toGlb(json: Json): ArrayBuffer {
  const uri = json.buffers?.[0]?.uri ?? '';
  const b64 = uri.slice(uri.indexOf(',') + 1);
  const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const j = { ...json, buffers: [{ byteLength: bin.byteLength }] };
  const enc = new TextEncoder().encode(JSON.stringify(j));
  const jl = Math.ceil(enc.byteLength / 4) * 4;
  const bl = Math.ceil(bin.byteLength / 4) * 4;
  const out = new ArrayBuffer(12 + 8 + jl + 8 + bl);
  const dv = new DataView(out);
  const u8 = new Uint8Array(out);
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true);
  dv.setUint32(8, out.byteLength, true);
  dv.setUint32(12, jl, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  u8.fill(0x20, 20, 20 + jl);
  u8.set(enc, 20);
  dv.setUint32(20 + jl, bl, true);
  dv.setUint32(24 + jl, 0x004e4942, true); // 'BIN\0'
  u8.set(bin, 28 + jl);
  return out;
}

if (import.meta.env.VITE_MODEL_FORMAT === 'gltf-json') {
  const proto = GLTFLoader.prototype as unknown as {
    load: (url: string, onLoad: (g: unknown) => void, onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) => void;
    parse: (data: ArrayBuffer, path: string, onLoad: (g: unknown) => void, onError?: (e: unknown) => void) => void;
    register: (cb: (parser: { textureLoader: unknown; options: { manager: unknown } }) => { name: string }) => unknown;
    __baTex?: boolean;
  };
  proto.load = function (this: typeof proto, url, onLoad, _onProgress, onError) {
    if (!this.__baTex) {
      // textures via <img> (img-src allows blob:), not ImageBitmapLoader's fetch(blob:)
      this.register((parser) => {
        parser.textureLoader = new TextureLoader(parser.options.manager as never);
        return { name: 'BA_preview_texture_loader' };
      });
      this.__baTex = true;
    }
    const base = url.slice(0, url.lastIndexOf('/') + 1);
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
        return r.json();
      })
      .then((json: Json) => this.parse(toGlb(json), base, onLoad, onError))
      .catch((e) => (onError ? onError(e) : console.error(e)));
  };
}

export {};
