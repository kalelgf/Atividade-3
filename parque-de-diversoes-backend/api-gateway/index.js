const express = require('express');
const bodyParser = require('body-parser');
const axios = require('axios');

const app = express();
const PORT = 3000;

// Middleware CORS
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  
  next();
});

app.use(bodyParser.json());

// URLs dos microsserviços
const SERVICES = {
  user: 'http://localhost:3001',
  attraction: 'http://localhost:3002',
  ticket: 'http://localhost:3003',
  queue: 'http://localhost:3004',
  waitTime: 'http://localhost:3005'
};

// Função auxiliar para fazer proxy de requisições
async function proxyRequest(req, res, serviceUrl, path, method = 'GET') {
  try {
    const config = {
      method: method,
      url: `${serviceUrl}${path}`,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      timeout: 10000
    };

    if (method === 'POST' || method === 'PUT') {
      config.data = req.body;
    }

    const response = await axios(config);
    
    // Enviar resposta e garantir fechamento
    return res.status(response.status).json(response.data);
  } catch (error) {
    if (error.response) {
      return res.status(error.response.status).json(error.response.data);
    } else {
      return res.status(500).json({ 
        error: 'Erro ao comunicar com o serviço',
        details: error.message 
      });
    }
  }
}

// ============== ROTAS DO USER SERVICE ==============

// POST /api/users
app.post('/api/users', (req, res) => {
  proxyRequest(req, res, SERVICES.user, '/users', 'POST');
});

// GET /api/users/:id
app.get('/api/users/:id', (req, res) => {
  proxyRequest(req, res, SERVICES.user, `/users/${req.params.id}`, 'GET');
});

// GET /api/users
app.get('/api/users', (req, res) => {
  proxyRequest(req, res, SERVICES.user, '/users', 'GET');
});

// PUT /api/users/:id
app.put('/api/users/:id', (req, res) => {
  proxyRequest(req, res, SERVICES.user, `/users/${req.params.id}`, 'PUT');
});

// DELETE /api/users/:id
app.delete('/api/users/:id', (req, res) => {
  proxyRequest(req, res, SERVICES.user, `/users/${req.params.id}`, 'DELETE');
});

// ============== ROTAS DO ATTRACTION SERVICE ==============

// POST /api/attractions
app.post('/api/attractions', (req, res) => {
  proxyRequest(req, res, SERVICES.attraction, '/attractions', 'POST');
});

// GET /api/attractions
app.get('/api/attractions', (req, res) => {
  proxyRequest(req, res, SERVICES.attraction, '/attractions', 'GET');
});

// GET /api/attractions/:id
app.get('/api/attractions/:id', (req, res) => {
  proxyRequest(req, res, SERVICES.attraction, `/attractions/${req.params.id}`, 'GET');
});

// PUT /api/attractions/:id/status
app.put('/api/attractions/:id/status', (req, res) => {
  proxyRequest(req, res, SERVICES.attraction, `/attractions/${req.params.id}/status`, 'PUT');
});

// ============== ROTAS DO TICKET SERVICE ==============

// POST /api/tickets
app.post('/api/tickets', (req, res) => {
  proxyRequest(req, res, SERVICES.ticket, '/tickets', 'POST');
});

// GET /api/tickets
app.get('/api/tickets', (req, res) => {
  proxyRequest(req, res, SERVICES.ticket, `/tickets`, 'GET');
});

// GET /api/tickets/user/:user_id
app.get('/api/tickets/user/:user_id', (req, res) => {
  proxyRequest(req, res, SERVICES.ticket, `/tickets/user/${req.params.user_id}`, 'GET');
});

// POST /api/tickets/:id/validate
app.post('/api/tickets/:id/validate', (req, res) => {
  proxyRequest(req, res, SERVICES.ticket, `/tickets/${req.params.id}/validate`, 'POST');
});

// DELETE /api/users/:id
app.delete('/api/tickets/:id', (req, res) => {
  proxyRequest(req, res, SERVICES.ticket, `/tickets/${req.params.id}`, 'DELETE');
});

