// Grade de um mês para calendário (semanas começando no domingo).
export interface DiaGrade {
  iso: string; // YYYY-MM-DD no fuso local
  dia: number;
  doMes: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");
export const isoLocal = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function gradeDoMes(ano: number, mes: number): DiaGrade[] {
  const primeiro = new Date(ano, mes, 1);
  const inicio = new Date(ano, mes, 1 - primeiro.getDay());
  const ultimo = new Date(ano, mes + 1, 0);
  const totalCelulas = Math.ceil((primeiro.getDay() + ultimo.getDate()) / 7) * 7;
  const dias: DiaGrade[] = [];
  for (let i = 0; i < totalCelulas; i++) {
    const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
    dias.push({ iso: isoLocal(d), dia: d.getDate(), doMes: d.getMonth() === mes });
  }
  return dias;
}
