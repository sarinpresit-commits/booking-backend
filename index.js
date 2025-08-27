require('dotenv').config(); // ⬅️ baca variabel .env

const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();

/* ====== Buat folder uploads jika belum ada ====== */
const uploadDirs = [
  path.join(__dirname, 'uploads/internal'),
  path.join(__dirname, 'uploads/eksternal'),
  path.join(__dirname, 'uploads/sop'),
  path.join(__dirname, 'uploads/peraturan'),
  path.join(__dirname, 'uploads/iso9001'),
  path.join(__dirname, 'uploads/ruangan'),
  path.join(__dirname, 'uploads/images')
];
uploadDirs.forEach((dir) => { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); });

/* ====== Middleware ====== */
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors({
  origin: (process.env.ALLOW_ORIGIN || '*').split(',').map(s => s.trim()),
  credentials: true
}));

/* ====== Static files ====== */
app.use('/uploads/internal', express.static(path.join(__dirname, 'uploads/internal')));
app.use('/uploads/eksternal', express.static(path.join(__dirname, 'uploads/eksternal')));
app.use('/uploads/sop-perusahaan', express.static(path.join(__dirname, 'uploads/sop')));
app.use('/uploads/peraturan-perusahaan', express.static(path.join(__dirname, 'uploads/peraturan')));
app.use('/uploads/iso-9001', express.static(path.join(__dirname, 'uploads/iso9001'))); // konsisten dengan route
app.use('/uploads/images', express.static(path.join(__dirname, 'uploads/images')));
app.use('/uploads/ruangan', express.static(path.join(__dirname, 'uploads/ruangan')));

/* ====== Routes ====== */
const authRoutes = require('./routes/auth');
const bookingRoutes = require('./routes/booking');
const userRoutes = require('./routes/user');
const dokumenInternalRoutes = require('./routes/dokumenInternal');
const dokumenEksternalRoutes = require('./routes/dokumenEksternal');
const sopPerusahaanRoutes = require('./routes/sopPerusahaan');
const peraturanPerusahaanRoutes = require('./routes/peraturanPerusahaan');
const iso9001Routes = require('./routes/iso9001');
const dashboardRoutes = require('./routes/dashboard');
const reportRoutes = require("./routes/reportRoutes");
const risalahRoutes = require("./routes/risalahRoutes");

app.use('/api/auth', authRoutes);
app.use('/api/booking', bookingRoutes);
app.use('/api/users', userRoutes);
app.use('/api/dokumen-internal', dokumenInternalRoutes);
app.use('/api/dokumen-eksternal', dokumenEksternalRoutes);
app.use('/api/sop-perusahaan', sopPerusahaanRoutes);
app.use('/api/peraturan-perusahaan', peraturanPerusahaanRoutes);
app.use('/api/iso-9001', iso9001Routes);
app.use('/api/dashboard', dashboardRoutes);
app.use("/api/report", reportRoutes);
app.use("/api/risalah", risalahRoutes);

/* ====== Healthcheck (penting buat tes di cPanel) ====== */
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

/* ====== Root ====== */
app.get('/', (_req, res) => res.send('🚀 Backend API is running...'));

/* ====== Start server ====== */
const PORT = process.env.PORT || 3001;
// Di cPanel Node.js App, biasanya gunakan 127.0.0.1 agar proxied oleh Apache
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.log(`✅ Server is running on http://${HOST}:${PORT}`);
});
