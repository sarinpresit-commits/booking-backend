const express = require("express");
const router = express.Router();
const mysql = require("mysql2");
const ExcelJS = require("exceljs");

// === Koneksi database
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "phpmyadmin",
  database: "booking_class",
});

// === GET /api/report
router.get("/", (req, res) => {
  const { type, date, id } = req.query;

  // === Jika hanya ambil list customer
  if (!type && !id) {
    const query = `
      SELECT DISTINCT id, customer 
      FROM preparation
      ORDER BY customer ASC
    `;
    db.query(query, (err, results) => {
      if (err) return res.status(500).json({ message: err.message });
      return res.json(results);
    });
    return;
  }

  let whereDate = "1=1";
  let params = [];

  // === Filter tanggal sesuai type
  if (type === "harian") {
    if (!date) return res.json([]);
    whereDate = `DATE(tanggal) = DATE(?)`;
    params.push(date);
  } else if (type === "bulanan") {
    if (!date) return res.json([]);
    const [year, month] = date.split("-");
    whereDate = `YEAR(tanggal) = ? AND MONTH(tanggal) = ?`;
    params.push(year, month);
  } else if (type === "tahunan") {
    if (!date) return res.json([]);
    whereDate = `YEAR(tanggal) = ?`;
    params.push(date);
  }

  let query = "";

  // === Filter per customer
  if (id && type !== "all") {
    if (type === "harian") {
      query = `
        SELECT *
        FROM preparation
        WHERE customer = (SELECT customer FROM preparation WHERE id = ? LIMIT 1)
          AND ${whereDate}
        ORDER BY tanggal ASC
      `;
      params = [id, ...params];
    } else if (type === "bulanan" || type === "tahunan") {
      query = `
        SELECT 
          MIN(id) as id,
          customer,
          item,
          GROUP_CONCAT(DISTINCT picName) as picName,
          GROUP_CONCAT(DISTINCT picFoto) as picFoto,
          '${type}' as periode,
          SUM(quantity) as quantity,
          GROUP_CONCAT(target) as target_concat,
          GROUP_CONCAT(actual) as actual_concat
        FROM preparation
        WHERE customer = (SELECT customer FROM preparation WHERE id = ? LIMIT 1)
          AND ${whereDate}
        GROUP BY customer, item
      `;
      params = [id, ...params];
    }
  }

  // === Report ALL (gabungan harian, bulanan, tahunan)
  if (type === "all") {
    query = `
      SELECT 'harian' as periode, DATE(tanggal) as label,
        MIN(id) as id, customer, item,
        GROUP_CONCAT(DISTINCT picName) as picName,
        GROUP_CONCAT(DISTINCT picFoto) as picFoto,
        SUM(quantity) as quantity,
        GROUP_CONCAT(target) as target_concat,
        GROUP_CONCAT(actual) as actual_concat
      FROM preparation
      GROUP BY customer, item, DATE(tanggal)

      UNION ALL

      SELECT 'bulanan' as periode, CONCAT(YEAR(tanggal), '-', LPAD(MONTH(tanggal),2,'0')) as label,
        MIN(id) as id, customer, item,
        GROUP_CONCAT(DISTINCT picName) as picName,
        GROUP_CONCAT(DISTINCT picFoto) as picFoto,
        SUM(quantity) as quantity,
        GROUP_CONCAT(target) as target_concat,
        GROUP_CONCAT(actual) as actual_concat
      FROM preparation
      GROUP BY customer, item, YEAR(tanggal), MONTH(tanggal)

      UNION ALL

      SELECT 'tahunan' as periode, YEAR(tanggal) as label,
        MIN(id) as id, customer, item,
        GROUP_CONCAT(DISTINCT picName) as picName,
        GROUP_CONCAT(DISTINCT picFoto) as picFoto,
        SUM(quantity) as quantity,
        GROUP_CONCAT(target) as target_concat,
        GROUP_CONCAT(actual) as actual_concat
      FROM preparation
      GROUP BY customer, item, YEAR(tanggal)
    `;
    params = [];
  }

  db.query(query, params, (err, results) => {
    if (err) return res.status(500).json({ message: err.message });

    const formatted = results.map((row) => {
      let target = row.target_concat
        ? row.target_concat.split(",").map((v) => parseInt(v) || 0)
        : safeParse(row.target);
      let actual = row.actual_concat
        ? row.actual_concat.split(",").map((v) => parseInt(v) || 0)
        : safeParse(row.actual);

      target = normalizeArray(target, 8);
      actual = normalizeArray(actual, 8);

      return {
        id: row.id,
        customer: row.customer,
        item: row.item || "-",
        picName: row.picName,
        picFoto: row.picFoto,
        tanggal: row.tanggal || row.label || row.periode,
        quantity: row.quantity,
        target,
        actual,
        periode: row.periode,
      };
    });

    res.json(formatted);
  });
});

// === POST /api/report/export-excel
router.post("/export-excel", async (req, res) => {
  const { data, type, date } = req.body;

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Report");

  // === Judul Laporan
  sheet.mergeCells("A1:E1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = "Laporan Report Preparation";
  titleCell.font = { bold: true, size: 16, color: { argb: "FFFFFF" } };
  titleCell.alignment = { horizontal: "center" };
  titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "4472C4" } };

  sheet.mergeCells("A2:E2");
  const periodCell = sheet.getCell("A2");
  periodCell.value = `Periode: ${type} ${date || ""}`;
  periodCell.font = { bold: true };
  periodCell.alignment = { horizontal: "center" };

  // === Header Tabel
  sheet.addRow([]);
  const header = ["Customer", "Item", "Tanggal/Label", "Quantity", "Target vs Actual"];
  const headerRow = sheet.addRow(header);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "4472C4" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  // === Isi Data
  data.forEach((row) => {
    const r = sheet.addRow([
      row.customer || "-",
      row.item || "-",
      row.tanggal || "-",
      row.quantity || 0,
      `Target: ${row.target.join(", ")} | Actual: ${row.actual.join(", ")}`,
    ]);
    r.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    });
  });

  // === Auto-width kolom
  sheet.columns.forEach((column) => {
    let maxLength = 0;
    column.eachCell({ includeEmpty: true }, (cell) => {
      const length = cell.value ? cell.value.toString().length : 10;
      if (length > maxLength) maxLength = length;
    });
    column.width = maxLength + 5;
  });

  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader("Content-Disposition", `attachment; filename=report_${type}_${date || "all"}.xlsx`);

  await workbook.xlsx.write(res);
  res.end();
});

// === Helpers
function safeParse(value) {
  try {
    if (!value) return Array(8).fill(0);
    if (typeof value === "string" && value.trim().startsWith("[")) return JSON.parse(value);
    if (typeof value === "string") return value.split(",").map((v) => parseInt(v) || 0);
    if (Array.isArray(value)) return value;
    return Array(8).fill(0);
  } catch (e) {
    return Array(8).fill(0);
  }
}

function normalizeArray(arr, len) {
  const out = Array(len).fill(0);
  arr.forEach((v, i) => {
    if (i < len) out[i] += v;
  });
  return out;
}

module.exports = router;
