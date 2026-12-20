const test = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const uploadMiddleware = require("../middleware/uploadMiddleware");
const Clothing = require("../models/Clothing");
const { hasValidSignature } = uploadMiddleware;
const { DEFAULT_WEAR_LIMIT, validateWearLimit, recordWear, markWashed } = require("../utils/wearCycle");

let server;
let uploadUrl;

test.before(async () => {
    const app = express();
    app.post("/upload", uploadMiddleware, (req, res) => {
        res.status(201).json({
            field: req.file.fieldname,
            mimeType: req.file.mimetype,
            size: req.file.size
        });
    });
    app.use(uploadMiddleware.handleError);
    app.use((error, req, res, next) => {
        res.status(500).json({ message: error.message });
    });

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    uploadUrl = `http://127.0.0.1:${server.address().port}/upload`;
});

test.after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close((error) => error ? reject(error) : resolve());
        });
    }
});

const postUpload = async (fieldName, filename, mimeType, contents) => {
    const formData = new FormData();
    formData.append(fieldName, new Blob([contents], { type: mimeType }), filename);
    return fetch(uploadUrl, { method: "POST", body: formData });
};

test("accepts image signatures that match JPEG, PNG, and WEBP MIME types", () => {
    assert.equal(hasValidSignature(Buffer.from([0xff, 0xd8, 0xff, 0x00]), "image/jpeg"), true);
    assert.equal(
        hasValidSignature(
            Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
            "image/png"
        ),
        true
    );
    assert.equal(
        hasValidSignature(Buffer.from("RIFF0000WEBP", "ascii"), "image/webp"),
        true
    );
});

test("rejects mismatched, truncated, and unsupported image signatures", () => {
    assert.equal(hasValidSignature(Buffer.from("not an image"), "image/jpeg"), false);
    assert.equal(hasValidSignature(Buffer.from([0xff, 0xd8]), "image/jpeg"), false);
    assert.equal(hasValidSignature(Buffer.from("RIFF0000WEBP"), "image/png"), false);
    assert.equal(hasValidSignature(Buffer.from("image"), "image/gif"), false);
    assert.equal(hasValidSignature(null, "image/png"), false);
});

test("accepts a correctly signed image in the frontend's image multipart field", async () => {
    const fixtures = [
        ["wardrobe.jpg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff])],
        ["wardrobe.jpeg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff])],
        ["wardrobe.png", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
        ["wardrobe.webp", "image/webp", Buffer.from("RIFF0000WEBP", "ascii")]
    ];

    for (const [filename, mimeType, contents] of fixtures) {
        const response = await postUpload("image", filename, mimeType, contents);
        assert.equal(response.status, 201);
        assert.deepEqual(await response.json(), {
            field: "image",
            mimeType,
            size: contents.length
        });
    }
});

test("rejects the wrong multipart field and unsupported file type", async () => {
    const wrongField = await postUpload("photo", "wardrobe.png", "image/png", Buffer.from([
        0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
    ]));
    assert.equal(wrongField.status, 400);

    const unsupported = await postUpload("image", "wardrobe.gif", "image/gif", Buffer.from("GIF89a"));
    assert.equal(unsupported.status, 400);
});

test("rejects image uploads larger than 5 MB", async () => {
    const response = await postUpload(
        "image",
        "wardrobe.png",
        "image/png",
        Buffer.alloc(5 * 1024 * 1024 + 1)
    );

    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { message: "Image must be 5 MB or smaller" });
});

test("validates wear limits and defaults new items to three wears", () => {
    assert.equal(DEFAULT_WEAR_LIMIT, 3);
    assert.equal(validateWearLimit(undefined), 3);
    assert.equal(validateWearLimit("1"), 1);
    assert.equal(validateWearLimit("100"), 100);
    assert.equal(validateWearLimit("0"), null);
    assert.equal(validateWearLimit("1.5"), null);
    assert.equal(validateWearLimit("101"), null);
    assert.equal(validateWearLimit("abc"), null);
});

test("clothing documents default to a three-wear wash cycle", () => {
    const clothing = new Clothing({ name: "T-shirt", category: "Tops" });

    assert.equal(clothing.wearsBeforeWash, 3);
    assert.equal(clothing.wearsSinceWash, 0);
    assert.equal(clothing.wearCount, 0);
    assert.equal(clothing.imageUrl, "");
});

test("increments lifetime and wash-cycle counts and marks dirty at the wear limit", () => {
    const now = new Date("2026-12-20T10:00:00.000Z");
    const firstWear = recordWear({
        wearCount: 6,
        wearsSinceWash: 1,
        wearsBeforeWash: 3,
        status: "Clean"
    }, now);

    assert.deepEqual(firstWear, {
        wearCount: 7,
        wearsSinceWash: 2,
        status: "Clean",
        lastWorn: now
    });

    const limitWear = recordWear({
        wearCount: 7,
        wearsSinceWash: 2,
        wearsBeforeWash: 3,
        status: "Clean"
    }, now);

    assert.equal(limitWear.wearCount, 8);
    assert.equal(limitWear.wearsSinceWash, 3);
    assert.equal(limitWear.status, "Dirty");
});

test("Mark as Washed resets the cycle and status without changing lifetime wear count", () => {
    const item = { wearCount: 24, wearsSinceWash: 3, status: "Dirty" };
    const washedFields = markWashed();
    const washedItem = { ...item, ...washedFields };

    assert.deepEqual(washedFields, { wearsSinceWash: 0, status: "Clean" });
    assert.equal(washedItem.wearCount, 24);
    assert.equal(washedItem.wearsSinceWash, 0);
    assert.equal(washedItem.status, "Clean");
});
