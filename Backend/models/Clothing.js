const mongoose = require("mongoose");

const clothingSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true
    },

    category: {
        type: String,
        required: true
    },

    description: {
        type: String,
        default: ""
    },

    status: {
        type: String,
        enum: ["Clean", "Dirty"],
        default: "Clean"
    },

    wearCount: {
        type: Number,
        default: 0
    },

    lastWorn: {
        type: Date,
        default: null
    }

}, { timestamps: true });

module.exports = mongoose.model("Clothing", clothingSchema);