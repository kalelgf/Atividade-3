const express = require('express'); 
const bodyParser = require('body-parser'); 
const sqlite3 = require('sqlite3').verbose(); 
const axios = require('axios'); 
const path = require('path'); 

const app = express(); 
const PORT = 3005; 

const ATTRACTION_SERVICE_URL = 'http://localhost:3002'; 
const QUEUE_SERVICE_URL = 'http://localhost:3004'; 

app.use(bodyParser.json()); 

// Configuração do banco de dados 
const dbPath = path.join(__dirname, 'database.sqlite'); 

const db = new sqlite3.Database(dbPath, (err) => { 
  if (err) { 
    console.error('Erro ao conectar ao banco de dados:', err); 
  } else { 
    console.log('Conectado ao banco de dados SQLite (wait-time-estimator-service)'); 
    initDatabase(); 
  } 
}); 

// Inicializa o banco de dados 
function initDatabase() { 
  db.run(` 
    CREATE TABLE IF NOT EXISTS wait_times ( 
      attraction_id INTEGER PRIMARY KEY, 
      estimated_time_minutes INTEGER, 
      last_updated DATETIME DEFAULT CURRENT_TIMESTAMP 
    )`, (err) => { 
    if (err) { 
      console.error('Erro ao criar tabela wait_times:', err); 
    } else { 
      console.log('Tabela wait_times pronta'); 
      // Inicia o cálculo periódico 
      startPeriodicCalculation(); 
    } 
  }); 
} 

// Função para calcular tempo de espera de uma atração 
async function calculateWaitTime(attractionId) { 
  try { 
    // Busca dados da atração 
    const attractionResponse = await axios.get(`${ATTRACTION_SERVICE_URL}/attractions/${attractionId}`); 
    const attraction = attractionResponse.data; 

    // Verifica se a atração está ativa 
    if (!attraction.is_active) { 
      console.log(`Atração ${attractionId} está inativa, pulando cálculo`); 
      return; 
    } 

    // Busca número de pessoas na fila 
    const queueResponse = await axios.get(`${QUEUE_SERVICE_URL}/queues/${attractionId}`); 
    const queue = queueResponse.data; 

    const currentPeople = queue.current_people || 0; 
    const capacity = attraction.capacity; 
    const durationSeconds = attraction.duration_seconds; 

    // Calcula o tempo de espera 
    let timeInSeconds = 0; 
    if (currentPeople > 0 && capacity > 0) { 
      timeInSeconds = (currentPeople / capacity) * durationSeconds; 
    } 

    const timeInMinutes = Math.ceil(timeInSeconds / 60); 

    // Salva ou atualiza no banco de dados 
    db.get('SELECT * FROM wait_times WHERE attraction_id = ?', [attractionId], (err, row) => { 
      if (err) { 
        console.error('Erro ao buscar wait_time:', err); 
        return; 
      } 

      if (row) { 
        // Atualiza 
        db.run(`UPDATE wait_times SET estimated_time_minutes = ?, last_updated = CURRENT_TIMESTAMP WHERE attraction_id = ?`,
          [timeInMinutes, attractionId], 
          (err) => { 
            if (err) { 
              console.error('Erro ao atualizar wait_time:', err); 
            } else { 
              console.log(`Tempo de espera atualizado para atração ${attractionId}: ${timeInMinutes} min`); 
            } 
          } 
        ); 
      } else { 
        // Insere 
        db.run('INSERT INTO wait_times (attraction_id, estimated_time_minutes) VALUES (?, ?)',
          [attractionId, timeInMinutes], 
          (err) => { 
            if (err) { 
              console.error('Erro ao inserir wait_time:', err); 
            } else { 
              console.log(`Tempo de espera criado para atração ${attractionId}: ${timeInMinutes} min`); 
            } 
          } 
        ); 
      } 
    }); 

  } 
  catch (error) { 
    console.error(`Erro ao calcular tempo de espera para atração ${attractionId}:`, error.message); 
  } 
} 

// Função para calcular tempos de espera de todas as atrações 
async function calculateAllWaitTimes() { 
  try { 
    console.log('Calculando tempos de espera...'); 

    // Busca todas as atrações 
    const response = await axios.get(`${ATTRACTION_SERVICE_URL}/attractions`); 
    const attractions = response.data; 

    // Calcula o tempo de espera para cada atração ativa 
    for (const attraction of attractions) { 
      if (attraction.is_active) { 
        await calculateWaitTime(attraction.id); 
      } 
    } 

  } 
  catch (error) { 
    console.error('Erro ao calcular tempos de espera:', error.message); 
  } 
} 

// Inicia cálculo periódico a cada 30 segundos 
function startPeriodicCalculation() { 
  console.log('Iniciando cálculo periódico de tempos de espera (a cada 30 segundos)'); 

  // Calcula imediatamente 
  calculateAllWaitTimes(); 

  // Calcula a cada 30 segundos 
  setInterval(calculateAllWaitTimes, 30000); 
} 
// GET /wait-time/:attraction_id - Retorna tempo de espera estimado 
app.get('/wait-time/:attraction_id', (req, res) => { 
  const { attraction_id } = req.params; 

  db.get('SELECT * FROM wait_times WHERE attraction_id = ?', [attraction_id], (err, waitTime) => { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 

    if (!waitTime) { 
      return res.status(404).json({ 
        error: 'Tempo de espera não disponível para esta atração' 
      }); 
    } 

    res.json(waitTime); 
  }); 
}); 

// GET /wait-times - Retorna todos os tempos de espera 
app.get('/wait-times', (req, res) => { 
  db.all('SELECT * FROM wait_times', [], (err, waitTimes) => { 
    if (err) { 
      return res.status(500).json({ error: err.message }); 
    } 
    res.json(waitTimes); 
  }); 
}); 

app.listen(PORT, () => { 
  console.log(`Wait Time Estimator Service rodando na porta ${PORT}`); 
}); 
