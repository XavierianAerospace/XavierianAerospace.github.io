/**
 Mock Server - Middleware de Autenticación y API
 1. Endpoints de autenticación (login, register, refresh, profile)
 2. API REST para projects, members, tasks, printer, reservations
 3. Simulación de JWT tokens

 */

const jsonServer = require('json-server');
const path = require('path');

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, 'db.json'));
const middlewares = jsonServer.defaults({
  static: './dist'
});

// Puerto del servidor
const PORT = 3000;

// ============================================
// UTILIDADES
// ============================================

// Genera un token JWT simulado
function generateToken(userId, type = 'access') {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64');
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({
    sub: userId.toString(),
    type: type,
    iat: now,
    exp: type === 'access' ? now + 3600 : now + 604800 // 1 hora o 7 días
  })).toString('base64');
  const signature = Buffer.from(`mock_signature_${type}_${userId}_${Date.now()}`).toString('base64');
  return `${header}.${payload}.${signature}`;
}

// Extrae el userId del token
function getUserIdFromToken(token) {
  try {
    if (!token || !token.startsWith('Bearer ')) return null;
    const tokenPart = token.replace('Bearer ', '');
    const parts = tokenPart.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    return parseInt(payload.sub);
  } catch (e) {
    return null;
  }
}

//Extrae el userId del token
function getDb() {
  return router.db.getState();
}

// ============================================
// CONFIGURACIÓN DE MIDDLEWARES
// ============================================

// Habilitar CORS para desarrollo
server.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Parse JSON
server.use(jsonServer.bodyParser);

// ENDPOINTS DE AUTENTICACIÓN
//LOGIN
server.post('/api/v1/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: 'Email y contraseña son requeridos'
    });
  }

  const db = getDb();
  const user = db.users.find(u => u.email === email && u.password === password);

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Credenciales inválidas'
    });
  }

  // Generar tokens
  const accessToken = generateToken(user.id, 'access');
  const refreshToken = generateToken(user.id, 'refresh');

  // Retornar respuesta sin el password
  const { password: _, ...userWithoutPassword } = user;

  res.json({
    success: true,
    user: userWithoutPassword,
    accessToken,
    refreshToken,
    expiresIn: 3600
  });
});

