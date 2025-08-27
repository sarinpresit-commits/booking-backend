const express = require('express');
const router = express.Router();
const controller = require('../controllers/iso9001Controller');
const upload = require('../middlewares/uploadIso');

router.get('/download/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, '../uploads/iso9001', filename);
  res.download(filePath, filename, (err) => {
    if (err) {
      console.error('Gagal download file:', err);
      res.status(404).send('File tidak ditemukan.');
    }
  });
});

router.post('/upload', upload.single('file'), controller.upload);
router.get('/', controller.getAll);
router.get('/search', controller.search);
router.get('/filter', controller.filterByTanggal);
router.put('/update/:id', upload.single('file'), controller.update);
router.delete('/delete/:id', controller.remove);
router.put('/status/:id', controller.updateStatus);

module.exports = router;
