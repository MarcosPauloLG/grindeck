// node stage-import.js <pasta dados atual> <pasta escolhida>: faz o que o botão Importar faz.
require('../src/dataio').stageImport(process.argv[2], process.argv[3]).then((r) => console.log('stage', JSON.stringify(r)));
