'use strict';
// Criptografia da conversa entre o Grindeck (PC) e o app do celular.
// O MESMO arquivo roda no PC (Node/Electron) e no celular (WebView), só com WebCrypto.
//
// - Cada lado tem um par de chaves ECDH P-256. A chave pública do PC vai no QR,
//   então só quem escaneou o QR fala com este PC (ninguém no meio consegue se passar por ele).
// - A cada conexão os dois lados mandam um número aleatório; a chave da sessão sai de
//   ECDH + HKDF(números) e, no pareamento, também do segredo que só existe no QR.
// - Toda mensagem vai em AES-256-GCM com contador: alterar, repetir ou inventar mensagem falha.
(function (root) {
  const subtle = globalThis.crypto.subtle;
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  const CURVA = { name: 'ECDH', namedCurve: 'P-256' };
  const VERSAO = 'grindeck-celular-v1';

  function paraB64(bytes) {
    const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deB64(txt) {
    if (typeof txt !== 'string' || !/^[A-Za-z0-9_-]*$/.test(txt) || txt.length > 200000) throw new Error('b64');
    const s = atob(txt.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((txt.length + 3) % 4));
    const u = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function aleatorio(n) { return globalThis.crypto.getRandomValues(new Uint8Array(n)); }
  function juntar(a, b) { const u = new Uint8Array(a.length + b.length); u.set(a, 0); u.set(b, a.length); return u; }

  // extraivel = true só no PC (a chave privada fica salva no arquivo de dados dele).
  // No celular a privada nunca sai do WebCrypto (fica guardada como CryptoKey no IndexedDB).
  async function gerarPar(extraivel) {
    const par = await subtle.generateKey(CURVA, !!extraivel, ['deriveBits']);
    return { priv: par.privateKey, pub: new Uint8Array(await subtle.exportKey('raw', par.publicKey)) };
  }
  async function exportarPriv(priv) { return subtle.exportKey('jwk', priv); }
  async function importarPriv(jwk) { return subtle.importKey('jwk', jwk, CURVA, false, ['deriveBits']); }
  function pubValida(raw) { return raw instanceof Uint8Array && raw.length === 65 && raw[0] === 4; }

  // np = número do celular, nc = número do PC, segredo = do QR (só no pareamento).
  async function chaveSessao(priv, pubOutro, np, nc, segredo) {
    if (!pubValida(pubOutro)) throw new Error('pub');
    const pub = await subtle.importKey('raw', pubOutro, CURVA, false, []);
    const bits = await subtle.deriveBits({ name: 'ECDH', public: pub }, priv, 256);
    const base = await subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: juntar(np, nc), info: enc.encode(`${VERSAO}|${segredo || ''}`) },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    );
  }

  // dir 0 = celular -> PC, dir 1 = PC -> celular. O contador n nunca se repete na sessão.
  function iv(dir, n) {
    if (!Number.isSafeInteger(n) || n < 1) throw new Error('n');
    const u = new Uint8Array(12);
    u[0] = dir;
    let x = n;
    for (let i = 11; i >= 4; i--) { u[i] = x % 256; x = Math.floor(x / 256); }
    return u;
  }
  async function cifrar(chave, dir, n, sid, obj) {
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv: iv(dir, n), additionalData: enc.encode(sid) }, chave, enc.encode(JSON.stringify(obj)));
    return paraB64(ct);
  }
  async function decifrar(chave, dir, n, sid, ctB64) {
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: iv(dir, n), additionalData: enc.encode(sid) }, chave, deB64(ctB64));
    return JSON.parse(dec.decode(pt));
  }

  const P = { paraB64, deB64, aleatorio, gerarPar, exportarPriv, importarPriv, pubValida, chaveSessao, cifrar, decifrar };
  if (typeof module === 'object' && module.exports) module.exports = P;
  else root.GrindeckProto = P;
}(typeof self !== 'undefined' ? self : this));
