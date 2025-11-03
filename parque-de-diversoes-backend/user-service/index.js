const express = require('express'); 
const bodyParser = require('body-parser'); 
const sqlite3 = require('sqlite3').verbose(); 
const path = require('path'); 

const app = express(); 
const PORT = 3001; 

app.use(bodyParser.json()); 

// Configuração do banco de dados 
const dbPath = path.join(__dirname, 'database.sqlite'); 

const db = new sqlite3.Database(dbPath, (err) => { 
  if (err) { 
    console.error('Erro ao conectar ao banco de dados:', err); 
  } else { 
    console.log('Conectado ao banco de dados SQLite (user-service)'); 
    initDatabase(); 
  }
}); 

// Inicializa o banco de dados
function initDatabase() { 
  db.run(` 
    CREATE TABLE IF NOT EXISTS users ( 
      id INTEGER PRIMARY KEY AUTOINCREMENT, 
      name TEXT NOT NULL, 
      email TEXT UNIQUE NOT NULL, 
      phone TEXT, 
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP 
    )`, (err) => { 
    if (err) { 
      console.error('Erro ao criar tabela users:', err); 
    } else { 
      console.log('Tabela users pronta'); 
    } 
  }); 
} 

// POST /users - Cria um novo usuário 
app.post('/users', (req, res) => { 

  const { name, email, phone } = req.body; 

  if (!name || !email) { 
    return res.status(400).json({ error: 'Nome e email são obrigatórios' }); 
  } 

  const query = 'INSERT INTO users (name, email, phone) VALUES (?, ?, ?)'; 
  db.run(query, [name, email, phone], function(err) { 
    if (err) { 
        if (err.message.includes('UNIQUE constraint failed')) { 
            return res.status(409).json({ error: 'Email já cadastrado' }); 
        } 
        return res.status(500).json({ error: err.message }); 
    } 

    // Retorna o usuário criado 
    const userId = this.lastID; 
    db.get('SELECT * FROM users WHERE id = ?', [userId], (err, user) => { 
      if (err) { 
        return res.status(500).json({ error: err.message }); 
      } 
      res.status(201).json(user); 
    }); 
  }); 
}); 

// GET /users/:id - Retorna um usuário específico 
app.get('/users/:id', (req, res) => { 
  const { id } = req.params; 

  db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 
    if (!user) { 
      return res.status(404).json({ error: 'Usuário não encontrado' }); 
    } 
    res.json(user); 
  }); 
}); 

// GET /users - Retorna todos os usuários 
app.get('/users', (req, res) => { 
  db.all('SELECT * FROM users', [], (err, users) => { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 
    res.json(users); 
  }); 
}); 

// PUT /users/:id - Atualiza um usuário existente 
app.put('/users/:id', (req, res) => { 
  const { id } = req.params; 
  const { name, email, phone } = req.body; 
  const query = 'UPDATE users SET name = ?, email = ?, phone = ? WHERE id = ?'; 
  db.run(query, [name, email, phone, id], function(err) { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 
    if (this.changes === 0) { 
      return res.status(404).json({ error: 'Usuário não encontrado' }); 
    } 
    db.get('SELECT * FROM users WHERE id = ?', [id], (err, user) => { 
      if (err) { 
        return res.status(500).json({ error: err.message }); 
      } 
      res.json(user); 
    }); 
  }); 
}); 

// DELETE /users/:id - Deleta um usuário 
app.delete('/users/:id', (req, res) => { 
  const { id } = req.params; 
  db.run('DELETE FROM users WHERE id = ?', [id], function(err) { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 
    if (this.changes === 0) { 
      return res.status(404).json({ error: 'Usuário não encontrado' }); 
    } 
    res.json({ message: 'Usuário deletado com sucesso' }); 
  }); 
}); 

app.listen(PORT, () => { 
  console.log(`User Service rodando na porta ${PORT}`); 
}); 
