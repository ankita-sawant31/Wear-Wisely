const express = require("express");
const router = express.Router();
const uploadImage = require("../middleware/uploadMiddleware");

const {
    getClothes,
    addClothing,
    getClothingImage,
    updateStatus,
    wearClothing,
    markAsWashed,
    deleteClothing
} = require("../controllers/clothingController");

router.get("/", getClothes);
router.get("/image/:id", getClothingImage);
router.post("/", uploadImage, addClothing);
router.put("/:id/status", updateStatus);
router.put("/:id/wear", wearClothing);
router.put("/:id/washed", markAsWashed);
router.delete("/:id", deleteClothing);

module.exports = router;