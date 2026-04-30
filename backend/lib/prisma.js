const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
require('dotenv').config();

// Doğrudan node_modules içinden çağırıyoruz (Yol sorunu yaşamamak için)
// lib klasörünün içinde olduğumuz için başına ../ koyduk
const { PrismaClient } = require('../node_modules/.prisma/client/index');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);

// Eğer daha önce oluşturulmuş bir bağlantı varsa onu kullan, yoksa yenisini aç
const prisma = global.prisma || new PrismaClient({ adapter });

if (process.env.NODE_ENV !== 'production') {
  global.prisma = prisma;
}

// Bu dosyayı çağıran herkese Prisma bağlantısını gönder
module.exports = prisma;