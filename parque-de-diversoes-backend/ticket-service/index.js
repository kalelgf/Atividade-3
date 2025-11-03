const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = 3003;

app.use(bodyParser.json());

// Configuração do banco de dados
const dbPath = path.join(__dirname, 'database.sqlite');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco de dados:', err);
  } else {
    console.log('Conectado ao banco de dados SQLite (ticket-service)');
    initDatabase();
  }
});

// Inicializa o banco de dados
function initDatabase() {
  db.run(`
    CREATE TABLE IF NOT EXISTS tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ticket_type TEXT NOT NULL,
      purchase_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      expiration_date DATETIME,
      uses_left INTEGER
    )`, (err) => {
    if (err) {
      console.error('Erro ao criar tabela tickets:', err);
    } else {
      console.log('Tabela tickets pronta');
    }
  });
}

// POST /tickets - Adquire um ingresso
app.post('/tickets', async (req, res) => {
  const { user_id, ticket_type, uses } = req.body;

  if (!user_id || !ticket_type) {
    return res.status(400).json({
      error: 'user_id e ticket_type são obrigatórios'
    });
  }

  // Valida o tipo de ingresso
  const validTypes = ['single_use', 'daily', 'annual'];

  if (!validTypes.includes(ticket_type)) {
    return res.status(400).json({
      error: 'ticket_type inválido. Use: single_use, daily ou annual'
    });
  }

  // Calcula a data de expiração OU usos restantes baseado no tipo
  let expiration_date = null;
  let uses_left = null;
  const now = new Date();

  if (ticket_type === 'single_use') {
    if (!uses || uses <= 0) {
      return res.status(400).json({
        error: 'Para ingresso single_use, o campo uses deve ser maior que 0'
      });
    }
    uses_left = uses;
  }
  else if (ticket_type === 'daily') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    expiration_date = tomorrow.toISOString();
  }
  else if (ticket_type === 'annual') {
    const nextYear = new Date(now);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    expiration_date = nextYear.toISOString();
  }

  const query = `INSERT INTO tickets (user_id, ticket_type, expiration_date, uses_left) VALUES (?, ?, ?, ?) `;
  db.run(query, [user_id, ticket_type, expiration_date, uses_left], function(err) {

    if (err) {
      return res.status(500).json({ error: err.message });
    }

    // Retorna o ingresso criado
    const ticketId = this.lastID;

    db.get('SELECT * FROM tickets WHERE id = ?', [ticketId], (err, ticket) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.status(201).json(ticket);
    });
  });
});

// GET /tickets/user/:user_id - Lista ingressos de um usuário
app.get('/tickets/user/:user_id', (req, res) => {
  const { user_id } = req.params;

  db.all('SELECT * FROM tickets WHERE user_id = ?', [user_id], (err, tickets) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(tickets);
  });

});

// GET /tickets - Retorna todos os ingressos
app.get('/tickets', (req, res) => {
  db.all('SELECT * FROM tickets', [], (err, tickets) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(tickets);
  });
});

// POST /tickets/:id/validate - Valida um ingresso
app.post('/tickets/:id/validate', (req, res) => {
  const { id } = req.params;

  db.get('SELECT * FROM tickets WHERE id = ?', [id], (err, ticket) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }

    if (!ticket) {
      return res.status(404).json({
        valid: false,
        message: 'Ingresso não encontrado'
      });
    }

    const now = new Date();

    // Valida ingresso tipo single_use
    if (ticket.ticket_type === 'single_use') {

      if (!ticket.uses_left || ticket.uses_left <= 0) {
        return res.json({
          valid: false,
          message: 'Ingresso sem usos disponíveis'
        });
      }

      // Decrementa o número de usos
      db.run('UPDATE tickets SET uses_left = uses_left - 1 WHERE id = ?', [id], (err) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        return res.json({
          valid: true,
          message: 'Acesso liberado',
          uses_left: ticket.uses_left - 1
        });
      });
    }

    // Valida ingressos daily e annual (baseado na data de expiração)
    else {
      if (ticket.expiration_date) {
        const expirationDate = new Date(ticket.expiration_date);
        if (now > expirationDate) {
          return res.json({
            valid: false,
            message: 'Ingresso expirado'
          });
        }
      }
      return res.json({
        valid: true,
        message: 'Acesso liberado'
      });
    }
  });
});

// DELETE /tickets/:id - Excluí um ingresso
app.delete('/tickets/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM tickets WHERE id = ?', [id], function(err) {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Ingresso não encontrado' });
    }
    res.json({ message: 'Ingresso excluído com sucesso' });
  });
});

app.listen(PORT, () => {
  console.log(`Ticket Service rodando na porta ${PORT}`);
});
