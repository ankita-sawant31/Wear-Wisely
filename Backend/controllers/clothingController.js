const Clothing = require("../models/Clothing");

// Get all clothes
exports.getClothes = async (req, res) => {
    try {
        const clothes = await Clothing.find().sort({ createdAt: -1 });
        res.status(200).json(clothes);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Add clothes
exports.addClothing = async (req, res) => {
    try {
        const { name, category, description } = req.body;

        if (typeof name !== "string" || !name.trim() || typeof category !== "string" || !category.trim()) {
            return res.status(400).json({
                message: "Name and category are required"
            });
        }

        const clothing = await Clothing.create({
            name: name.trim(),
            category: category.trim(),
            description: typeof description === "string" ? description.trim() : ""
        });

        res.status(201).json(clothing);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// Update laundry status
exports.updateStatus = async (req, res) => {
    try {
        if (!["Clean", "Dirty"].includes(req.body.status)) {
            return res.status(400).json({
                message: "Status must be either Clean or Dirty"
            });
        }

        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true, runValidators: true }
        );

        if (!clothing) {
            return res.status(404).json({
                message: "Clothing not found"
            });
        }

        res.json(clothing);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// Record wearing
exports.wearClothing = async (req, res) => {
    try {
        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            {
                $inc: { wearCount: 1 },
                $set: {
                    lastWorn: new Date(),
                    status: "Dirty"
                }
            },
            { new: true }
        );

        if (!clothing) {
            return res.status(404).json({
                message: "Clothing not found"
            });
        }

        res.json(clothing);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

// Delete clothing
exports.deleteClothing = async (req, res) => {
    try {
        const clothing = await Clothing.findByIdAndDelete(req.params.id);

        if (!clothing) {
            return res.status(404).json({
                message: "Clothing not found"
            });
        }

        res.json({ message: "Clothing deleted successfully" });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};