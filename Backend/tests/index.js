const test = require("node:test");
const assert = require("node:assert/strict");
const EventEmitter = require("node:events");
const mongoose = require("mongoose");
const Clothing = require("../models/Clothing");
const controller = require("../controllers/clothingController");
const connectDB = require("../config/db");
const uploadMiddleware = require("../middleware/uploadMiddleware");

const objectId = "507f1f77bcf86cd799439011";

const createResponse = () => ({
    statusCode: 200,
    body: undefined,
    headers: {},
    headersSent: false,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    },
    set(name, value) {
        this.headers[name] = value;
        return this;
    },
    end(value) {
        this.body = value;
        this.headersSent = true;
        return this;
    },
    destroy(error) {
        this.destroyedWith = error;
    }
});

const replaceGridFsBucket = (Bucket) => {
    const descriptor = Object.getOwnPropertyDescriptor(mongoose.mongo, "GridFSBucket");
    Object.defineProperty(mongoose.mongo, "GridFSBucket", {
        configurable: true,
        writable: true,
        value: Bucket
    });
    return () => {
        if (descriptor) Object.defineProperty(mongoose.mongo, "GridFSBucket", descriptor);
        else delete mongoose.mongo.GridFSBucket;
    };
};

test("clothing model has compatible defaults and validation", async () => {
    const clothing = new Clothing({ name: "Jacket", category: "Outerwear" });
    assert.equal(clothing.imageUrl, "");
    assert.equal(clothing.imageId, null);
    assert.equal(clothing.status, "Clean");
    assert.equal(clothing.wearCount, 0);
    assert.equal(clothing.wearsBeforeWash, 3);
    assert.equal(clothing.wearsSinceWash, 0);
    await assert.rejects(new Clothing({ name: "x", category: "Unknown" }).validate(), (error) => {
        assert.equal(error.errors.category.kind, "enum");
        return true;
    });
    await assert.rejects(new Clothing({ name: "", category: "Tops" }).validate(), (error) => {
        assert.equal(error.errors.name.kind, "required");
        return true;
    });
});

test("connectDB requires MONGO_URI and returns the existing connection when ready", async (t) => {
    const originalUri = process.env.MONGO_URI;
    const originalMongoDbUri = process.env.MONGODB_URI;
    const originalReadyState = mongoose.connection.readyState;
    const originalConnect = mongoose.connect;
    let connectCalls = 0;
    t.after(() => {
        mongoose.connect = originalConnect;
        Object.defineProperty(mongoose.connection, "readyState", { configurable: true, value: originalReadyState });
        if (originalUri === undefined) delete process.env.MONGO_URI;
        else process.env.MONGO_URI = originalUri;
        if (originalMongoDbUri === undefined) delete process.env.MONGODB_URI;
        else process.env.MONGODB_URI = originalMongoDbUri;
    });

    delete process.env.MONGO_URI;
    delete process.env.MONGODB_URI;
    await assert.rejects(connectDB(), /MONGO_URI or MONGODB_URI is required/);

    process.env.MONGODB_URI = "mongodb://127.0.0.1/alias-mock-only";
    Object.defineProperty(mongoose.connection, "readyState", { configurable: true, value: 0 });
    mongoose.connect = async (uri) => {
        assert.equal(uri, process.env.MONGODB_URI);
        connectCalls += 1;
    };
    await connectDB();
    assert.equal(connectCalls, 1);

    process.env.MONGO_URI = "mongodb://127.0.0.1/mock-only";
    Object.defineProperty(mongoose.connection, "readyState", { configurable: true, value: 1 });
    mongoose.connect = async () => { connectCalls += 1; };
    assert.equal(await connectDB(), mongoose.connection);
    assert.equal(connectCalls, 1);
});

test("create validates fields, applies default wear threshold and stores optional image metadata", async (t) => {
    const originalCreate = Clothing.create;
    const originalGridFsId = mongoose.connection.db;
    const calls = [];
    t.after(() => {
        Clothing.create = originalCreate;
        mongoose.connection.db = originalGridFsId;
    });

    Clothing.create = async (data) => {
        calls.push(data);
        return { _id: objectId, ...data };
    };

    const invalid = createResponse();
    await controller.addClothing({ body: { name: "  ", category: "Tops" } }, invalid);
    assert.equal(invalid.statusCode, 400);

    const invalidCategory = createResponse();
    await controller.addClothing({ body: { name: "Jacket", category: "Unknown" } }, invalidCategory);
    assert.equal(invalidCategory.statusCode, 400);

    const invalidLimit = createResponse();
    await controller.addClothing({ body: { name: "Jacket", category: "Tops", wearsBeforeWash: "1.5" } }, invalidLimit);
    assert.equal(invalidLimit.statusCode, 400);

    const response = createResponse();
    await controller.addClothing({
        body: { name: "  Jacket ", category: " Outerwear ", description: " warm " }
    }, response);
    assert.equal(response.statusCode, 201);
    assert.deepEqual(calls[0], {
        name: "Jacket",
        category: "Outerwear",
        description: "warm",
        wearsBeforeWash: 3,
        imageId: null,
        imageUrl: ""
    });
});

