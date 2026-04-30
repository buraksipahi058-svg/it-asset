const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { PrismaClient } = require('./node_modules/.prisma/client/index');

// 1. Prisma 7 için zorunlu olan PostgreSQL adaptörlerini 
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');

// 2. Veritabanı bağlantı havuzunu (pool) oluşt#
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);


const prisma = new PrismaClient({ adapter });

const app = express();
const port = 3000;
const assetRoutes = require('./routes/assetRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const locationRoutes = require('./routes/locationRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const authRoutes = require('./routes/authRoutes');
const userAssignmentRoutes = require('./routes/userAssignmentRoutes');
app.use(cors());
app.use(express.json());




// --- ROTARLAR (ROUTES) ---
app.use('/uploads', express.static('uploads'));
app.use('/assets', assetRoutes);
app.use('/categories', categoryRoutes); 
app.use('/locations', locationRoutes);
app.use('/assignments', assignmentRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/auth', authRoutes);
app.use('/user-assignments', userAssignmentRoutes);
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'IT Asset Management API tıkır tıkır çalışıyor 🚀',
    timestamp: new Date().toISOString()
  });
});

app.get('/', (req, res) => {
  res.send('IT Asset Management Sunucusu ve Prisma 7 Adaptörü hazır!');
});

app.post('/users', async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const newUser = await prisma.user.create({
      data: { name, email, password, role },
    });
    res.json(newUser);
  } catch (error) {
    console.error("Kullanıcı oluşturma hatası:", error);
    res.status(400).json({ error: "Kullanıcı oluşturulamadı. Verileri kontrol edin." });
  }
});

app.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany();
    res.json(users);
  } catch (error) {
    console.error("Listeleme hatası:", error);
    res.status(500).json({ error: "Kullanıcı verileri alınamadı." });
  }
});

app.listen(port, () => {
  console.log(`Sunucu http://localhost:${port} adresinde çalışıyor 🚀`);
});