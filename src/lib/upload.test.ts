import { describe, expect, it } from "vitest";
import { validateFile } from "./upload";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

describe("validateFile", () => {
  it("accepts a real PDF", () => {
    expect(validateFile("bukti.pdf", "application/pdf", 1000, PDF)).toBeNull();
  });
  it("rejects disallowed extension", () => {
    expect(validateFile("x.exe", "application/pdf", 1000, PDF)).toBeTruthy();
  });
  it("rejects mismatched MIME", () => {
    expect(validateFile("x.pdf", "image/png", 1000, PDF)).toBeTruthy();
  });
  it("rejects files over 10 MB", () => {
    expect(validateFile("x.pdf", "application/pdf", 10 * 1024 * 1024 + 1, PDF)).toBeTruthy();
  });
  it("rejects content that does not match the extension", () => {
    expect(validateFile("x.pdf", "application/pdf", 1000, new Uint8Array([0x4d, 0x5a, 0, 0]))).toBeTruthy();
  });
});
