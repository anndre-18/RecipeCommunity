const { v4: uuidv4 } = require("uuid");
const Recipe = require("../models/Recipe");
const User = require("../models/User");

/**
 * Formats a cookingTime object into a human-readable string.
 * e.g. { hours: 1, minutes: 30, seconds: 0 } → "1 Hour 30 Minutes"
 */
const formatCookingTime = (ct) => {
  if (!ct) return "N/A";
  const { hours = 0, minutes = 0, seconds = 0 } = ct;
  const parts = [];
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "Hour" : "Hours"}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "Minute" : "Minutes"}`);
  if (seconds > 0) parts.push(`${seconds} ${seconds === 1 ? "Second" : "Seconds"}`);
  return parts.length > 0 ? parts.join(" ") : "0 Minutes";
};

/**
 * Validates a cookingTime object.
 * Returns an error string or empty string if valid.
 */
const validateCookingTime = (ct) => {
  if (!ct || typeof ct !== "object") return "Cooking time is required.";
  const { hours = 0, minutes = 0, seconds = 0 } = ct;
  if (hours < 0 || minutes < 0 || seconds < 0) return "Cooking time values cannot be negative.";
  if (minutes > 59) return "Minutes must be between 0 and 59.";
  if (seconds > 59) return "Seconds must be between 0 and 59.";
  if (hours === 0 && minutes === 0 && seconds === 0) return "Cooking time cannot be zero.";
  return "";
};

const getAllRecipes = async (req, res) => {
  try {
    const recipes = await Recipe.find().sort({ createdAt: -1 });
    res.status(200).json(recipes);
  } catch (error) {
    res.status(500).json({ message: "Internal Server Error" });
  }
};

const getRecipeById = async (req, res) => {
  const { id } = req.params;
  try {
    const recipe = await Recipe.findOne({ id });
    if (!recipe) {
      return res.status(404).json({ message: "Recipe not found" });
    }
    res.status(200).json(recipe);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

const createRecipe = async (req, res) => {
  const {
    recipeName,
    cookingTime,
    servings,
    ingredients,
    instructions,
    description,
    images,
    createdAt,
  } = req.body;

  try {
    if (!recipeName || !ingredients || !description) {
      return res.status(400).json({ message: "Please fill all required text fields" });
    }

    const timeError = validateCookingTime(cookingTime);
    if (timeError) return res.status(400).json({ message: timeError });

    const servingsNum = Number(servings);
    if (!servings || isNaN(servingsNum) || servingsNum < 1 || !Number.isInteger(servingsNum)) {
      return res.status(400).json({ message: "Servings must be a positive integer (minimum 1)." });
    }

    if (!Array.isArray(images) || images.length < 1 || images.length > 3) {
      return res.status(400).json({ message: "Please provide 1 to 3 image URLs" });
    }

    const owner = await User.findById(req.user.id).select("name");
    if (!owner) {
      return res.status(404).json({ message: "User not found" });
    }

    const ct = {
      hours: Number(cookingTime.hours) || 0,
      minutes: Number(cookingTime.minutes) || 0,
      seconds: Number(cookingTime.seconds) || 0,
    };

    const newRecipe = new Recipe({
      id: uuidv4(),
      recipeName,
      cookingTime: ct,
      // Store human-readable string in legacy field for any consumers that read timeRequired
      timeRequired: formatCookingTime(ct),
      servings: servingsNum,
      ingredients,
      instructions: instructions || "",
      description,
      images,
      ownerId: req.user.id,
      ownerName: owner.name,
      createdAt: createdAt ? new Date(createdAt) : new Date(),
    });

    const savedRecipe = await newRecipe.save();
    res.status(200).json(savedRecipe);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteRecipe = async (req, res) => {
  const { id } = req.params;
  try {
    const recipe = await Recipe.findOne({ id });
    if (!recipe) {
      return res.status(404).json({ message: "Recipe not found" });
    }
    if (recipe.ownerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to delete this recipe" });
    }
    await Recipe.findOneAndDelete({ id });
    res.status(200).json({ message: "Recipe deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Error" });
  }
};

const updateRecipe = async (req, res) => {
  const { id } = req.params;
  const {
    recipeName,
    cookingTime,
    servings,
    ingredients,
    instructions,
    description,
    images,
  } = req.body;

  try {
    if (!recipeName || !ingredients || !description) {
      return res.status(400).json({ message: "Provide all required text fields" });
    }

    const timeError = validateCookingTime(cookingTime);
    if (timeError) return res.status(400).json({ message: timeError });

    const servingsNum = Number(servings);
    if (!servings || isNaN(servingsNum) || servingsNum < 1 || !Number.isInteger(servingsNum)) {
      return res.status(400).json({ message: "Servings must be a positive integer (minimum 1)." });
    }

    if (!Array.isArray(images) || images.length < 1 || images.length > 3) {
      return res.status(400).json({ message: "Provide 1 to 3 image URLs" });
    }

    const recipe = await Recipe.findOne({ id });
    if (!recipe) {
      return res.status(404).json({ message: "Recipe not found" });
    }
    if (recipe.ownerId !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to update this recipe" });
    }

    const ct = {
      hours: Number(cookingTime.hours) || 0,
      minutes: Number(cookingTime.minutes) || 0,
      seconds: Number(cookingTime.seconds) || 0,
    };

    const updatedRecipe = await Recipe.findOneAndUpdate(
      { id },
      {
        recipeName,
        cookingTime: ct,
        timeRequired: formatCookingTime(ct),
        servings: servingsNum,
        ingredients,
        instructions: instructions || "",
        description,
        images,
      },
      { new: true }
    );

    res.status(200).json(updatedRecipe);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

const getMyRecipes = async (req, res) => {
  try {
    const recipes = await Recipe.find({ ownerId: req.user.id }).sort({ createdAt: -1 });
    res.status(200).json(recipes);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Internal Server Error" });
  }
};

module.exports = {
  getAllRecipes,
  getRecipeById,
  createRecipe,
  deleteRecipe,
  updateRecipe,
  getMyRecipes,
};
