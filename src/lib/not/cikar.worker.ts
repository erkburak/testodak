import { cikar, type SayfaGirdi } from "./cikar";
self.onmessage = (e: MessageEvent<SayfaGirdi[]>) => { try { self.postMessage({ c: cikar(e.data) }); } catch (x) { self.postMessage({ hata: String(x) }); } };