test("create stores uploaded bytes in GridFS and cleans up if document creation fails", async (t) => {
    t.mock.method(console, "error", () => {});
    const originalCreate = Clothing.create;
    const originalDb = mongoose.connection.db;
    const fileId = new mongoose.Types.ObjectId();
    const deletedIds = [];
    mongoose.connection.db = {};
    const restoreBucket = replaceGridFsBucket(class {
        openUploadStream(filename, options) {
            assert.equal(filename, "jacket.png");
            assert.equal(options.contentType, "image/png");
            const stream = new EventEmitter();
            stream.id = fileId;
            stream.end = () => process.nextTick(() => stream.emit("finish"));
            return stream;
        }
        async delete(id) { deletedIds.push(id); }
    });
    t.after(() => {
        Clothing.create = originalCreate;
        mongoose.connection.db = originalDb;
        restoreBucket();
    });

    Clothing.create = async (data) => ({ _id: objectId, ...data });
    const response = createResponse();
    await controller.addClothing({
        body: { name: "Jacket", category: "Outerwear" },
        file: { originalname: "jacket.png", mimetype: "image/png", buffer: Buffer.from("image") }
    }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.imageId.toString(), fileId.toString());
    assert.equal(response.body.imageUrl, `/api/clothes/image/${fileId}`);

    Clothing.create = async () => { throw new Error("database write failed"); };
    const failed = createResponse();
    await controller.addClothing({
        body: { name: "Jacket", category: "Outerwear" },
        file: { originalname: "jacket.png", mimetype: "image/png", buffer: Buffer.from("image") }
    }, failed);
    assert.equal(failed.statusCode, 500);
    assert.equal(deletedIds.length, 1);
});

test("read sorts results and returns a safe database error", async (t) => {
    t.mock.method(console, "error", () => {});
    const originalFind = Clothing.find;
    t.after(() => { Clothing.find = originalFind; });
    Clothing.find = () => ({ sort: async (sort) => {
        assert.deepEqual(sort, { createdAt: -1 });
        return [{ _id: objectId, name: "Jacket" }];
    } });

    const response = createResponse();
    await controller.getClothes({}, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body[0].name, "Jacket");

    Clothing.find = () => ({ sort: async () => { throw new Error("database unavailable"); } });
    const failed = createResponse();
    await controller.getClothes({}, failed);
    assert.equal(failed.statusCode, 500);
    assert.equal(failed.body.message, "Could not load clothing");
});

test("status update handles invalid IDs, invalid status, missing records, and database failure", async (t) => {
    t.mock.method(console, "error", () => {});
    const originalUpdate = Clothing.findByIdAndUpdate;
    t.after(() => { Clothing.findByIdAndUpdate = originalUpdate; });

    const invalidId = createResponse();
    await controller.updateStatus({ params: { id: "invalid" }, body: { status: "Clean" } }, invalidId);
    assert.equal(invalidId.statusCode, 400);

    const invalidStatus = createResponse();
    await controller.updateStatus({ params: { id: objectId }, body: { status: "Wet" } }, invalidStatus);
    assert.equal(invalidStatus.statusCode, 400);

    Clothing.findByIdAndUpdate = async () => null;
    const missing = createResponse();
    await controller.updateStatus({ params: { id: objectId }, body: { status: "Clean" } }, missing);
    assert.equal(missing.statusCode, 404);

    Clothing.findByIdAndUpdate = async () => { throw new Error("database unavailable"); };
    const failed = createResponse();
    await controller.updateStatus({ params: { id: objectId }, body: { status: "Clean" } }, failed);
    assert.equal(failed.statusCode, 500);
});

