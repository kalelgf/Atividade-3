const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3004;

app.use(bodyParser.json());

// Configuração do banco de dados
const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco de dados:', err);
  } else {
    console.log('Conectado ao banco de dados SQLite (queue-service)');
    initDatabase();
  }
});

// Inicializa o banco de dados
function initDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS queues (
      attraction_id INTEGER PRIMARY KEY,
      current_people INTEGER DEFAULT 0
    )
  `, (err) => {
    if (err) {
      console.error('Erro ao criar tabela queues:', err);
    } else {
      console.log('Tabela queues pronta');
    }
  });
}

// POST /queues/enter - Pessoa entra na fila
app.post('/queues/enter', (req, res) => {
  const { attraction_id } = req.body;

  if (!attraction_id) {
    return res.status(400).json({ error: 'attraction_id é obrigatório' });
  }

  // Verifica se já existe registro para esta atração
  db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, queue) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (queue) {
      // Incrementa o número de pessoas
      db.run('UPDATE queues SET current_people = current_people + 1 WHERE attraction_id = ?', 
        [attraction_id], function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }

          db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, updatedQueue) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            res.json({ 
              message: 'Pessoa adicionada à fila',
              queue: updatedQueue 
            });
          });
        }
      );
    } else {
      // Cria novo registro com 1 pessoa
      db.run('INSERT INTO queues (attraction_id, current_people) VALUES (?, 1)', 
        [attraction_id], function(err) {
          if (err) {
            return res.status(500).json({ error: err.message });
          }

          db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, newQueue) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            res.status(201).json({ 
              message: 'Fila criada e pessoa adicionada',
              queue: newQueue 
            });
          });
        }
      );
    }
  });
});

// POST /queues/exit - Pessoa sai da fila
app.post('/queues/exit', (req, res) => {
  const { attraction_id } = req.body;

  if (!attraction_id) {
    return res.status(400).json({ error: 'attraction_id é obrigatório' });
  }

  db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, queue) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!queue) {
      return res.status(404).json({ error: 'Fila não encontrada para esta atração' });
    }

    if (queue.current_people <= 0) {
      return res.json({ 
        message: 'A fila já está vazia',
        queue: queue 
      });
    }

    // Decrementa o número de pessoas
    db.run('UPDATE queues SET current_people = current_people - 1 WHERE attraction_id = ?', 
      [attraction_id], function(err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }

        db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, updatedQueue) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }
          res.json({ 
            message: 'Pessoa removida da fila',
            queue: updatedQueue 
          });
        });
      }
    );
  });
});

// GET /queues/:attraction_id - Retorna o número de pessoas na fila
app.get('/queues/:attraction_id', (req, res) => {
  const { attraction_id } = req.params;

  db.get('SELECT * FROM queues WHERE attraction_id = ?', [attraction_id], (err, queue) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!queue) {
      // Se não existe registro, retorna 0 pessoas
      return res.json({ 
        attraction_id: parseInt(attraction_id),
        current_people: 0 
      });
    }

    res.json(queue);
  });
});

app.listen(PORT, () => {
  console.log(`Queue Service rodando na porta ${PORT}`);
});
