const env = require('./config/env');
const app = require('./app');

app.listen(env.port, () => {
  console.log(`API de Abarrotes lista en el puerto ${env.port}`);
  console.log(`Orígenes permitidos (CORS): ${env.corsOrigins.join(', ')}`);
});
