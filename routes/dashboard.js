const express = require("express");
const router = express.Router();
const mysql = require("mysql2");

// Koneksi database
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "phpmyadmin", // sesuaikan password MySQL
  database: "booking_class"
});

// Format tanggal bahasa Indonesia
function formatDateIndo(date) {
  const hari = ["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
  const bulan = [
    "Januari","Februari","Maret","April","Mei","Juni",
    "Juli","Agustus","September","Oktober","November","Desember"
  ];
  const d = new Date(date);
  return `${hari[d.getDay()]}, ${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

// ✅ GET semua data preparation dengan filter tanggal (jika ada)
router.get("/", (req, res) => {
  const { startDate, endDate, manualFilter } = req.query;
  const today = new Date().toISOString().slice(0, 10);

  let sql = "SELECT * FROM preparation WHERE 1=1";
  let params = [];

  if (startDate && endDate && manualFilter) {
    sql += " AND tanggal BETWEEN ? AND ?";
    params.push(startDate, endDate);
  } else if (startDate && manualFilter) {
    sql += " AND tanggal >= ?";
    params.push(startDate);
  } else if (endDate && manualFilter) {
    sql += " AND tanggal <= ?";
    params.push(endDate);
  } else if (!startDate && !endDate) {
    sql += " AND tanggal = ?";
    params.push(today);
  } else {
    sql += " AND tanggal BETWEEN ? AND ?";
    params.push(startDate || today, endDate || today);
  }

  sql += " ORDER BY tanggal DESC, id DESC";

  db.query(sql, params, (err, rows) => {
    if (err) return res.status(500).send(err);
    const formatted = rows.map(row => ({
      ...row,
      tanggal: formatDateIndo(row.tanggal),
      target: JSON.parse(row.target || "[]"),
      actual: JSON.parse(row.actual || "[]"),
      quantity: row.quantity || 0
    }));
    res.json(formatted);
  });
});

// POST tambah data baru (insert row baru)
router.post("/add", (req, res) => {
  const {
    id,          // id data lama
    tanggal,
    target,
    actual,
    quantity,
    customer,
    picName,
    picFoto,
    item
  } = req.body;

  if (!id) {
    return res.status(400).json({ error: "id data lama harus dikirim" });
  }
  if (!item) {
    return res.status(400).json({ error: "item harus diisi" });
  }

  // Ambil data lama berdasarkan id
  db.query("SELECT * FROM preparation WHERE id = ? LIMIT 1", [id], (err, rows) => {
    if (err) return res.status(500).send(err);
    if (rows.length === 0) return res.status(404).json({ error: "Data preparation lama tidak ditemukan" });

    const old = rows[0];

    const sql = `
      INSERT INTO preparation
      (customer, picName, picFoto, tanggal, item, quantity, target, actual)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;

    db.query(
      sql,
      [
        customer || old.customer,
        picName || old.picName,
        picFoto || old.picFoto,
        tanggal || new Date().toISOString().slice(0, 10),
        item,
        quantity,
        JSON.stringify(target),
        JSON.stringify(actual)
      ],
      (err, result) => {
        if (err) return res.status(500).send(err);
        res.json({ success: true, message: "Data baru berhasil ditambahkan", id: result.insertId });
      }
    );
  });
});

// POST update data lama
router.post("/update/:id", (req, res) => {
  const { id } = req.params;
  const { target, actual, quantity, item } = req.body;

  if (!item) {
    return res.status(400).json({ error: "item harus diisi" });
  }

  db.query(
    "UPDATE preparation SET target = ?, actual = ?, quantity = ?, item = ? WHERE id = ?",
    [JSON.stringify(target), JSON.stringify(actual), quantity, item, id],
    (err) => {
      if (err) return res.status(500).send(err);
      res.json({ success: true, message: "Data updated" });
    }
  );
});

// Delete preparation by id
router.delete("/delete/:id", (req, res) => {
  const id = req.params.id;
  const sql = "DELETE FROM preparation WHERE id = ?";

  db.query(sql, [id], (err, result) => {
    if (err) {
      console.error("Error deleting data:", err);
      return res.status(500).json({ message: "Gagal menghapus data." });
    }
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Data tidak ditemukan." });
    }
    res.json({ message: "Data berhasil dihapus." });
  });
});


module.exports = router;
