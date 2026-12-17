const express = require("express");
const { ObjectId } = require("mongodb");
const {
  FIELD_KEYS,
  extractPost,
  isSupportedPostUrl,
} = require("./postCollectionExtractor");

const MAX_SOURCE_TEXT_LENGTH = 100000;
const MAX_FIELD_LENGTH = 4000;

function sanitizePost(post, viewerUid) {
  const { _id, uid, ...safePost } = post;
  return {
    ...safePost,
    id: _id.toString(),
    isOwner: Boolean(viewerUid && uid === viewerUid),
  };
}

function sanitizeFields(value, category) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const allowedKeys = FIELD_KEYS[category];
  if (Object.keys(value).some((key) => !allowedKeys.includes(key))) return null;

  const fields = {};
  for (const key of allowedKeys) {
    const fieldValue = value[key];
    if (key === "skills" || key === "otherLinks") {
      if (fieldValue === undefined || fieldValue === null) {
        fields[key] = [];
        continue;
      }
      if (
        !Array.isArray(fieldValue) ||
        fieldValue.length > 50 ||
        fieldValue.some((item) => typeof item !== "string" || item.length > MAX_FIELD_LENGTH)
      ) return null;
      if (key === "otherLinks" && fieldValue.some((item) => !isHttpUrl(item))) return null;
      fields[key] = fieldValue.map((item) => item.trim()).filter(Boolean);
      continue;
    }

    if (fieldValue === undefined || fieldValue === null || fieldValue === "") {
      fields[key] = null;
      continue;
    }
    if (typeof fieldValue !== "string" || fieldValue.length > MAX_FIELD_LENGTH) return null;
    if (key === "applicationLink" && !isHttpUrl(fieldValue)) return null;
    fields[key] = fieldValue.trim() || null;
  }
  return fields;
}

