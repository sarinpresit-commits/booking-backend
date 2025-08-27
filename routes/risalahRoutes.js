const express = require("express");
const router = express.Router();
const mysql = require("mysql2/promise");

// ==== SESUAIKAN koneksi dengan project kamu ====
const db = mysql.createPool({
  host: "localhost",
  user: "root",
  password: "phpmyadmin",
  database: "booking_class",
});

// GET risalah by booking (sekalian booking info + peserta + items)
router.get("/by-booking/:bookingId", async (req, res) => {
  const { bookingId } = req.params;
  const conn = await db.getConnection();
  try {
    const [bookingRows] = await conn.query(
      `SELECT b.*, u.username
       FROM bookings b
       LEFT JOIN users u ON u.id = b.user_id
       WHERE b.id = ?`, [bookingId]
    );
    if (!bookingRows.length) return res.status(404).json({ message: "Booking tidak ditemukan" });

    const [risalahRows] = await conn.query(
      `SELECT * FROM risalah_meeting WHERE booking_id = ?`, [bookingId]
    );

    let risalah = risalahRows[0] || null;
    let peserta = [], items = [];

    if (risalah) {
      const [pesertaRows] = await conn.query(
        `SELECT * FROM risalah_peserta WHERE risalah_id = ? ORDER BY id ASC`, [risalah.id]
      );
      const [itemRows] = await conn.query(
        `SELECT * FROM risalah_item WHERE risalah_id = ? ORDER BY id ASC`, [risalah.id]
      );
      peserta = pesertaRows;
      items = itemRows;
    }

    res.json({
      booking: bookingRows[0],
      risalah,
      peserta,
      items
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: "Gagal mengambil data risalah" });
  } finally {
    conn.release();
  }
});

// POST simpan risalah baru (sekali submit: risalah + peserta[] + items[])
router.post("/", async (req, res) => {
  const { booking_id, peserta = [], items = [] } = req.body;
  if (!booking_id) return res.status(400).json({ message: "booking_id wajib" });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [r] = await conn.query(
      `INSERT INTO risalah_meeting (booking_id) VALUES (?)`, [booking_id]
    );
    const risalahId = r.insertId;

    if (Array.isArray(peserta) && peserta.length) {
      const values = peserta
        .filter((n) => (n || "").trim() !== "")
        .map((n) => [risalahId, n.trim()]);
      if (values.length) {
        await conn.query(
          `INSERT INTO risalah_peserta (risalah_id, nama) VALUES ?`, [values]
        );
      }
    }

    if (Array.isArray(items) && items.length) {
      const values = items.map((it) => [
        risalahId,
        it.masalah || null,
        it.faktor || null,
        it.perbaikan || null,
        it.pic || null,
        it.schedule || null,
        it.judgement || null,
        it.ket || null
      ]);
      await conn.query(
        `INSERT INTO risalah_item
         (risalah_id, masalah, faktor, perbaikan, pic, schedule, judgement, ket)
         VALUES ?`, [values]
      );
    }

    await conn.commit();
    res.json({ message: "Risalah disimpan", risalah_id: risalahId });
  } catch (e) {
    await conn.rollback();
    console.error(e);
    res.status(500).json({ message: "Gagal menyimpan risalah" });
  } finally {
    conn.release();
  }
});

module.exports = router;
