// Only reads a temporary process environment variable; never prints credentials.
const { lookupEgobytesSandbox } = require('../dist/modules/external-data/providers/egobytes-sandbox');

const key = process.env.EGOBYTES_SANDBOX_TEST_KEY || '';
delete process.env.EGOBYTES_SANDBOX_TEST_KEY;

lookupEgobytesSandbox('DEMO001', key)
  .then((result) => {
    console.log('Conexión de prueba: correcta. Los datos son ficticios.');
    console.log(JSON.stringify(result, null, 2));
  })
  .catch((error) => {
    console.error(`No se pudo completar la prueba: ${error.message}`);
    process.exitCode = 1;
  });
