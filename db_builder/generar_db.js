const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

const dbPath = path.resolve(__dirname, 'liga_master.db');
const csvPath = path.resolve(__dirname, 'players.csv');

// Si ya existe una prueba anterior, la borramos para empezar limpio
if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
}

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  console.log("🛠️ Creando tablas de la base de datos...");

  // 1. Tabla de tu Partida Guardada (Usando 'Dueno' como acordamos)
  db.run(`CREATE TABLE IF NOT EXISTS Manager_Partida (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre_dueno TEXT,
    club_id INTEGER,
    presupuesto_fichajes REAL,
    margen_salarial REAL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS Clubes (
    id_club INTEGER PRIMARY KEY,
    nombre TEXT,
    liga TEXT,
    escudo_url TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS Jugadores (
    id_jugador INTEGER PRIMARY KEY,
    nombre TEXT,
    edad INTEGER,
    posicion TEXT,
    media INTEGER,
    club_id INTEGER,
    valor_mercado REAL
  )`);

  console.log("✅ Tablas creadas con éxito.");
  console.log("⚽ Leyendo CSV y fichando jugadores (esto puede tomar unos segundos)...");

  // Preparamos la consulta para insertar masivamente de forma súper rápida
  const stmt = db.prepare(`INSERT INTO Jugadores (id_jugador, nombre, edad, posicion, media, club_id, valor_mercado) VALUES (?, ?, ?, ?, ?, ?, ?)`);

  let contador = 0;

  // Empezamos a leer el CSV línea por línea
  fs.createReadStream(csvPath)
    .pipe(csv())
    .on('data', (row) => {
      // IMPORTANTE: Aquí mapeamos las columnas. 
      // Debes poner los nombres exactos que vienen en la cabecera de tu CSV de EA FC.
      // Por lo general, en esos datasets vienen en inglés, como 'short_name', 'overall', etc.
      
      // Mapeo exacto basado en tu CSV de EA FC 26
      const id = row.player_id; 
      const nombre = row.short_name;
      const edad = parseInt(row.age);
      
      // Algunos jugadores tienen varias posiciones ("CAM, CM"), tomamos la primera
      const posicion_completa = row.player_positions || 'MC';
      const posicion = posicion_completa.split(',')[0].replace(/"/g, '').trim(); 
      
      const media = parseInt(row.overall);
      const valor = parseFloat(row.value_eur || 0); 
      
      // Si tiene club_team_id lo guardamos, si está vacío le ponemos 0 (Agente Libre)
      const club_id = parseInt(row.club_team_id || 0); 

      // Insertamos la fila
      stmt.run(id, nombre, edad, posicion, media, club_id, valor);
      contador++;
    })
    .on('end', () => {
      stmt.finalize(); // Cerramos el preparador de SQLite
      console.log(`🏆 ¡Base de datos lista! Se insertaron ${contador} jugadores.`);
      
      db.close(() => {
        console.log("📁 Archivo liga_master.db guardado y cerrado. ¡El sistema de BD está listo para GitHub Codespaces!");
      });
    })
    .on('error', (err) => {
      console.error("❌ Hubo un error leyendo el CSV:", err.message);
    });
});