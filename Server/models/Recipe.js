const mongoose = require("mongoose");

const cookingTimeSchema = new mongoose.Schema(
  {
    hours: { type: Number, default: 0, min: 0 },
    minutes: { type: Number, default: 0, min: 0, max: 59 },
    seconds: { type: Number, default: 0, min: 0, max: 59 },
  },
  { _id: false }
);

const recipeSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  recipeName: { type: String, required: true },
  // Legacy field — kept for backwards-compat with old documents
  timeRequired: { type: String, default: "" },
  // Structured cooking time
  cookingTime: { type: cookingTimeSchema, default: () => ({ hours: 0, minutes: 0, seconds: 0 }) },
  servings: { type: Number, required: true, min: 1 },
  ingredients: { type: String, required: true },
  instructions: { type: String, default: "" },
  description: { type: String, required: true },
  images: {
    type: [String],
    required: true,
    validate: {
      validator: function (arr) {
        return Array.isArray(arr) && arr.length >= 1 && arr.length <= 3;
      },
      message: "Images must contain between 1 and 3 URLs",
    },
  },
  ownerId: { type: String, required: true },
  ownerName: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Recipe", recipeSchema);
