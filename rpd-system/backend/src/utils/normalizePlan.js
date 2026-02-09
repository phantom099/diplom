function isDisciplineIndex(value) {
  return (
    typeof value === 'string' &&
    /^[А-ЯA-Z]{1,3}\d*(\.\d+)+/.test(value)
  );
}

function normalizePlan(rows) {
  const disciplines = [];

  for (const row of rows) {
    if (!Array.isArray(row)) continue;

    const index = row[0];
    const name = row[1];

    // строгая проверка строки дисциплины
    if (!isDisciplineIndex(index)) continue;
    if (typeof name !== 'string' || name.length < 3) continue;
    if (name.includes('часть')) continue;

    // Часы (по известным колонкам)
    const totalHours = Number(row[39]) || 0;
    const lectures = Number(row[41]) || 0;
    const practice = Number(row[43]) || 0;
    const labs = Number(row[45]) || 0;

    // часы по семестрам (последние 8 колонок)
    const semesters = {
      s1: Number(row[48]) || 0,
      s2: Number(row[49]) || 0,
      s3: Number(row[50]) || 0,
      s4: Number(row[51]) || 0,
      s5: Number(row[52]) || 0,
      s6: Number(row[53]) || 0,
      s7: Number(row[54]) || 0,
      s8: Number(row[55]) || 0
    };

    disciplines.push({
      index,
      name: name.trim(),
      hours: {
        total: totalHours,
        lectures,
        practice,
        labs
      },
      semesters
    });
  }

  return disciplines;
}

module.exports = normalizePlan;
