const Clothing = require("../models/Clothing");
const mongoose = require("mongoose");
const fs = require("fs/promises");
const path = require("path");
const { validateWearLimit, recordWear, markWashed: getWashedFields } = require("../utils/wearCycle");

const uploadsDirectory = path.resolve(__dirname, "..", "uploads");

const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

const respondWithError = (res, error, action) => {
    console.error(`Could not ${action}:`, error);
    const isClientError = error.name === "CastError" || error.name === "ValidationError";
    return res.status(isClientError ? 400 : 500).json({
        message: isClientError ? error.message : `Could not ${action}`
    });
};

const getGridFsBucket = () => {
    if (!mongoose.connection.db) {
        throw new Error("MongoDB is not connected");
    }

    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "clothingImages" });
};

const saveImage = (file) => new Promise((resolve, reject) => {
    const bucket = getGridFsBucket();
    const uploadStream = bucket.openUploadStream(file.originalname, {
        contentType: file.mimetype,
        metadata: { contentType: file.mimetype }
    });

    uploadStream.once("error", reject);
    uploadStream.once("finish", () => resolve(uploadStream.id));
    uploadStream.end(file.buffer);
});

const deleteImage = async (clothing) => {
    if (clothing.imageId) {
        await getGridFsBucket().delete(clothing.imageId);
        return;
    }

    if (!clothing.imageUrl || !clothing.imageUrl.startsWith("/uploads/")) {
        return;
    }

    const imagePath = path.join(uploadsDirectory, path.basename(clothing.imageUrl));
    if (path.dirname(imagePath) !== uploadsDirectory) {
        return;
    }

    try {
        await fs.unlink(imagePath);
    } catch (error) {
        if (error.code !== "ENOENT") {
            throw error;
        }
    }
};

// Get all clothes
exports.getClothes = async (req, res) => {
    try {
        const clothes = await Clothing.find().sort({ createdAt: -1 });
        res.status(200).json(clothes);
    } catch (error) {
        return respondWithError(res, error, "load clothing");
    }
};

// Add clothes
exports.addClothing = async (req, res) => {
    let imageId;

    try {
        const { name, category, description } = req.body || {};
        const wearsBeforeWash = validateWearLimit(req.body?.wearsBeforeWash);

        if (typeof name !== "string" || !name.trim() || typeof category !== "string" || !category.trim()) {
            return res.status(400).json({
                message: "Name and category are required"
            });
        }

        if (wearsBeforeWash === null) {
            return res.status(400).json({
                message: "Wears before washing must be a whole number from 1 to 100"
            });
        }

        if (req.file) {
            imageId = await saveImage(req.file);
        }

        const clothing = await Clothing.create({
            name: name.trim(),
            category: category.trim(),
            description: typeof description === "string" ? description.trim() : "",
            wearsBeforeWash,
            imageId: imageId || null,
            imageUrl: imageId ? `/api/clothes/image/${imageId}` : ""
        });

        return res.status(201).json(clothing);
    } catch (error) {
        if (imageId) {
            try {
                await getGridFsBucket().delete(imageId);
            } catch (cleanupError) {
                console.error("Could not clean up an unreferenced clothing image:", cleanupError.message);
            }
        }
        console.error("Could not add clothing:", error);
        return res.status(500).json({ message: "Could not save clothing item" });
    }
};

exports.getClothingImage = async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: "Invalid image ID" });
    }

    try {
        const bucket = getGridFsBucket();
        const imageId = new mongoose.Types.ObjectId(req.params.id);
        const image = await mongoose.connection.db
            .collection("clothingImages.files")
            .findOne({ _id: imageId });

        if (!image) {
            return res.status(404).json({ message: "Image not found" });
        }

        res.set("Content-Type", image.metadata?.contentType || "application/octet-stream");
        res.set("Cache-Control", "public, max-age=31536000, immutable");
        const downloadStream = bucket.openDownloadStream(imageId);
        downloadStream.once("error", (error) => {
            console.error("Could not stream clothing image:", error.message);
            if (!res.headersSent) {
                res.status(500).json({ message: "Could not retrieve image" });
            } else {
                res.destroy(error);
            }
        });
        return downloadStream.pipe(res);
    } catch (error) {
        console.error("Could not retrieve clothing image:", error);
        return res.status(500).json({ message: "Could not retrieve image" });
    }
};

// Update laundry status
exports.updateStatus = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        if (!["Clean", "Dirty"].includes(req.body?.status)) {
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
        return respondWithError(res, error, "update clothing status");
    }
};

// Record wearing
exports.wearClothing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        const clothing = await Clothing.findById(req.params.id);

        if (!clothing) {
            return res.status(404).json({
                message: "Clothing not found"
            });
        }

        Object.assign(clothing, recordWear(clothing));
        await clothing.save();
        return res.json(clothing);
    } catch (error) {
        return respondWithError(res, error, "record clothing wear");
    }
};

// Reset the wash cycle without changing the lifetime wear count.
exports.markAsWashed = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            { $set: getWashedFields() },
            { new: true, runValidators: true }
        );

        if (!clothing) {
            return res.status(404).json({ message: "Clothing not found" });
        }

        return res.json(clothing);
    } catch (error) {
        return respondWithError(res, error, "mark clothing as washed");
    }
};

// Delete clothing
exports.deleteClothing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    let deletedClothing;

    try {
        const clothing = await Clothing.findByIdAndDelete(req.params.id);

        if (!clothing) {
            return res.status(404).json({
                message: "Clothing not found"
            });
        }

        deletedClothing = clothing;
        await deleteImage(clothing);
        return res.status(200).json({ message: "Clothing deleted successfully" });
    } catch (error) {
        if (deletedClothing) {
            console.error("Clothing deleted but image cleanup failed:", error.message);
            return res.status(500).json({ message: "Clothing was deleted, but its image could not be removed" });
        }
        return respondWithError(res, error, "delete clothing item");
    }
};