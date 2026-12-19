const express = require("express");
const router = express.Router();

const {
    getClothes,
    addClothing,
    updateStatus,
    wearClothing,
    deleteClothing
} = require("../controllers/clothingController");

router.get("/", getClothes);
router.post("/", addClothing);
router.put("/:id/status", updateStatus);
router.put("/:id/wear", wearClothing);
router.delete("/:id", deleteClothing);

module.exports = router;