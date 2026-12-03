import {
  hasConflict,
  hasAnyConflict,
  getConflictingSubjectIds,
  generateValidSchedules,
} from './scheduleUtils';
import { subjects } from '../data/subjects';

// Materia mínima para las pruebas: solo lo que usa la lógica de choques.
const materia = (id, days, start, end, extra = {}) => ({
  id,
  name: id,
  semester: 1,
  days,
  schedule: { start, end },
  ...extra,
});

describe('hasConflict', () => {
  test('choca si comparten día y los horarios se superponen', () => {
    const a = materia('a', ['L', 'X'], '18:00', '19:45');
    const b = materia('b', ['X'], '19:00', '20:30');
    expect(hasConflict(a, b)).toBe(true);
  });

  test('no choca si una termina justo cuando empieza la otra', () => {
    const a = materia('a', ['L'], '18:00', '19:45');
    const b = materia('b', ['L'], '19:45', '21:30');
    expect(hasConflict(a, b)).toBe(false);
  });

  test('no choca si no comparten ningún día', () => {
    const a = materia('a', ['L', 'X'], '18:00', '19:45');
    const b = materia('b', ['M', 'J'], '18:00', '19:45');
    expect(hasConflict(a, b)).toBe(false);
  });

  test('una materia sin horario no choca con nada', () => {
    const a = materia('a', ['L'], '18:00', '19:45');
    const b = { id: 'b', semester: 1, days: ['L'] };
    expect(hasConflict(a, b)).toBe(false);
  });

  test('usa el segundo horario en el último día de la materia', () => {
    // Como Administración I: lunes de 18:00 a 19:45 y miércoles de 20:00 a 21:45.
    const admin = materia('admin', ['L', 'X'], '18:00', '19:45', {
      schedule2: { start: '20:00', end: '21:45' },
    });
    expect(hasConflict(admin, materia('b', ['X'], '18:00', '19:45'))).toBe(false);
    expect(hasConflict(admin, materia('c', ['X'], '20:30', '21:00'))).toBe(true);
    expect(hasConflict(admin, materia('d', ['L'], '19:00', '20:00'))).toBe(true);
  });
});

describe('generateValidSchedules', () => {
  const a = materia('a', ['L'], '18:00', '19:45');
  const b = materia('b', ['L'], '19:00', '20:30'); // choca con a
  const c = materia('c', ['M'], '18:00', '19:45');

  test('sin materias no hay combinaciones', () => {
    expect(generateValidSchedules([])).toEqual([]);
  });

  test('genera todas las combinaciones sin choques, las más completas primero', () => {
    const combinaciones = generateValidSchedules([a, b, c]);
    const ids = combinaciones.map((combo) => combo.map((m) => m.id).sort().join('+'));

    expect(ids).toHaveLength(5);
    expect(ids).toEqual(expect.arrayContaining(['a', 'b', 'c', 'a+c', 'b+c']));
    expect(ids).not.toContain('a+b');
    expect(combinaciones[0]).toHaveLength(2);
    combinaciones.forEach((combo) => expect(hasAnyConflict(combo)).toBe(false));
  });

  test('no mezcla materias de distintos semestres', () => {
    expect(generateValidSchedules([a, { ...c, semester: 2 }])).toEqual([]);
  });
});

test('getConflictingSubjectIds devuelve solo las materias que chocan', () => {
  const a = materia('a', ['L'], '18:00', '19:45');
  const b = materia('b', ['L'], '19:00', '20:30');
  const c = materia('c', ['M'], '18:00', '19:45');
  expect([...getConflictingSubjectIds([a, b, c])].sort()).toEqual(['a', 'b']);
});

describe('datos de las materias', () => {
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/;
  const minutos = (texto) => {
    const [h, m] = texto.split(':').map(Number);
    return h * 60 + m;
  };

  test.each(subjects.filter((s) => s.schedule).map((s) => [s.id, s]))(
    '%s tiene horarios válidos (HH:MM y el inicio antes del fin)',
    (_id, s) => {
      [s.schedule, s.schedule2].filter(Boolean).forEach(({ start, end }) => {
        expect(start).toMatch(hora);
        expect(end).toMatch(hora);
        expect(minutos(start)).toBeLessThan(minutos(end));
      });
    },
  );

  test('los ids de las materias no se repiten', () => {
    const ids = subjects.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
