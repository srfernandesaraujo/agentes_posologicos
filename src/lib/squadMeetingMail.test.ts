import { describe, expect, it } from "vitest";
import {
  isPlaceholderEmail, parseEmails, validateCandidate, MAIL_DAILY_GLOBAL_CAP, MAIL_DAILY_USER_CAP, actionRecipients, buildEventEmail, buildIcs, buildResendBody, checkMailQuota, foldIcsLine, formatFrom,
  recipientCountOf, safeDisplayName, toBase64Utf8, type EventPayload,
} from "../../supabase/functions/_shared/squadMeetingActions";

const EVENT: EventPayload = {
  type: "evento", title: "Alinhamento, parte 1; revisão", start: "2026-12-03T14:00", durationMin: 60, attendees: ["ana@exemplo.com"], description: "Pauta:\nitem 1",
};

describe("remetente e destinatários", () => {
  it("limpa o nome do anfitrião e monta o From", () => {
    expect(safeDisplayName('Sérgio "<x>" Araújo\r\nBcc: a@b.com')).toBe("Sérgio x Araújo Bcc a b.com");
    expect(formatFrom("Sérgio Araújo")).toBe("Sérgio Araújo via Posologia <noreply@agentes-ai.posologia.app>");
    expect(formatFrom("")).toBe("Posologia <noreply@agentes-ai.posologia.app>");
  });
  it("no evento o anfitrião também recebe; sem duplicar", () => {
    expect(actionRecipients(EVENT, "Host@Exemplo.com")).toEqual(["ana@exemplo.com", "host@exemplo.com"]);
    expect(actionRecipients({ ...EVENT, attendees: ["host@exemplo.com"] }, "host@exemplo.com")).toEqual(["host@exemplo.com"]);
    expect(actionRecipients({ type: "email", to: ["a@b.com", "c@d.com"], subject: "x", body: "y" }, "h@h.com")).toEqual(["a@b.com", "c@d.com"]);
  });
  it("contagem de e-mails por ação registrada", () => {
    expect(recipientCountOf("email", { to: ["a@b.com", "c@d.com"] })).toBe(2);
    expect(recipientCountOf("aviso_convite", { to: ["a@b.com"] })).toBe(1);
    expect(recipientCountOf("evento", { attendees: ["a@b.com", "c@d.com"] })).toBe(3);
    expect(recipientCountOf("evento", {})).toBe(1);
  });
});

describe("limite diário", () => {
  it("passa dentro dos tetos e barra além deles", () => {
    expect(checkMailQuota({ userUsed: 0, globalUsed: 0, needed: 5 }).ok).toBe(true);
    expect(checkMailQuota({ userUsed: MAIL_DAILY_USER_CAP - 2, globalUsed: 0, needed: 2 }).ok).toBe(true);
    const u = checkMailQuota({ userUsed: MAIL_DAILY_USER_CAP - 1, globalUsed: 0, needed: 2 });
    expect(u.ok).toBe(false);
    expect((u as { reason: string }).reason).toContain("por dia");
    const g = checkMailQuota({ userUsed: 0, globalUsed: MAIL_DAILY_GLOBAL_CAP - 1, needed: 2 });
    expect(g.ok).toBe(false);
    expect((g as { reason: string }).reason).toContain("sistema");
  });
});

