const mongoose = require("mongoose");

const clothingSchema = new mongoose.Schema({

    name: {
        type: String,
        required: true,
        trim: true,
        maxlength: 120
    },

    category: {
        type: String,
        required: true,
        enum: ["Tops", "Bottoms", "Outerwear", "Shoes", "Accessories"]
    },

    description: {
        type: String,
        default: "",
        maxlength: 1000
    },

    imageUrl: {
        type: String,
        default: ""
    },

    imageId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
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

    wearsBeforeWash: {
        type: Number,
        min: 1,
        max: 100,
        default: 3
    },

    wearsSinceWash: {
        type: Number,
        min: 0,
        default: 0
    },

    lastWorn: {
        type: Date,
        default: null
    }

}, { timestamps: true });

module.exports = mongoose.model("Clothing", clothingSchema);