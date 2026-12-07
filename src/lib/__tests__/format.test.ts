import { describe, expect, it } from "vitest";
import { addDaysIso, brl, firstName, fmtIsoDate, isValidCpf, isValidMobile, localToUtcIso, maskPhone, parseBrDate, parseBrl, toE164, weekdayOfIso } from "../format";

describe("dinheiro", () => {
  it("formata centavos em R$", () => expect(brl(12990).replace(/\s/g, " ")).toBe("R$ 129,90"));
  it("lê valores digitados", () => {
    expect(parseBrl("129,90")).toBe(12990);
    expect(parseBrl("1.234,5")).toBe(123450);
    expect(parseBrl("R$ 80")).toBe(8000);
  });
});

describe("datas (America/Sao_Paulo)", () => {
  it("dd/mm/aaaa", () => expect(fmtIsoDate("2026-12-25")).toBe("25/12/2026"));
  it("converte data digitada", () => {
    expect(parseBrDate("25/12/1990")).toBe("1990-12-25");
    expect(parseBrDate("31/02/1990")).toBeNull();
  });
  it("horário local → UTC", () => expect(localToUtcIso("2026-12-07", "09:00")).toBe(new Date("2026-12-07T12:00:00Z").toISOString()));
  it("soma dias e dia da semana", () => {
    expect(addDaysIso("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekdayOfIso("2026-12-07")).toBe(1); // segunda-feira
  });
});

describe("telefone e CPF", () => {
  it("máscara e E.164", () => {
    expect(maskPhone("41991467139")).toBe("(41) 99146-7139");
    expect(toE164("(41) 99146-7139")).toBe("+5541991467139");
    expect(isValidMobile("(41) 99146-7139")).toBe(true);
    expect(isValidMobile("(41) 3333-4444")).toBe(false);
  });
  it("valida CPF", () => {
    expect(isValidCpf("529.982.247-25")).toBe(true);
    expect(isValidCpf("111.111.111-11")).toBe(false);
  });
  it("primeiro nome", () => expect(firstName("Ana Paula Souza")).toBe("Ana"));
});
