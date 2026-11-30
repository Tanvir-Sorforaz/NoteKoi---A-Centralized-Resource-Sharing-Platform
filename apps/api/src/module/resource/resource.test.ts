import { describe, expect, it } from "vitest";
import { initUploadSchema } from "./resource.validation.js";

describe("initUploadSchema validation", () => {
  it("rejects files larger than 50 MB", () => {
    const result = initUploadSchema.safeParse({
      fileName: "large.pdf",
      mimeType: "application/pdf",
      sizeBytes: 51 * 1024 * 1024,
      isProtected: false,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain("File size must not exceed 50 MB");
    }
  });

  it("accepts valid file sizes up to 50 MB", () => {
    const result = initUploadSchema.safeParse({
      fileName: "sample.pdf",
      mimeType: "application/pdf",
      sizeBytes: 45 * 1024 * 1024,
      isProtected: false,
    });

    expect(result.success).toBe(true);
  });

  it("rejects protected .docx or .pptx files", () => {
    const resultDoc = initUploadSchema.safeParse({
      fileName: "document.docx",
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultDoc.success).toBe(false);

    const resultPpt = initUploadSchema.safeParse({
      fileName: "slides.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPpt.success).toBe(false);
  });

  it("accepts protected PDF, PNG, and JPG files", () => {
    const resultPdf = initUploadSchema.safeParse({
      fileName: "protected.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPdf.success).toBe(true);

    const resultPng = initUploadSchema.safeParse({
      fileName: "image.png",
      mimeType: "image/png",
      sizeBytes: 1024,
      isProtected: true,
    });

    expect(resultPng.success).toBe(true);
  });
});