describe(".ics e e-mail do evento", () => {
  const ics = buildIcs(EVENT, { uid: "abc", hostName: "Sérgio", meetingTitle: "Reunião X", nowMs: Date.parse("2026-11-22T15:00:00Z") });
  it("converte 14:00 de Brasília para 17:00Z e fecha em 18:00Z", () => {
    expect(ics).toContain("DTSTART:20261203T170000Z");
    expect(ics).toContain("DTEND:20261203T180000Z");
    expect(ics).toContain("DTSTAMP:20261122T150000Z");
    expect(ics).toContain("METHOD:PUBLISH");
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });
  it("escapa vírgula, ponto e vírgula e quebra de linha", () => {
    expect(ics).toContain("SUMMARY:Alinhamento\\, parte 1\\; revisão");
    expect(ics).toContain("Pauta:\\nitem 1");
  });
  it("nenhuma linha passa de 75 bytes e a dobra não parte caractere", () => {
    const long = foldIcsLine("DESCRIPTION:" + "ação ".repeat(60));
    for (const l of long.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(long.replace(/\r\n /g, "")).toBe("DESCRIPTION:" + "ação ".repeat(60));
  });
  it("e-mail do evento traz data, duração e menciona o anexo", () => {
    const m = buildEventEmail(EVENT, "Sérgio", "Reunião X");
    expect(m.subject).toBe("Convite: Alinhamento, parte 1; revisão");
    expect(m.body).toContain("03/12/2026 às 14:00");
    expect(m.body).toContain("60 minutos");
    expect(m.body).toContain("evento.ics");
  });
});

describe("corpo da chamada ao Resend", () => {
  const base = { hostName: "Sérgio", hostEmail: "host@exemplo.com", to: ["a@b.com"], subject: "Oi", text: "corpo" };
  it("usa From do sistema, Reply-To do anfitrião e anexo só quando há .ics", () => {
    const b = buildResendBody(base) as any;
    expect(b.from).toBe("Sérgio via Posologia <noreply@agentes-ai.posologia.app>");
    expect(b.reply_to).toBe("host@exemplo.com");
    expect(b.attachments).toBeUndefined();
    const c = buildResendBody({ ...base, icsBase64: toBase64Utf8("BEGIN:VCALENDAR") }) as any;
    expect(c.attachments[0].filename).toBe("evento.ics");
    expect(atob(c.attachments[0].content)).toBe("BEGIN:VCALENDAR");
  });
  it("recusa cabeçalho com quebra de linha ou endereço inválido", () => {
    expect(() => buildResendBody({ ...base, subject: "Oi\r\nBcc: x@y.com" })).toThrow();
    expect(() => buildResendBody({ ...base, to: ["a@b.com\nx@y.com"] })).toThrow();
    expect(() => buildResendBody({ ...base, hostEmail: "invalido" })).toThrow();
  });
});

describe("endereços de exemplo e atalho \"eu\"", () => {
  it("reconhece endereços de exemplo e deixa passar os reais", () => {
    for (const e of ["dono@exemplo.com", "pessoa@example.com", "x@example.org", "a@teste.com.br", "a@site.test", "a@localhost"]) expect(isPlaceholderEmail(e)).toBe(true);
    for (const e of ["ana@clinica.com.br", "sergio@gmail.com", "a@exemploclinica.com.br"]) expect(isPlaceholderEmail(e)).toBe(false);
  });
  it("recusa endereço de exemplo com mensagem clara", () => {
    const r = parseEmails("dono@exemplo.com");
    expect(r.ok).toBe(false);
    expect((r as { reason: string }).reason).toContain("endereço de exemplo");
  });
  it("\"eu\", \"me\", \"dono\" viram o e-mail do anfitrião; sem e-mail dele continua inválido", () => {
    expect(parseEmails("eu", 5, "host@gmail.com")).toEqual({ ok: true, list: ["host@gmail.com"] });
    expect(parseEmails("Dono, ana@clinica.com.br", 5, "host@gmail.com")).toEqual({ ok: true, list: ["host@gmail.com", "ana@clinica.com.br"] });
    expect(parseEmails("eu").ok).toBe(false);
  });
  it("proposta com \"para: eu\" é validada com o e-mail do anfitrião; com exemplo.com é barrada", () => {
    const base = { type: "email", subject: "Resumo", body: "texto" };
    const ok = validateCandidate({ ...base, to: "eu" }, Date.now(), "host@gmail.com");
    expect(ok.ok && ok.payload.type === "email" && ok.payload.to).toEqual(["host@gmail.com"]);
    expect(validateCandidate({ ...base, to: "dono@exemplo.com" }, Date.now(), "host@gmail.com").ok).toBe(false);
  });
});