// ============== ROTAS DO QUEUE SERVICE ==============

// POST /api/queues/enter
app.post('/api/queues/enter', (req, res) => {
  proxyRequest(req, res, SERVICES.queue, '/queues/enter', 'POST');
});

// POST /api/queues/exit
app.post('/api/queues/exit', (req, res) => {
  proxyRequest(req, res, SERVICES.queue, '/queues/exit', 'POST');
});

// GET /api/queues/:attraction_id
app.get('/api/queues/:attraction_id', (req, res) => {
  proxyRequest(req, res, SERVICES.queue, `/queues/${req.params.attraction_id}`, 'GET');
});

// ============== ROTAS DO WAIT TIME SERVICE ==============

// GET /api/wait-time/:attraction_id
app.get('/api/wait-time/:attraction_id', (req, res) => {
  proxyRequest(req, res, SERVICES.waitTime, `/wait-time/${req.params.attraction_id}`, 'GET');
});

// GET /api/wait-times/:attraction_id (rota alternativa)
app.get('/api/wait-times/:attraction_id', (req, res) => {
  proxyRequest(req, res, SERVICES.waitTime, `/wait-time/${req.params.attraction_id}`, 'GET');
});

// GET /api/wait-times (listar todos)
app.get('/api/wait-times', (req, res) => {
  proxyRequest(req, res, SERVICES.waitTime, '/wait-times', 'GET');
});

// ============== LÓGICA DE NEGÓCIO COMPOSTA: CATRACA ==============

// POST /api/gate/enter - Simula entrada na catraca
app.post('/api/gate/enter', async (req, res) => {
  const { ticket_id, attraction_id } = req.body;

  if (!ticket_id || !attraction_id) {
    return res.status(400).json({ 
      error: 'ticket_id e attraction_id são obrigatórios' 
    });
  }

  try {
    // 1. Valida o ingresso
    console.log(`[CATRACA] Validando ingresso ${ticket_id}...`);
    const ticketValidation = await axios.post(
      `${SERVICES.ticket}/tickets/${ticket_id}/validate`
    );

    // 2. Se o ingresso não é válido, retorna erro
    if (!ticketValidation.data.valid) {
      return res.status(403).json({
        success: false,
        message: ticketValidation.data.message,
        access_granted: false
      });
    }

    // 3. Ingresso válido, adiciona pessoa à fila
    console.log(`[CATRACA] Ingresso válido! Adicionando à fila da atração ${attraction_id}...`);
    await axios.post(`${SERVICES.queue}/queues/enter`, {
      attraction_id: attraction_id
    });

    // 4. Retorna sucesso
    return res.json({
      success: true,
      message: 'Acesso liberado! Bem-vindo à atração!',
      access_granted: true,
      ticket_info: ticketValidation.data
    });

  } catch (error) {
    console.error('[CATRACA] Erro:', error.message);
    
    if (error.response) {
      return res.status(error.response.status).json({
        success: false,
        error: 'Erro ao processar entrada na catraca',
        details: error.response.data
      });
    }
    
    return res.status(500).json({
      success: false,
      error: 'Erro interno ao processar entrada na catraca',
      details: error.message
    });
  }
});

// Rota de health check
app.get('/health', (req, res) => {
  res.json({ status: 'API Gateway está funcionando!' });
});

app.listen(PORT, () => {
  console.log(`API Gateway rodando na porta ${PORT}`);
  console.log(`Acesse: http://localhost:${PORT}`);
  console.log('\nServiços configurados:');
  console.log(`- User Service: ${SERVICES.user}`);
  console.log(`- Attraction Service: ${SERVICES.attraction}`);
  console.log(`- Ticket Service: ${SERVICES.ticket}`);
  console.log(`- Queue Service: ${SERVICES.queue}`);
  console.log(`- Wait Time Estimator: ${SERVICES.waitTime}`);
});