// REGISTRO
server.post('/api/v1/auth/register', (req, res) => {
  const { email, password, username, fullName, phone, institution, program, semester } = req.body;

  if (!email || !password || !fullName) {
    return res.status(400).json({
      success: false,
      message: 'Email, contraseña y nombre completo son requeridos'
    });
  }

  // Validar email institucional
  if (!email.endsWith('@javeriana.edu.co')) {
    return res.status(400).json({
      success: false,
      message: 'Debe usar un correo institucional (@javeriana.edu.co)'
    });
  }

  const db = getDb();

  // Verificar si el email ya existe
  const existingUser = db.users.find(u => u.email === email);
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: 'El email ya está registrado'
    });
  }

  // Crear nuevo usuario
  const newUser = {
    id: db.users.length + 1,
    email,
    password,
    username: username || email.split('@')[0],
    role: 'member',
    status: 'pending',
    mfaEnabled: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    profile: {
      userId: db.users.length + 1,
      fullName,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${email}`,
      bio: '',
      phone: phone || '',
      institution: institution || 'Pontificia Universidad Javeriana',
      program: program || '',
      semester: semester || 1,
      expertise: [],
      preferences: {
        theme: 'dark',
        language: 'es',
        notifications: {
          email: true,
          push: true,
          projectUpdates: true,
          taskAssignments: true
        },
        timezone: 'America/Bogota'
      }
    }
  };

  // Guardar en la base de datos
  db.users.push(newUser);
  router.db.setState(db);
  router.db.write();

  // Generar tokens
  const accessToken = generateToken(newUser.id, 'access');
  const refreshToken = generateToken(newUser.id, 'refresh');

  // Retornar respuesta sin el password
  const { password: _, ...userWithoutPassword } = newUser;

  res.status(201).json({
    success: true,
    message: 'Usuario registrado exitosamente',
    user: userWithoutPassword,
    accessToken,
    refreshToken,
    expiresIn: 3600
  });
});

// REFERESCAR TOKENS (GENERAR NUEVOS DADO QUE ES UN SERVIDOR MOCK)
server.post('/api/v1/auth/refresh', (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    return res.status(400).json({
      success: false,
      message: 'Refresh token es requerido'
    });
  }


  try {
    const parts = refreshToken.split('.');
    if (parts.length !== 3) throw new Error('Invalid token');

    const payload = JSON.parse(Buffer.from(parts[1], 'base64').toString());
    const userId = parseInt(payload.sub);

    const newAccessToken = generateToken(userId, 'access');
    const newRefreshToken = generateToken(userId, 'refresh');

    res.json({
      success: true,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresIn: 3600
    });
  } catch (e) {
    res.status(401).json({
      success: false,
      message: 'Refresh token inválido'
    });
  }
});

//OBTENER PERFIL
server.get('/api/v1/user/profile', (req, res) => {
  const authHeader = req.headers.authorization;
  const userId = getUserIdFromToken(authHeader);

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: 'Token de autenticación inválido o no proporcionado'
    });
  }

  const db = getDb();
  const user = db.users.find(u => u.id === userId);

  if (!user) {
    return res.status(404).json({
      success: false,
      message: 'Usuario no encontrado'
    });
  }

  // Retornar respuesta sin el password
  const { password: _, ...userWithoutPassword } = user;

  res.json({
    success: true,
    user: userWithoutPassword
  });
});

//ACTUALIZAR PERFIL
server.put('/api/v1/user/profile', (req, res) => {
  const authHeader = req.headers.authorization;
  const userId = getUserIdFromToken(authHeader);

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: 'Token de autenticación inválido o no proporcionado'
    });
  }

  const db = getDb();
  const userIndex = db.users.findIndex(u => u.id === userId);

  if (userIndex === -1) {
    return res.status(404).json({
      success: false,
      message: 'Usuario no encontrado'
    });
  }


  const updatedProfile = {
    ...db.users[userIndex].profile,
    ...req.body.profile
  };

  db.users[userIndex] = {
    ...db.users[userIndex],
    ...req.body,
    profile: updatedProfile,
    updatedAt: new Date().toISOString()
  };

  router.db.setState(db);
  router.db.write();

  // Retornar respuesta sin el password
  const { password: _, ...userWithoutPassword } = db.users[userIndex];

  res.json({
    success: true,
    user: userWithoutPassword
  });
});



//RUTAS PERSONALIZADAS Y ROUTER

// Aplicar middlewares por defecto (logger, static, cors, etc.)
server.use(middlewares);

// Aplicar rutas personalizadas
const routes = require('./routes.json');
server.use(jsonServer.rewriter(routes));

// Usar el router de json-server para el resto de endpoints
server.use(router);

//INICIO DEL SERVIDOR MOSTRANDO LOS ENDPOINTS CORRESPONDIENTES (Generado por IA)
server.listen(PORT, () => {
  console.log('');
  console.log('╔════════════════════════════════════════════════════════════╗');
  console.log('║                                                            ║');
  console.log('║   🚀 XAE Mock Server corriendo en:                         ║');
  console.log(`║      http://localhost:${PORT}                                 ║`);
  console.log('║                                                            ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║   Endpoints disponibles:                                   ║');
  console.log('║                                                            ║');
  console.log('║   AUTH:                                                    ║');
  console.log('║   POST /api/v1/auth/login      - Login                     ║');
  console.log('║   POST /api/v1/auth/register   - Registro                  ║');
  console.log('║   POST /api/v1/auth/refresh    - Refresh token             ║');
  console.log('║   GET  /api/v1/user/profile    - Perfil usuario            ║');
  console.log('║   PUT  /api/v1/user/profile    - Actualizar perfil         ║');
  console.log('║                                                            ║');
  console.log('║   DATA:                                                    ║');
  console.log('║   GET  /api/v1/projects        - Lista proyectos           ║');
  console.log('║   GET  /api/v1/projects/:id    - Detalle proyecto          ║');
  console.log('║   GET  /api/v1/members         - Lista miembros            ║');
  console.log('║   GET  /api/v1/members/:id     - Detalle miembro           ║');
  console.log('║   GET  /api/v1/tasks           - Lista tareas              ║');
  console.log('║   GET  /api/v1/tasks/:id       - Detalle tarea             ║');
  console.log('║   GET  /api/v1/printer         - Info impresora            ║');
  console.log('║   GET  /api/v1/reservations    - Reservas impresora        ║');
  console.log('║   POST /api/v1/reservations    - Nueva reserva             ║');
  console.log('║                                                            ║');
  console.log('╠════════════════════════════════════════════════════════════╣');
  console.log('║   Credenciales de prueba:                                  ║');
  console.log('║   - demo@javeriana.edu.co / demo123                        ║');
  console.log('║   - admin@javeriana.edu.co / admin123                      ║');
  console.log('║                                                            ║');
  console.log('╚════════════════════════════════════════════════════════════╝');
  console.log('');
});