test("wear increments lifetime and wash-cycle counts and marks dirty at the configured limit", async (t) => {
    const originalUpdate = Clothing.findByIdAndUpdate;
    t.after(() => { Clothing.findByIdAndUpdate = originalUpdate; });

    let updateArguments;
    Clothing.findByIdAndUpdate = async (...args) => {
        updateArguments = args;
        return { _id: objectId, wearCount: 6, wearsSinceWash: 3, wearsBeforeWash: 3, status: "Dirty" };
    };
    const response = createResponse();
    await controller.wearClothing({ params: { id: objectId } }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(updateArguments[1][0].$set.wearCount, { $add: [{ $ifNull: ["$wearCount", 0] }, 1] });
    assert.deepEqual(updateArguments[1][0].$set.wearsSinceWash, { $add: [{ $ifNull: ["$wearsSinceWash", 0] }, 1] });
    assert.equal(updateArguments[2].new, true);

    Clothing.findByIdAndUpdate = async () => null;
    const missing = createResponse();
    await controller.wearClothing({ params: { id: objectId } }, missing);
    assert.equal(missing.statusCode, 404);
});

test("Mark as Washed resets only wash-cycle count and status", async (t) => {
    const originalUpdate = Clothing.findByIdAndUpdate;
    t.after(() => { Clothing.findByIdAndUpdate = originalUpdate; });
    let update;
    Clothing.findByIdAndUpdate = async (id, value) => {
        update = value;
        return { _id: id, wearCount: 25, wearsSinceWash: 0, status: "Clean" };
    };

    const response = createResponse();
    await controller.markAsWashed({ params: { id: objectId } }, response);
    assert.deepEqual(update, { $set: { wearsSinceWash: 0, status: "Clean" } });
    assert.equal(response.body.wearCount, 25);
    assert.equal(response.body.wearsSinceWash, 0);

    const invalid = createResponse();
    await controller.markAsWashed({ params: { id: "invalid" } }, invalid);
    assert.equal(invalid.statusCode, 400);
});

test("GridFS image retrieval validates IDs, handles missing files and streams image bytes", async (t) => {
    const originalDb = mongoose.connection.db;
    const fileId = new mongoose.Types.ObjectId(objectId);
    let fileFound = true;
    let streamOpened = false;
    mongoose.connection.db = {
        collection: () => ({ findOne: async () => fileFound ? { _id: fileId, metadata: { contentType: "image/png" } } : null })
    };
    const restoreBucket = replaceGridFsBucket(class {
        openDownloadStream(id) {
            assert.equal(id.toString(), fileId.toString());
            streamOpened = true;
            return {
                once() {},
                pipe(response) { response.end("image bytes"); return response; }
            };
        }
    });
    t.after(() => {
        mongoose.connection.db = originalDb;
        restoreBucket();
    });

    const invalid = createResponse();
    await controller.getClothingImage({ params: { id: "invalid" } }, invalid);
    assert.equal(invalid.statusCode, 400);

    const response = createResponse();
    await controller.getClothingImage({ params: { id: objectId } }, response);
    assert.equal(response.headers["Content-Type"], "image/png");
    assert.equal(response.body, "image bytes");
    assert.equal(streamOpened, true);

    fileFound = false;
    const missing = createResponse();
    await controller.getClothingImage({ params: { id: objectId } }, missing);
    assert.equal(missing.statusCode, 404);
});

test("delete removes associated GridFS image and reports cleanup failures", async (t) => {
    t.mock.method(console, "error", () => {});
    const originalDelete = Clothing.findByIdAndDelete;
    const originalDb = mongoose.connection.db;
    const events = [];
    mongoose.connection.db = {};
    const restoreBucket = replaceGridFsBucket(class {
        async delete(id) { events.push(`image:${id}`); }
    });
    Clothing.findByIdAndDelete = async () => {
        events.push("record");
        return { _id: objectId, imageId: objectId };
    };
    t.after(() => {
        Clothing.findByIdAndDelete = originalDelete;
        mongoose.connection.db = originalDb;
        restoreBucket();
    });

    const response = createResponse();
    await controller.deleteClothing({ params: { id: objectId } }, response);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(events, ["record", `image:${objectId}`]);

    Clothing.findByIdAndDelete = async () => ({ _id: objectId, imageId: objectId });
    replaceGridFsBucket(class {
        async delete() { throw new Error("GridFS unavailable"); }
    });
    const failed = createResponse();
    await controller.deleteClothing({ params: { id: objectId } }, failed);
    assert.equal(failed.statusCode, 500);
    assert.equal(failed.body.message, "Clothing was deleted, but its image could not be removed");
});

test("delete returns 400 for invalid IDs and 404 for missing records", async (t) => {
    const originalDelete = Clothing.findByIdAndDelete;
    t.after(() => { Clothing.findByIdAndDelete = originalDelete; });
    Clothing.findByIdAndDelete = async () => null;

    const missing = createResponse();
    await controller.deleteClothing({ params: { id: objectId } }, missing);
    assert.equal(missing.statusCode, 404);

    const invalid = createResponse();
    await controller.deleteClothing({ params: { id: "invalid" } }, invalid);
    assert.equal(invalid.statusCode, 400);
});

test("upload helper validates image signatures", () => {
    assert.equal(uploadMiddleware.hasValidSignature(Buffer.from([0xff, 0xd8, 0xff]), "image/jpeg"), true);
    assert.equal(uploadMiddleware.hasValidSignature(Buffer.from("not image"), "image/png"), false);
});
