// Copia para o app do celular: a criptografia do Grindeck (a mesma do PC) e o núcleo do Capacitor.
const fs = require('fs');
const path = require('path');
const www = path.join(__dirname, '..', 'www');
fs.copyFileSync(path.join(__dirname, '..', '..', 'src', 'celular-proto.js'), path.join(www, 'proto.js'));
fs.copyFileSync(path.join(__dirname, '..', 'node_modules', '@capacitor', 'core', 'dist', 'capacitor.js'), path.join(www, 'capacitor.js'));
console.log('proto.js e capacitor.js copiados');
