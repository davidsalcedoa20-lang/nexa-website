export const PERSONAL_SECTIONS = [
    ['dashboard', 'Mi resumen'], ['accounts', 'Mis cuentas'], ['debts', 'Mis deudas'],
    ['transactions', 'Movimientos'], ['calendar', 'Calendario'], ['goals', 'Mis metas'],
    ['reports', 'Presupuesto y reportes'], ['simulator', 'Simular abono'], ['audit', 'Historial de cambios']
];
export const ACCOUNT_TYPES = { bank: 'Banco', wallet: 'Billetera digital', cash: 'Efectivo', savings: 'Ahorros', credit_card: 'Tarjeta de crédito' };
export const MOVEMENT_TYPES = { income: 'Ingreso', expense: 'Gasto', transfer: 'Transferencia', adjustment: 'Ajuste de saldo', debt_payment: 'Pago de deuda' };
export const STATUS_NAMES = { confirmed: 'Confirmado', planned: 'Programado', reversed: 'Anulado' };
export const CATEGORIES = ['General', 'Alimentación', 'Vivienda', 'Transporte', 'Salud', 'Educación', 'Servicios', 'Ocio', 'Deudas', 'Ingresos'];

export function today() { return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date()); }
export function daysUntil(date, from = today()) { return Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000); }
export function readableDate(value) {
    if (!value) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota' }).format(new Date(value.length === 10 ? `${value}T12:00:00Z` : value));
}
export function dueEvents(snapshot, from = today()) {
    const events = (snapshot.reminders || []).filter(item => !item.completed).map(item => ({ ...item, type: 'reminder' }));
    for (const debt of snapshot.debts || []) {
        if (Number(debt.remaining_balance) <= 0) continue;
        if (debt.due_date) events.push({ id: debt.id, due_date: debt.due_date, title: `Pago: ${debt.name}`, type: 'debt', amount: debt.minimum_payment });
        if (debt.cutoff_day) {
            const [year, month] = from.split('-').map(Number);
            let date = new Date(Date.UTC(year, month - 1, Math.min(debt.cutoff_day, new Date(Date.UTC(year, month, 0)).getUTCDate()), 12));
            if (date.toISOString().slice(0, 10) < from) date = new Date(Date.UTC(year, month, Math.min(debt.cutoff_day, new Date(Date.UTC(year, month + 1, 0)).getUTCDate()), 12));
            events.push({ id: `${debt.id}-cutoff`, due_date: date.toISOString().slice(0, 10), title: `Corte: ${debt.name}`, type: 'cutoff' });
        }
    }
    for (const movement of snapshot.planned || []) events.push({ id: movement.id, due_date: movement.operation_date, title: movement.concept, type: 'planned', amount: movement.amount });
    return events.sort((a, b) => a.due_date.localeCompare(b.due_date));
}

// This estimate concerns one debt chosen by the user and never reserves money.
export function estimateDebt({ balance, annualRate = 0, monthlyPayment, extraPayment = 0 }) {
    let remaining = Math.round((Number(balance) - Number(extraPayment)) * 100);
    const payment = Math.round(Number(monthlyPayment) * 100);
    if (![remaining, payment, Number(annualRate), Number(extraPayment)].every(Number.isFinite) || payment <= 0 || Number(extraPayment) < 0 || Number(extraPayment) > Number(balance) || Number(annualRate) < 0 || Number(annualRate) > 1000) return { error: 'Revisa el abono y los valores ingresados.' };
    if (remaining <= 0) return { months: 0, interest: 0, total: 0 };
    const rate = Math.pow(1 + Number(annualRate) / 100, 1 / 12) - 1;
    let interest = 0, total = 0;
    for (let month = 1; month <= 600; month++) {
        const currentInterest = Math.round(remaining * rate);
        if (currentInterest >= payment) return { error: 'Con este abono el saldo no baja bajo los supuestos de la simulación.' };
        interest += currentInterest;
        const paid = Math.min(payment, remaining + currentInterest);
        remaining += currentInterest - paid; total += paid;
        if (remaining <= 0) return { months: month, interest: interest / 100, total: total / 100 };
    }
    return { error: 'El plazo estimado supera 50 años. Prueba otro abono.' };
}

export function toCSV(rows) {
    return '\uFEFF' + rows.map(row => row.map(value => {
        let text = String(value ?? '');
        if (typeof value !== 'number' && /^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
        return `"${text.replaceAll('"', '""')}"`;
    }).join(',')).join('\r\n');
}
export function calendarFile(events, bookId) {
    const escape = value => String(value).replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll(',', '\\,').replaceAll(';', '\\;').replaceAll('\r', '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NEXA//Finanzas personales//ES', 'CALSCALE:GREGORIAN'];
    for (const event of events) lines.push('BEGIN:VEVENT', `UID:${escape(bookId)}-${escape(event.id)}@nexaorigin.com`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${event.due_date.replaceAll('-', '')}`, `SUMMARY:${escape(event.title)}`, 'END:VEVENT');
    lines.push('END:VCALENDAR');
    const encoder = new TextEncoder();
    return lines.map(line => {
        let folded = '', column = 0;
        for (const character of line) {
            const size = encoder.encode(character).length;
            if (column + size > 75) { folded += '\r\n '; column = 1; }
            folded += character; column += size;
        }
        return folded;
    }).join('\r\n') + '\r\n';
}
