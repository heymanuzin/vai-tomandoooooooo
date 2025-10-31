 require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
 
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Configuração do multer para upload de imagens
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // Onde salvar os arquivos
  },
  filename: function (req, file, cb) {
    // Cria um nome de arquivo único para evitar sobreposição
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ storage: storage });

// Servir arquivos estáticos da pasta uploads
app.use('/uploads', express.static('uploads'));

// Conectar ao MongoDB
mongoose.connect('mongodb://localhost:27017/garagem', {
    serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
})
.then(() => console.log('Conectado ao MongoDB'))
.catch(err => {
    console.error('Erro ao conectar ao MongoDB:', err);
    console.log('MongoDB não está rodando. Usando localStorage como fallback.');
});

// Verificar se MongoDB está conectado
let mongoConnected = false;
mongoose.connection.on('connected', () => {
    mongoConnected = true;
});
mongoose.connection.on('error', () => {
    mongoConnected = false;
});

// Schemas
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    isAdmin: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
});

const vehicleSchema = new mongoose.Schema({
    owner: { type: String, required: true },
    brand: { type: String, required: true },
    model: { type: String, required: true },
    plate: { type: String, required: true },
    imageUrl: { type: String },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Vehicle = mongoose.model('Vehicle', vehicleSchema);

// Criar conta admin se não existir
async function createAdminAccount() {
    try {
        if (!mongoConnected) {
            // Fallback para um objeto em memória (simulando localStorage no servidor)
            if (!global.users) {
                global.users = [];
            }
            const adminExists = global.users.find(u => u.username === 'admin');
            if (!adminExists) {
                global.users.push({ username: 'admin', password: '123', isAdmin: true });
                console.log('Conta de administrador criada (fallback)');
            }
            return;
        }

        const adminExists = await User.findOne({ username: 'admin' });
        if (!adminExists) {
            const admin = new User({
                username: 'admin',
                password: '123',
                isAdmin: true
            });
            await admin.save();
            console.log('Conta de administrador criada');
        }
    } catch (error) {
        console.error('Erro ao criar conta admin:', error);
    }
}

createAdminAccount();

// Rotas da API

// Usuários
app.post('/api/users/register', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        if (!mongoConnected) {
            // Fallback para um objeto em memória
            if (!global.users) {
                global.users = [];
            }
            const existingUser = global.users.find(u => u.username === username);
            if (existingUser) {
                return res.status(400).json({ error: 'Usuário já existe' });
            }
            global.users.push({ username, password, isAdmin: false });
            return res.status(201).json({ message: 'Usuário criado com sucesso' });
        }

        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res.status(400).json({ error: 'Usuário já existe' });
        }

        const user = new User({ username, password });
        await user.save();

        res.status(201).json({ message: 'Usuário criado com sucesso' });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao criar usuário' });
    }
});

app.post('/api/users/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Username and password are required' });
        }

        if (!mongoConnected) {
            // Fallback para um objeto em memória
            if (!global.users) {
                global.users = [];
            }
            const user = global.users.find(u => u.username === username && u.password === password);
            if (!user) {
                return res.status(401).json({ error: 'Credenciais inválidas' });
            }
            return res.json({
                user: {
                    username: user.username,
                    isAdmin: user.isAdmin
                }
            });
        }

        const user = await User.findOne({ username, password });
        if (!user) {
            return res.status(401).json({ error: 'Credenciais inválidas' });
        }

        res.json({
            user: {
                username: user.username,
                isAdmin: user.isAdmin
            }
        });
    } catch (error) {
        res.status(500).json({ error: 'Erro ao fazer login' });
    }
});

// Veículos
app.get('/api/vehicles/:username', async (req, res) => {
    try {
        if (!mongoConnected) {
            // Fallback para um objeto em memória
            if (!global.vehicles) {
                global.vehicles = [];
            }
            const userVehicles = global.vehicles.filter(v => v.owner === req.params.username);
            return res.json(userVehicles);
        }

        const vehicles = await Vehicle.find({ owner: req.params.username });
        res.json(vehicles);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar veículos' });
    }
});

app.post('/api/vehicles', upload.single('imagem'), async (req, res) => {
    try {
        const { owner, brand, model, plate } = req.body;
        const imageUrl = req.file ? req.file.path : null; // Pega o caminho do arquivo

        if (!mongoConnected) {
            // Fallback para um objeto em memória
            if (!global.vehicles) {
                global.vehicles = [];
            }
            const newVehicle = { owner, brand, model, plate, imageUrl, _id: Date.now().toString() };
            global.vehicles.push(newVehicle);
            return res.status(201).json(newVehicle);
        }

        const vehicle = new Vehicle({ owner, brand, model, plate, imageUrl });
        await vehicle.save();

        res.status(201).json(vehicle);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao salvar veículo' });
    }
});

// Admin - Todos os usuários e veículos
app.get('/api/admin/users', async (req, res) => {
    try {
        const users = await User.find({ isAdmin: false });
        const vehicles = await Vehicle.find();

        const userData = users.map(user => ({
            username: user.username,
            vehicles: vehicles.filter(v => v.owner === user.username)
        }));

        res.json(userData);
    } catch (error) {
        res.status(500).json({ error: 'Erro ao buscar dados' });
    }
});

// Servir o arquivo HTML principal
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});
