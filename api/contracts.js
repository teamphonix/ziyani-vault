const { createDecipheriv } = require("node:crypto");
const { key, isAuthenticated } = require("../lib/vault-session.cjs");
const documents = {
  "agreement-pdf": {
    content: () => require("../lib/agreement-pdf.cjs"),
    filename: "ZIYANI LLC - Operating Agreement.pdf",
    type: "application/pdf"
  },
  "agreement-word": {
    content: () => require("../lib/agreement-word.cjs"),
    filename: "ZIYANI LLC - Operating Agreement (Editable Word).docx",
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  },
  "signing-notes": {
    content: () => require("../lib/signing-notes.cjs"),
    filename: "ZIYANI LLC - Attorney Review and Signing Notes.pdf",
    type: "application/pdf"
  }
};
module.exports = function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).send("Method not allowed");
  }
  if (!isAuthenticated(req)) return res.status(401).send("Please sign in to the Ziyani Vault, then reopen Contracts.");
  const id = req.query?.doc;
  if (typeof id !== "string" || !Object.hasOwn(documents, id)) return res.status(404).send("Document not found.");
  const doc = documents[id];
  try {
    const bytes = Buffer.from(doc.content(), "base64");
    const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const data = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    const download = req.query?.download === "1" || doc.type !== "application/pdf";
    res.setHeader("Content-Type", doc.type);
    res.setHeader("Content-Disposition", (download ? "attachment" : "inline") + '; filename="' + doc.filename + '"');
    res.setHeader("Content-Length", String(data.length));
    return res.status(200).send(data);
  } catch (error) {
    console.error("Contract retrieval failed", id);
    return res.status(503).send("Document temporarily unavailable.");
  }
};
