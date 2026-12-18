import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assignmentScope, isOverdue } from "@/lib/permissions";
import { fmtDate, fmtDateTime, label } from "@/lib/format";

const s = StyleSheet.create({
  page: { padding: 32, fontSize: 9, fontFamily: "Helvetica" },
  h1: { fontSize: 14, fontFamily: "Helvetica-Bold", marginBottom: 4 },
  muted: { color: "#555", marginBottom: 2 },
  summary: { flexDirection: "row", gap: 16, marginVertical: 10 },
  finding: { fontFamily: "Helvetica-Bold", marginTop: 10, marginBottom: 4 },
  row: { flexDirection: "row", borderBottom: "0.5pt solid #ccc", paddingVertical: 3 },
  head: { flexDirection: "row", borderBottom: "1pt solid #000", paddingVertical: 3, fontFamily: "Helvetica-Bold" },
  c1: { width: "46%", paddingRight: 4 },
  c2: { width: "18%", paddingRight: 4 },
  c3: { width: "12%" },
  c4: { width: "24%" },
  footer: { position: "absolute", bottom: 20, left: 32, right: 32, fontSize: 7, color: "#777" },
});

export async function GET(_: Request, ctx: RouteContext<"/api/laporan/[id]/pdf">) {
  const session = await auth();
  const dbUser = session?.user ? await prisma.user.findUnique({ where: { id: session.user.id } }) : null;
  if (!dbUser?.isActive || !["ADMIN", "KETUA_TIM", "PIMPINAN"].includes(dbUser.role))
    return new Response("Forbidden", { status: 403 });

  const { id } = await ctx.params;
  const a = await prisma.assignment.findFirst({
    where: { id, ...assignmentScope({ id: dbUser.id, role: dbUser.role, unitId: dbUser.unitId }) },
    include: {
      unit: true,
      findings: {
        where: { status: "DISETUJUI" },
        orderBy: { number: "asc" },
        include: { recommendations: { orderBy: { createdAt: "asc" } } },
      },
    },
  });
  if (!a) return new Response("Not found", { status: 404 });

  const recs = a.findings.flatMap((f) => f.recommendations);
  const done = recs.filter((r) => r.status === "SESUAI").length;
  const late = recs.filter((r) => isOverdue(r)).length;

  const pdf = await renderToBuffer(
    <Document title={`Rekap Tindak Lanjut ${a.number}`}>
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Rekapitulasi Tindak Lanjut Rekomendasi</Text>
        <Text style={s.muted}>{a.number} · {a.title}</Text>
        <Text style={s.muted}>{a.unit.name} · {label(a.type)} · {a.period} · {fmtDate(a.startDate)} – {fmtDate(a.endDate)}</Text>
        <View style={s.summary}>
          <Text>Temuan: {a.findings.length}</Text>
          <Text>Rekomendasi: {recs.length}</Text>
          <Text>Sesuai: {done}</Text>
          <Text>Lewat tenggat: {late}</Text>
          <Text>Selesai: {recs.length ? Math.round((done / recs.length) * 100) : 0}%</Text>
        </View>
        {a.findings.map((f) => (
          <View key={f.id} wrap={false}>
            <Text style={s.finding}>{f.number} · {f.title} (Risiko {label(f.risk)})</Text>
            <View style={s.head}>
              <Text style={s.c1}>Rekomendasi</Text>
              <Text style={s.c2}>Penanggung Jawab</Text>
              <Text style={s.c3}>Tenggat</Text>
              <Text style={s.c4}>Status</Text>
            </View>
            {f.recommendations.map((r) => (
              <View key={r.id} style={s.row}>
                <Text style={s.c1}>{r.text}</Text>
                <Text style={s.c2}>{r.pic}</Text>
                <Text style={s.c3}>{fmtDate(r.dueDate)}</Text>
                <Text style={s.c4}>{label(r.status)}{isOverdue(r) ? " · Lewat Tenggat" : ""}</Text>
              </View>
            ))}
          </View>
        ))}
        <Text style={s.footer} fixed>
          Dicetak {fmtDateTime(new Date())} WIB oleh {dbUser.name} · Data fiktif untuk keperluan portofolio
        </Text>
      </Page>
    </Document>,
  );

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="rekap-${a.number}.pdf"`,
    },
  });
}
