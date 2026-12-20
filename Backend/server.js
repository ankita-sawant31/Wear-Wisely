const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
const connectDB = require("./config/db");
const uploadMiddleware = require("./middleware/uploadMiddleware");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

connectDB().catch((error) => {
    console.error("MongoDB Error:", error.message);
    process.exitCode = 1;
});

app.get("/", (req, res) => {
    res.send("Welcome to WearWise API");
});

const clothingRoutes = require("./routes/clothingRoutes");
app.use("/api/clothes", clothingRoutes);

const PORT = process.env.PORT || 5000;

app.use((req, res) => {
    res.status(404).json({ message: "Route not found" });
});

app.use(uploadMiddleware.handleError);
app.use((error, req, res, next) => {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;