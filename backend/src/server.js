const path = require('path');
const fs = require('fs');
const { crearBd } = require('./db');
const { crearApp } = require('./app');

const archivo = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'gimnasio.db');
fs.mkdirSync(path.dirname(archivo), { recursive: true });
const app = crearApp(crearBd(archivo));
const puerto = process.env.PORT || 3000;
app.listen(puerto, () => console.log(`API del gimnasio lista en http://localhost:${puerto}/api`));
