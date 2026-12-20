const Clothing = require("../models/Clothing");
const mongoose = require("mongoose");
const fs = require("fs/promises");
const path = require("path");

const uploadsDirectory = path.resolve(__dirname, "..", "uploads");
const categories = new Set(["Tops", "Bottoms", "Outerwear", "Shoes", "Accessories"]);
const maxNameLength = 120;
const maxDescriptionLength = 1000;
const defaultWearsBeforeWash = 3;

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
    const uploadStream = getGridFsBucket().openUploadStream(file.originalname, {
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

    const imagePath = path.resolve(uploadsDirectory, path.basename(clothing.imageUrl));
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

const validateClothingInput = (body) => {
    const { name, category, description } = body || {};
    if (typeof name !== "string" || !name.trim()) {
        return { error: "Name is required" };
    }
    if (name.trim().length > maxNameLength) {
        return { error: `Name must be ${maxNameLength} characters or fewer` };
    }
    if (typeof category !== "string" || !categories.has(category.trim())) {
        return { error: "Choose a valid clothing category" };
    }
    if (description !== undefined && (typeof description !== "string" || description.length > maxDescriptionLength)) {
        return { error: `Description must be a string of ${maxDescriptionLength} characters or fewer` };
    }

    const rawLimit = body.wearsBeforeWash;
    const wearsBeforeWash = rawLimit === undefined || rawLimit === ""
        ? defaultWearsBeforeWash
        : Number(rawLimit);
    if (!Number.isInteger(wearsBeforeWash) || wearsBeforeWash < 1 || wearsBeforeWash > 100) {
        return { error: "Wears before washing must be a whole number from 1 to 100" };
    }

    return {
        value: {
            name: name.trim(),
            category: category.trim(),
            description: (description || "").trim(),
            wearsBeforeWash
        }
    };
};

exports.getClothes = async (req, res) => {
    try {
        const clothes = await Clothing.find().sort({ createdAt: -1 });
        return res.status(200).json(clothes);
    } catch (error) {
        return respondWithError(res, error, "load clothing");
    }
};

exports.addClothing = async (req, res) => {
    let imageId;

    try {
        const validation = validateClothingInput(req.body);
        if (validation.error) {
            return res.status(400).json({ message: validation.error });
        }

        if (req.file) {
            imageId = await saveImage(req.file);
        }

        const clothing = await Clothing.create({
            ...validation.value,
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
        return respondWithError(res, error, "save clothing item");
    }
};

exports.getClothingImage = async (req, res) => {
    if (!isValidId(req.params.id)) {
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
        return respondWithError(res, error, "retrieve image");
    }
};

exports.updateStatus = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }
    if (!["Clean", "Dirty"].includes(req.body?.status)) {
        return res.status(400).json({ message: "Status must be either Clean or Dirty" });
    }

    try {
        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true, runValidators: true }
        );
        if (!clothing) {
            return res.status(404).json({ message: "Clothing not found" });
        }
        return res.status(200).json(clothing);
    } catch (error) {
        return respondWithError(res, error, "update clothing status");
    }
};

exports.wearClothing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            [{
                $set: {
                    wearCount: { $add: [{ $ifNull: ["$wearCount", 0] }, 1] },
                    wearsSinceWash: { $add: [{ $ifNull: ["$wearsSinceWash", 0] }, 1] },
                    lastWorn: "$$NOW",
                    status: {
                        $cond: [
                            { $gte: [{ $add: [{ $ifNull: ["$wearsSinceWash", 0] }, 1] }, { $ifNull: ["$wearsBeforeWash", defaultWearsBeforeWash] }] },
                            "Dirty",
                            { $ifNull: ["$status", "Clean"] }
                        ]
                    }
                }
            }],
            { new: true }
        );
        if (!clothing) {
            return res.status(404).json({ message: "Clothing not found" });
        }
        return res.status(200).json(clothing);
    } catch (error) {
        return respondWithError(res, error, "record clothing wear");
    }
};

exports.markAsWashed = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        const clothing = await Clothing.findByIdAndUpdate(
            req.params.id,
            { $set: { wearsSinceWash: 0, status: "Clean" } },
            { new: true, runValidators: true }
        );
        if (!clothing) {
            return res.status(404).json({ message: "Clothing not found" });
        }
        return res.status(200).json(clothing);
    } catch (error) {
        return respondWithError(res, error, "mark clothing as washed");
    }
};

exports.deleteClothing = async (req, res) => {
    if (!isValidId(req.params.id)) {
        return res.status(400).json({ message: "Invalid clothing ID" });
    }

    try {
        const clothing = await Clothing.findByIdAndDelete(req.params.id);
        if (!clothing) {
            return res.status(404).json({ message: "Clothing not found" });
        }

        try {
            await deleteImage(clothing);
        } catch (error) {
            console.error("Clothing was deleted, but its image could not be removed:", error);
            return res.status(500).json({ message: "Clothing was deleted, but its image could not be removed" });
        }

        return res.status(200).json({ message: "Clothing deleted successfully" });
    } catch (error) {
        return respondWithError(res, error, "delete clothing item");
    }
};
