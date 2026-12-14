const express = require("express");
const path = require("path");
const requireToken = require("../middlewares/requireToken.js");
const router = express.Router();
const { uploadFile, getAllFiles, getFileHistory, getFileByProxy, getAllFilesWithTotalSize } = require("../controllers/fileController.js");
const upload = require("../middlewares/fileUpload.js");
const checkFileSize = require("../middlewares/checkFileSize.js");

router.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});
router.post("/upload", requireToken, upload.single("fileInput"), checkFileSize, uploadFile);
router.get("/all", requireToken, getAllFiles);
router.get("/history", requireToken, getFileHistory);
router.get("/file/:filename", getFileByProxy);
router.get("/files", requireToken, getAllFilesWithTotalSize);

module.exports = router;
