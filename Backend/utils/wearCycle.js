const DEFAULT_WEAR_LIMIT = 3;
const MAX_WEAR_LIMIT = 100;

const validateWearLimit = (value) => {
    const limit = value === undefined ? DEFAULT_WEAR_LIMIT : Number(value);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_WEAR_LIMIT) {
        return null;
    }

    return limit;
};

const recordWear = (clothing, wornAt = new Date()) => {
    const wearCount = (clothing.wearCount || 0) + 1;
    const wearsSinceWash = (clothing.wearsSinceWash || 0) + 1;
    const wearsBeforeWash = clothing.wearsBeforeWash || DEFAULT_WEAR_LIMIT;

    return {
        wearCount,
        wearsSinceWash,
        status: wearsSinceWash >= wearsBeforeWash ? "Dirty" : clothing.status,
        lastWorn: wornAt
    };
};

const markWashed = () => ({
    wearsSinceWash: 0,
    status: "Clean"
});

module.exports = {
    DEFAULT_WEAR_LIMIT,
    validateWearLimit,
    recordWear,
    markWashed
};
