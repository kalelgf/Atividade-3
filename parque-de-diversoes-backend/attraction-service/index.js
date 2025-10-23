const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3002;

app.use(bodyParser.json());

// Configuração do banco de dados
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco de dados:', err);
  } else {
    console.log('Conectado ao banco de dados SQLite (attraction-service)');
    initDatabase();
  }
});

// Inicializa o banco de dados
function initDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS attractions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      capacity INTEGER NOT NULL,
      duration_seconds INTEGER NOT NULL,
      is_active BOOLEAN DEFAULT 1
    )
  `, (err) => {
    if (err) {
      console.error('Erro ao criar tabela attractions:', err);
    } else {
      console.log('Tabela attractions pronta');
    }
  });
}

// POST /attractions - Adiciona uma nova atração
app.post('/attractions', (req, res) => {
  const { name, description, capacity, duration_seconds, is_active } = req.body;

  if (!name || !capacity || !duration_seconds) {
    return res.status(400).json({ 
      error: 'Nome, capacidade e duração são obrigatórios' 
    });
  }

  const query = `
    INSERT INTO attractions (name, description, capacity, duration_seconds, is_active) 
    VALUES (?, ?, ?, ?, ?)
  `;
  
  db.run(query, [name, description, capacity, duration_seconds, is_active !== false], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    const attractionId = this.lastID;
    db.get('SELECT * FROM attractions WHERE id = ?', [attractionId], (err, attraction) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json(attraction);
    });
  });
});

// GET /attractions - Lista todas as atrações
app.get('/attractions', (req, res) => {
  db.all('SELECT * FROM attractions', [], (err, attractions) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(attractions);
  });
});

// GET /attractions/:id - Retorna uma atração específica
app.get('/attractions/:id', (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM attractions WHERE id = ?', [id], (err, attraction) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (!attraction) {
      return res.status(404).json({ error: 'Atração não encontrada' });
    }
    res.json(attraction);
  });
});

// PUT /attractions/:id/status - Altera o estado de funcionamento
app.put('/attractions/:id/status', (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;

  if (is_active === undefined) {
    return res.status(400).json({ error: 'Campo is_active é obrigatório' });
  }

  const query = 'UPDATE attractions SET is_active = ? WHERE id = ?';
  db.run(query, [is_active ? 1 : 0, id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Atração não encontrada' });
    }

    db.get('SELECT * FROM attractions WHERE id = ?', [id], (err, attraction) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(attraction);
    });
  });
});

app.listen(PORT, () => {
  console.log(`Attraction Service rodando na porta ${PORT}`);
});
