const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const connectDB = require("./config/db");
const uploadMiddleware = require("./middleware/uploadMiddleware");

dotenv.config();

const app = express();

const allowedOrigins = (process.env.FRONTEND_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Origin is not allowed by CORS"));
    }
}));
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
    res.send("Welcome to WearWise API");
});

const clothingRoutes = require("./routes/clothingRoutes");
app.use("/api/clothes", clothingRoutes);

const PORT = process.env.PORT || 5000;

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});

app.use((error, req, res, next) => {
    if (error.code === "INVALID_IMAGE_TYPE") {
        return res.status(400).json({ message: error.message });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Image must be 5 MB or smaller" });
    }
    if (error.code === "LIMIT_UNEXPECTED_FILE" || error.code === "LIMIT_FILE_COUNT") {
        return res.status(400).json({ message: "Upload one image using the image field" });
    }

    console.error(error);
    return res.status(500).json({ message: "Internal server error" });
});

const startServer = async () => {
    await connectDB();
    return app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
};

if (require.main === module) {
    startServer().catch((error) => {
        console.error("MongoDB connection failed; server was not started:", error.message);
        process.exitCode = 1;
    });
}

module.exports = app;
module.exports.startServer = startServer;