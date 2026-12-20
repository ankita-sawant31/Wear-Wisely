const path = require("path");
const multer = require("multer");

const maxFileSize = 5 * 1024 * 1024;
const allowedTypes = new Map([
    ["image/jpeg", new Set([".jpg", ".jpeg"])],
    ["image/png", new Set([".png"])],
    ["image/webp", new Set([".webp"])]
]);

const uploader = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxFileSize, files: 1 },
    fileFilter: (req, file, callback) => {
        const extensions = allowedTypes.get(file.mimetype);
        const extension = path.extname(file.originalname).toLowerCase();

        if (!extensions || !extensions.has(extension)) {
            const error = new Error("Please upload a JPG, JPEG, PNG, or WEBP image");
            error.code = "INVALID_IMAGE_TYPE";
            return callback(error);
        }

        return callback(null, true);
    }
});

const hasValidSignature = (buffer, mimeType) => {
    if (!Buffer.isBuffer(buffer)) {
        return false;
    }

    if (mimeType === "image/jpeg") {
        return buffer.length >= 3
            && buffer[0] === 0xff
            && buffer[1] === 0xd8
            && buffer[2] === 0xff;
    }

    if (mimeType === "image/png") {
        return buffer.length >= 8
            && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }

    return mimeType === "image/webp"
        && buffer.length >= 12
        && buffer.toString("ascii", 0, 4) === "RIFF"
        && buffer.toString("ascii", 8, 12) === "WEBP";
};

const parseImage = uploader.single("image");

const uploadMiddleware = (req, res, next) => {
    parseImage(req, res, (error) => {
        if (error) {
            return next(error);
        }

        if (req.file && !hasValidSignature(req.file.buffer, req.file.mimetype)) {
            return res.status(400).json({
                message: "The selected file is not a valid JPG, PNG, or WEBP image"
            });
        }

        return next();
    });
};

uploadMiddleware.hasValidSignature = hasValidSignature;
uploadMiddleware.handleError = (error, req, res, next) => {
    if (error.code === "INVALID_IMAGE_TYPE") {
        return res.status(400).json({ message: error.message });
    }

    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Image must be 5 MB or smaller" });
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({ message: "Upload one image using the image field" });
    }

    return next(error);
};

module.exports = uploadMiddleware;
