import { expect, test, type Page } from "@playwright/test";

// MVP acceptance: one finding goes from Draf to a recommendation rated Sesuai by four
// different roles, and every step shows up in the audit trail.

const PDF = { name: "bukti.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 e2e") };
const PNG = { name: "notulen.png", mimeType: "image/png", buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]) };

async function login(page: Page, email: string) {
  // Leave the app first: in-flight prefetches would re-set the rolling session cookie after clearing.
  await page.goto("about:blank");
  await page.context().clearCookies();
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.fill("#email", email);
  await page.fill("#password", "Password123!");
  await page.click("button[type=submit]");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
}

async function pick(page: Page, trigger: string, option: string) {
  await page.click(trigger);
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("temuan dari Draf sampai rekomendasi Sesuai oleh empat role", async ({ page }) => {
  const title = `E2E Firewall ${Date.now()}`;

  // 1. Auditor drafts the finding with evidence and one recommendation, then submits.
  await login(page, "auditor@demo.test");
  await page.goto("/penugasan");
  await page.getByRole("link", { name: /Perizinan Online/ }).click();
  await page.getByRole("link", { name: "Temuan Baru" }).click();
  await page.fill("#title", title);
  for (const f of ["condition", "criteria", "cause", "effect"]) await page.fill(`#${f}`, `Uraian ${f} untuk pengujian end-to-end.`);
  await pick(page, "#risk", "Tinggi");
  await page.setInputFiles("#files", PDF);
  await page.getByRole("button", { name: "Simpan Draf" }).click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  const findingUrl = page.url();

  await page.getByRole("tab", { name: /Rekomendasi/ }).click();
  await page.getByRole("button", { name: "Tambah Rekomendasi" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("#text").fill("Melakukan reviu firewall rule setiap bulan.");
  await dialog.locator("#pic").fill("Kepala Seksi Infrastruktur");
  await dialog.locator("#dueDate").fill("2027-12-31");
  await dialog.getByRole("button", { name: "Simpan" }).click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Ajukan ke Ketua Tim" }).click();
  await expect(page.getByText("Diajukan", { exact: true })).toBeVisible();
  // Segregation of duties: the author has no approve button.
  await expect(page.getByRole("button", { name: "Setujui" })).toHaveCount(0);
  await page.getByRole("tab", { name: /Rekomendasi/ }).click();
  const recUrl = await page.locator('a[href^="/rekomendasi/"]').first().getAttribute("href");

  // 2. Auditee cannot see it before approval.
  await login(page, "auditee@demo.test");
  expect((await page.goto(findingUrl))?.status()).toBe(404);

  // 3. Ketua tim approves.
  await login(page, "ketua@demo.test");
  await page.goto(findingUrl);
  await page.getByRole("button", { name: "Setujui" }).click();
  await expect(page.getByRole("button", { name: "Buka Revisi" })).toBeVisible();

  // 4. Auditee responds with evidence; auditee of another unit is locked out.
  await login(page, "auditee@demo.test");
  await page.goto("/penugasan");
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto(recUrl!);
  await page.fill("#response", "Reviu firewall bulanan sudah dijadwalkan, notulen terlampir.");
  await page.setInputFiles("#files", PNG);
  await page.getByRole("button", { name: "Kirim Tanggapan" }).click();
  await expect(page.getByText("Tanggapan #1")).toBeVisible();
  await expect(page.getByText("Dalam Proses", { exact: true })).toBeVisible();

  await login(page, "auditee2@demo.test");
  expect((await page.goto(recUrl!))?.status()).toBe(404);

  // 5. Auditor gives the initial assessment but cannot close.
  await login(page, "auditor@demo.test");
  await page.goto(recUrl!);
  await page.fill("textarea[name=auditorNote]", "Bukti memadai.");
  await pick(page, "button[id^=ps-]", "Sesuai");
  await page.getByRole("button", { name: "Simpan Penilaian Awal" }).click();
  await expect(page.locator("p", { hasText: "Bukti memadai." })).toBeVisible();
  await expect(page.getByText("Penetapan Status Akhir")).toHaveCount(0);

  // 6. Ketua: TDTL without a reason is refused, then Sesuai.
  await login(page, "ketua@demo.test");
  await page.goto(recUrl!);
  await pick(page, "#status", "Tidak Dapat Ditindaklanjuti");
  await page.getByRole("button", { name: "Tetapkan Status" }).click();
  await expect(page.getByText("wajib disertai alasan")).toBeVisible();
  await pick(page, "#status", "Sesuai");
  await page.getByRole("button", { name: "Tetapkan Status" }).click();
  await expect(page.getByText("Status rekomendasi ditetapkan.")).toBeVisible();

  // 7. Every step is in the audit trail.
  await page.goto(findingUrl);
  await page.getByRole("tab", { name: "Riwayat" }).click();
  for (const action of ["CREATE", "SUBMIT", "APPROVE", "STATUS_CHANGE", "FINAL_STATUS"])
    await expect(page.getByText(action, { exact: true }).first()).toBeVisible();
  await page.goto(recUrl!);
  await page.getByRole("tab", { name: "Riwayat" }).click();
  await expect(page.getByText("ASSESS", { exact: true })).toBeVisible();
});