function isHttpUrl(value) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function createPostCollectionRouter({ posts, firebaseAuth }) {
  const router = express.Router();

  const authenticate = async (req, res, next) => {
    if (!firebaseAuth) {
      return res.status(503).json({
        error: "Post Collection authentication is not configured on the server.",
      });
    }
    const token = (req.get("authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: "Sign in is required." });

    try {
      req.user = await firebaseAuth.verifyIdToken(token);
      return next();
    } catch (error) {
      if (typeof error?.code === "string" && error.code.startsWith("auth/")) {
        return res.status(401).json({ error: "Your session is invalid or expired." });
      }
      console.error("Post Collection token verification failed:", error.message);
      return res.status(503).json({ error: "Unable to verify your session right now." });
    }
  };

  const optionalAuthentication = async (req, res, next) => {
    if (!req.get("authorization")) return next();
    return authenticate(req, res, next);
  };

  router.post("/extract", authenticate, (req, res) => {
    const { sourceText } = req.body || {};
    if (
      typeof sourceText !== "string" ||
      sourceText.length > MAX_SOURCE_TEXT_LENGTH ||
      !sourceText.trim()
    ) {
      return res.status(400).json({ error: "Paste the complete original post content first." });
    }
    return res.json(extractPost(sourceText));
  });

  router.get("/posts", async (req, res) => {
    const category = req.query.category;
    if (category && !FIELD_KEYS[category]) {
      return res.status(400).json({ error: "Unknown post category." });
    }
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 50);
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const filter = { isPublic: true };
    if (category) filter.category = category;

    const result = await posts
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();
    return res.json(result.map((post) => sanitizePost(post)));
  });

  router.get("/my-posts", authenticate, async (req, res) => {
    const result = await posts
      .find({ uid: req.user.uid })
      .sort({ updatedAt: -1, _id: -1 })
      .toArray();
    return res.json(result.map((post) => sanitizePost(post, req.user.uid)));
  });

  router.get("/posts/:id", optionalAuthentication, async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID." });
    }
    const post = await posts.findOne({ _id: new ObjectId(req.params.id) });
    if (!post || (!post.isPublic && post.uid !== req.user?.uid)) {
      return res.status(404).json({ error: "Post not found." });
    }
    return res.json(sanitizePost(post, req.user?.uid));
  });

  router.post("/posts", authenticate, async (req, res) => {
    const {
      sourceUrl,
      sourceText,
      category: requestedCategory,
      fields: submittedFields,
      isPublic = true,
      completeContentConfirmed,
    } = req.body || {};

    if (typeof sourceUrl !== "string" || sourceUrl.length > 2048 || !isSupportedPostUrl(sourceUrl)) {
      return res.status(400).json({ error: "Enter a valid HTTPS Facebook or LinkedIn post link." });
    }
    if (
      typeof sourceText !== "string" ||
      sourceText.length > MAX_SOURCE_TEXT_LENGTH ||
      !sourceText.trim()
    ) {
      return res.status(400).json({ error: "Paste the complete original post content." });
    }
    if (completeContentConfirmed !== true) {
      return res.status(400).json({ error: "Confirm that you pasted the complete original post content." });
    }
    if (requestedCategory !== "job" && requestedCategory !== "study_abroad") {
      return res.status(400).json({ error: "Choose Job or Study Abroad." });
    }
    if (typeof isPublic !== "boolean") {
      return res.status(400).json({ error: "Visibility must be public or private." });
    }

    const extracted = extractPost(sourceText, requestedCategory);
    const fields = sanitizeFields({ ...extracted.fields, ...(submittedFields || {}) }, requestedCategory);
    if (!fields) return res.status(400).json({ error: "One or more structured fields are invalid." });

    const now = new Date();
    const post = {
      uid: req.user.uid,
      sourceUrl: new URL(sourceUrl).toString(),
      sourceText,
      category: requestedCategory,
      fields,
      isPublic,
      completeContentConfirmed: true,
      createdAt: now,
      updatedAt: now,
    };
    const result = await posts.insertOne(post);
    return res.status(201).json(sanitizePost({ ...post, _id: result.insertedId }, req.user.uid));
  });

  router.patch("/posts/:id", authenticate, async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID." });
    }
    const existing = await posts.findOne({
      _id: new ObjectId(req.params.id),
      uid: req.user.uid,
    });
    if (!existing) return res.status(404).json({ error: "Post not found." });

    const allowedKeys = new Set([
      "sourceUrl", "sourceText", "category", "fields", "isPublic", "completeContentConfirmed",
    ]);
    const body = req.body || {};
    if (Object.keys(body).some((key) => !allowedKeys.has(key))) {
      return res.status(400).json({ error: "The update contains unsupported fields." });
    }

    const sourceUrl = body.sourceUrl ?? existing.sourceUrl;
    const sourceText = body.sourceText ?? existing.sourceText;
    const category = body.category ?? existing.category;
    const isPublic = body.isPublic ?? existing.isPublic;
    const completeContentConfirmed =
      body.completeContentConfirmed ?? existing.completeContentConfirmed;

    if (typeof sourceUrl !== "string" || sourceUrl.length > 2048 || !isSupportedPostUrl(sourceUrl)) {
      return res.status(400).json({ error: "Enter a valid HTTPS Facebook or LinkedIn post link." });
    }
    if (
      typeof sourceText !== "string" ||
      sourceText.length > MAX_SOURCE_TEXT_LENGTH ||
      !sourceText.trim()
    ) {
      return res.status(400).json({ error: "Paste the complete original post content." });
    }
    if (completeContentConfirmed !== true) {
      return res.status(400).json({ error: "Confirm that you pasted the complete original post content." });
    }
    if (!FIELD_KEYS[category]) {
      return res.status(400).json({ error: "Choose Job or Study Abroad." });
    }
    if (typeof isPublic !== "boolean") {
      return res.status(400).json({ error: "Visibility must be public or private." });
    }

    const extracted = extractPost(sourceText, category);
    const shouldReextract = body.sourceText !== undefined || body.category !== undefined;
    const submittedFields = body.fields !== undefined
      ? body.fields
      : shouldReextract
        ? {}
        : existing.fields || {};
    const fields = sanitizeFields(
      { ...extracted.fields, ...submittedFields },
      category
    );
    if (!fields) return res.status(400).json({ error: "One or more structured fields are invalid." });

    const update = {
      sourceUrl: new URL(sourceUrl).toString(),
      sourceText,
      category,
      fields,
      isPublic,
      completeContentConfirmed: true,
      updatedAt: new Date(),
    };
    await posts.updateOne(
      { _id: existing._id, uid: req.user.uid },
      { $set: update }
    );
    return res.json(sanitizePost({ ...existing, ...update }, req.user.uid));
  });

  router.delete("/posts/:id", authenticate, async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: "Invalid post ID." });
    }

    const result = await posts.deleteOne({
      _id: new ObjectId(req.params.id),
      uid: req.user.uid,
    });
    if (!result.deletedCount) return res.status(404).json({ error: "Post not found." });
    return res.status(204).end();
  });

  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    console.error("Post Collection request failed:", error);
    return res.status(500).json({ error: "Post Collection could not complete the request." });
  });

  return router;
}

module.exports = { createPostCollectionRouter, sanitizeFields, sanitizePost };
