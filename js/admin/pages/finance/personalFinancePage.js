import { supabase } from '../../../services/supabaseClient.js';
import { personalSnapshot, personalRows, personalSave, uploadPersonalReceipt, openPersonalReceipt } from '../../../services/personalFinanceService.js';
import { escapeHtml as esc } from '../../../components/projectUi.js';
import { PERSONAL_SECTIONS, ACCOUNT_TYPES, MOVEMENT_TYPES, STATUS_NAMES, CATEGORIES, today, readableDate, daysUntil, dueEvents, estimateDebt, toCSV, calendarFile } from '../../../components/finance/personalFinanceModel.js';

export async function mountPersonalFinance(root, bookId) {
    root.classList.add('pfin');
    let snapshot, userId, page = 0, records = { rows: [], count: 0 }, accountFilter = '', busy = false, returnFocus;
    let active = new URLSearchParams(location.search).get('s') || 'dashboard';
    if (!PERSONAL_SECTIONS.some(([id]) => id === active)) active = 'dashboard';
    let month = today().slice(0, 7);
    let status = '';
    const owned = () => snapshot.book.admin_id === userId;
    const money = value => new Intl.NumberFormat('es-CO', { style: 'currency', currency: snapshot.book.currency, maximumFractionDigits: 2 }).format(Number(value || 0));
    const button = (action, label, id = '', kind = '') => `<button type="button" data-pf="${action}"${id ? ` data-id="${esc(id)}"` : ''} class="${kind}">${label}</button>`;
    const empty = text => `<div class="pfin-empty">${esc(text)}</div>`;
    const notice = text => `<div class="pfin-notice">${esc(text)}</div>`;
    const option = (value, label, selected) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`;
    const field = (name, label, { type = 'text', value = '', required = false, min, max, help = '', options, full = false, accept = '', step = '0.01' } = {}) => `<div class="pfin-field${full ? ' pfin-full' : ''}"><label for="pf-${name}">${esc(label)}</label>${options
        ? `<select id="pf-${name}" name="${name}"${required ? ' required' : ''}>${options}</select>`
        : type === 'textarea' ? `<textarea id="pf-${name}" name="${name}" maxlength="1000"${required ? ' required' : ''}>${esc(value)}</textarea>`
        : `<input id="pf-${name}" name="${name}" type="${type}"${type !== 'file' ? ` value="${esc(String(value))}"` : ''}${required ? ' required' : ''}${type === 'number' ? ` step="${step}"` : ''}${min !== undefined ? ` min="${min}"` : ''}${max !== undefined ? ` max="${max}"` : ''}${accept ? ` accept="${accept}"` : ''}${type === 'text' ? ' maxlength="100"' : ''}>`}${help ? `<small>${esc(help)}</small>` : ''}</div>`;
    const amountField = (name, label, value = '', min = .01, help = '') => field(name, label, { type: 'number', value, min, required: true, help });
    const accountOptions = selected => snapshot.accounts.filter(account => account.account_type !== 'credit_card').map(account => option(account.id, `${account.name} · ${money(account.balance)}`, selected)).join('');
    const dateField = (value = today()) => field('operation_date', 'Fecha del movimiento', { type: 'date', value, required: true });
    const receiptField = () => field('receipt', 'Comprobante (opcional)', { type: 'file', accept: 'image/jpeg,image/png,image/webp,application/pdf', help: 'Imagen o PDF, máximo 10 MB.', full: true });
    const accountName = id => snapshot.accounts.find(account => account.id === id)?.name || 'Cuenta';
    const debtName = id => snapshot.debts.find(debt => debt.id === id)?.name || 'Deuda';

    async function refresh() {
        snapshot = await personalSnapshot(bookId);
        if (active === 'transactions') records = await personalRows(bookId, 'transactions', page, accountFilter ? { account_id: accountFilter } : {});
        if (active === 'audit') records = await personalRows(bookId, 'audit', page);
    }
    async function reload(message = '') {
        try { await refresh(); status = message; render(); }
        catch (error) { root.innerHTML = `<div class="pfin-error" role="alert">${esc(error.message)}</div><a class="pfin-button" href="contabilidad.html">Volver a Mis Finanzas</a>`; }
    }
    function overview() {
        const events = dueEvents(snapshot).slice(0, 5);
        return `<section class="pfin-hero" aria-label="Tu dinero actual"><span>Total de dinero en tus cuentas · ${esc(snapshot.book.currency)}</span><strong data-pf-total>${money(snapshot.total_money)}</strong><p>La suma real de tus cuentas de dinero. Tú decides cómo distribuirla. No descontamos deudas futuras, apartamos dinero ni sumamos cupos de crédito.</p></section>
            <div class="pfin-summary"><article class="pfin-card"><small>Deuda pendiente</small><strong>${money(snapshot.total_debt)}</strong><p>Separada del dinero que tienes.</p></article><article class="pfin-card"><small>Cuentas de dinero</small><strong>${snapshot.accounts.filter(account => account.account_type !== 'credit_card').length}</strong><p>Bancos, billeteras, efectivo y ahorros.</p></article><article class="pfin-card"><small>Movimientos programados</small><strong>${snapshot.planned?.length || 0}</strong><p>No cambian tus saldos hasta confirmarlos.</p></article></div>
            <div class="pfin-grid"><article class="pfin-card"><h2>Tu dinero, por cuenta</h2>${snapshot.accounts.filter(account => account.account_type !== 'credit_card').map(account => `<div class="pfin-event"><div><strong>${esc(account.name)}</strong><small>${esc(ACCOUNT_TYPES[account.account_type])}</small></div><b>${money(account.balance)}</b></div>`).join('') || empty('Agrega tu primera cuenta para conocer tu total.')}${button('section', 'Ver mis cuentas', 'accounts', 'pfin-link')}</article><article class="pfin-card"><h2>Próximas fechas</h2>${events.map(eventRow).join('') || empty('No tienes fechas pendientes.')}${button('section', 'Abrir calendario', 'calendar', 'pfin-link')}</article></div>`;
    }
    function accountsView() {
        return `<div class="pfin-section-head"><h2>Mis cuentas</h2>${owned() ? button('account', '+ Agregar cuenta', '', 'pfin-primary') : ''}</div>${notice(`Todas las cuentas usan ${snapshot.book.currency}, la moneda de esta contabilidad. Los cupos de tarjetas se muestran aparte y no son dinero disponible.`)}<div class="pfin-grid">${snapshot.accounts.map(account => `<article class="pfin-card"><div class="pfin-card-head"><h3>${esc(account.name)}</h3><span class="pfin-chip">${esc(ACCOUNT_TYPES[account.account_type])}</span></div><p>${esc(account.institution || '')}</p><small>${account.account_type === 'credit_card' ? 'Cupo registrado · no se suma al total' : 'Saldo actual'}</small><strong class="${Number(account.balance) < 0 ? 'pfin-negative' : ''}">${money(account.account_type === 'credit_card' ? account.credit_limit : account.balance)}</strong>${account.account_type !== 'credit_card' ? `<div class="pfin-actions">${button('account-history', 'Movimientos', account.id, 'pfin-link')}${owned() ? button('adjustment', 'Corregir saldo con registro', account.id, 'pfin-link') : ''}</div>` : '<p>Registra el saldo que debes en Mis deudas.</p>'}${owned() ? button('account-details', 'Editar datos de la cuenta', account.id, 'pfin-link') : ''}</article>`).join('')}</div>${!snapshot.accounts.length ? empty('Agrega tus cuentas y sus saldos actuales. Después registra cada movimiento para mantenerlos al día.') : ''}`;
    }
    function debtCard(debt) {
        const remaining = Number(debt.remaining_balance), paid = Number(debt.principal_paid);
        const capital = Number(debt.remaining_principal);
        const progress = capital + paid > 0 ? Math.min(100, Math.max(0, paid / (capital + paid) * 100)) : 100;
        return `<article class="pfin-card"><div class="pfin-card-head"><div><h3>${esc(debt.name)}</h3><small>${esc(debt.creditor || 'Sin acreedor registrado')}</small></div><span class="pfin-chip">${remaining <= 0 ? 'Pagada' : debt.due_date && daysUntil(debt.due_date) < 0 ? 'Fecha vencida' : 'Activa'}</span></div><p>Saldo pendiente registrado</p><strong>${money(remaining)}</strong><p>Capital: ${money(debt.remaining_principal)} · Intereses: ${money(debt.remaining_interest)} · Cargos: ${money(debt.remaining_fees)}</p><div class="pfin-progress"><i style="width:${progress}%"></i></div><p>Capital abonado: ${money(paid)} · ${Math.round(progress)}%</p><small>Próximo vencimiento: ${esc(readableDate(debt.due_date))}${Number(debt.minimum_payment) > 0 ? `<br>Mínimo registrado: ${money(debt.minimum_payment)}` : ''}${debt.annual_rate !== null ? `<br>Tasa de referencia: ${esc(String(debt.annual_rate))}% E.A.` : ''}</small><p>${esc(debt.notes || '')}</p><div class="pfin-actions">${owned() && remaining > 0 ? button('payment', 'Registrar abono', debt.id, 'pfin-primary') : ''}${button('debt-history', 'Historial de abonos', debt.id)}${owned() ? button('debt-details', 'Fechas y detalles', debt.id, 'pfin-link') + button('debt-adjustment', 'Cargo o ajuste', debt.id, 'pfin-link') : ''}</div></article>`;
    }
    function debtsView() {
        return `<div class="pfin-section-head"><h2>Mis deudas · ${money(snapshot.total_debt)}</h2>${owned() ? button('debt', '+ Agregar deuda', '', 'pfin-primary') : ''}</div>${notice('Registra abonos por cualquier valor. Indica cuánto va a capital, intereses y otros cargos según tu comprobante: cada componente actualiza su saldo. Los intereses no registrados antes se reconocen al confirmar el pago. Conserva las fechas y pagos mínimos exigidos por tu entidad.')}<div class="pfin-grid">${snapshot.debts.map(debtCard).join('')}</div>${!snapshot.debts.length ? empty('Agrega tus créditos, tarjetas, compras financiadas o deudas personales.') : ''}`;
    }
    function pagination() {
        return `<div class="pfin-actions">${button('previous', '← Anterior')}<small>Página ${page + 1} · ${records.count} registros</small>${button('next', 'Siguiente →')}</div>`;
    }
    function transactionView() {
        return `<div class="pfin-section-head"><h2>Movimientos</h2><div class="pfin-actions">${button('export', 'Exportar CSV')}${owned() ? button('transaction', '+ Registrar movimiento', '', 'pfin-primary') : ''}</div></div><label class="pfin-field"><span>Filtrar por cuenta</span><select id="pf-history-account"><option value="">Todas las cuentas</option>${snapshot.accounts.filter(account => account.account_type !== 'credit_card').map(account => option(account.id, account.name, accountFilter)).join('')}</select></label><div class="pfin-table-wrap"><table><thead><tr><th>Fecha</th><th>Concepto</th><th>Cuenta</th><th>Valor</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${records.rows.map(item => `<tr><td>${esc(readableDate(item.operation_date))}</td><td>${esc(item.concept)}<br><small>${esc(MOVEMENT_TYPES[item.kind])} · ${esc(item.category)}</small></td><td>${esc(accountName(item.account_id))}${item.to_account_id ? ` → ${esc(accountName(item.to_account_id))}` : ''}</td><td>${money(item.amount)}</td><td>${esc(STATUS_NAMES[item.status])}</td><td><div class="pfin-actions">${item.receipt_path ? button('receipt', 'Comprobante', item.id) : ''}${owned() && item.status === 'planned' ? button('confirm', 'Confirmar pago real', item.id) : ''}${owned() && item.status !== 'reversed' ? button('reverse', 'Anular', item.id, 'pfin-danger') : ''}</div></td></tr>`).join('') || '<tr><td colspan="6">Todavía no hay movimientos.</td></tr>'}</tbody></table></div>${notice('Para corregir un movimiento, anúlalo indicando el motivo y registra el correcto. El historial se conserva. Las transferencias no cuentan como ingreso ni gasto.')}${pagination()}`;
    }
    function eventRow(event) {
        const days = daysUntil(event.due_date);
        return `<div class="pfin-event"><div><strong>${esc(event.title)}</strong><small>${esc(readableDate(event.due_date))} · ${days < 0 ? `Hace ${Math.abs(days)} días` : days === 0 ? 'Hoy' : `En ${days} días`}${event.type === 'planned' ? ' · Programado, no descontado' : ''}</small></div><div class="pfin-actions">${event.type === 'debt' && owned() ? button('payment', 'Registrar abono', event.id) : ''}${event.type === 'planned' && owned() ? button('confirm', 'Confirmar que ocurrió', event.id) : ''}${event.type === 'reminder' && owned() ? button('reminder_done', 'Marcar cumplido', event.id) : ''}</div></div>`;
    }
    function calendarView() {
        const events = dueEvents(snapshot);
        return `<div class="pfin-section-head"><h2>Calendario de pagos</h2><div class="pfin-actions">${button('calendar-export', 'Llevar a mi calendario')}${owned() ? button('reminder', '+ Recordatorio', '', 'pfin-primary') : ''}</div></div>${notice('Los avisos de Nexa aparecen dentro del Hub. Puedes habilitar avisos de este navegador mientras la página esté abierta o descargar estas fechas para tu aplicación de calendario. Marcar un recordatorio cumplido no registra un pago ni cambia tu dinero.')}<article class="pfin-card">${events.map(eventRow).join('') || empty('No tienes recordatorios pendientes.')}</article>`;
    }
    function goalsView() {
        return `<div class="pfin-section-head"><h2>Mis metas</h2>${owned() ? button('goal', '+ Nueva meta', '', 'pfin-primary') : ''}</div>${notice('Las metas son un seguimiento que tú actualizas. No apartan ni descuentan dinero de tus cuentas.')}<div class="pfin-grid">${snapshot.goals.map(goal => `<article class="pfin-card"><h3>${esc(goal.name)}</h3><strong>${money(goal.saved_amount)}</strong><p>Meta: ${money(goal.target_amount)}</p><div class="pfin-progress"><i style="width:${Math.min(100, Number(goal.saved_amount) / Number(goal.target_amount) * 100)}%"></i></div><small>${goal.target_date ? `Fecha objetivo: ${esc(readableDate(goal.target_date))}` : 'Sin fecha objetivo'}</small><div class="pfin-actions">${owned() ? button('goal_progress', 'Actualizar avance', goal.id) : ''}</div></article>`).join('')}</div>${!snapshot.goals.length ? empty('Crea una meta de ahorro, emergencia o proyecto personal.') : ''}`;
    }
    function reportsView() {
        const current = snapshot.monthly.filter(item => item.month_key === month);
        const income = current.reduce((total, item) => total + Number(item.income), 0);
        const expense = current.reduce((total, item) => total + Number(item.expense), 0);
        const budgets = snapshot.budgets.filter(item => item.month_key === month);
        return `<div class="pfin-section-head"><h2>Presupuesto y reportes</h2>${field('report_month', 'Mes', { type: 'month', value: month })}</div><div class="pfin-summary"><article class="pfin-card"><small>Ingresos confirmados del mes</small><strong>${money(income)}</strong></article><article class="pfin-card"><small>Gastos y abonos confirmados</small><strong>${money(expense)}</strong></article><article class="pfin-card"><small>Resultado de movimientos del mes</small><strong>${money(income - expense)}</strong><p>El total real de tus cuentas está en Mi resumen.</p></article></div><div class="pfin-grid"><article class="pfin-card"><h2>Gastos por categoría</h2>${current.filter(item => Number(item.expense) > 0).map(item => `<div class="pfin-budget-row"><b>${esc(item.category)}</b><span>${money(item.expense)}</span><div class="pfin-progress"><i style="width:${Math.min(100, Number(item.expense) / Math.max(1, expense) * 100)}%"></i></div></div>`).join('') || empty('Sin gastos confirmados en este mes.')}</article><article class="pfin-card"><div class="pfin-card-head"><h2>Tus referencias de gasto</h2>${owned() ? button('budget', '+ Referencia') : ''}</div><p>Tú defines los valores. No reservan ni distribuyen tu dinero.</p>${budgets.map(item => { const spent = Number(current.find(row => row.category === item.category)?.expense || 0); return `<div class="pfin-budget-row"><b>${esc(item.category)}</b><span class="${spent > Number(item.amount) ? 'pfin-negative' : ''}">${money(spent)} / ${money(item.amount)}</span><div class="pfin-progress"><i style="width:${Math.min(100, spent / Math.max(1, Number(item.amount)) * 100)}%"></i></div></div>`; }).join('') || empty('Agrega referencias si quieres comparar tus gastos.')}</article></div>`;
    }
    function simulatorView() {
        const debts = snapshot.debts.filter(debt => Number(debt.remaining_principal) > 0);
        return `<div class="pfin-section-head"><h2>Simular un abono</h2></div>${notice('Elige una sola deuda y el abono que tú quieras evaluar. Esta simulación no registra pagos, distribuye tu dinero ni cambia tus cuentas.')}<article class="pfin-card">${debts.length ? `<form id="pf-simulator" class="pfin-form">${field('debt', 'Deuda que quieres evaluar', { options: debts.map(debt => option(debt.id, `${debt.name} · capital ${money(debt.remaining_principal)}`)).join('') })}${amountField('monthlyPayment', 'Abono mensual que tú propones')}${amountField('extraPayment', 'Abono adicional inicial', 0, 0)}<div class="pfin-field"><span>&nbsp;</span><button class="pfin-primary" type="submit">Calcular estimación</button></div><div id="pf-simulation-result" class="pfin-simulator-result" role="status">Usaremos la tasa E.A. registrada. Si no hay tasa, se indicará el supuesto de 0%. No incluye seguros, mora, comisiones ni cambios futuros de tasa.</div></form>` : empty('Agrega una deuda pendiente para hacer una simulación.')}</article>`;
    }
    function auditView() {
        const labels = { account: 'Cuenta creada', account_details: 'Datos de cuenta actualizados', debt: 'Deuda creada', transaction: 'Movimiento registrado', payment: 'Abono registrado', reverse: 'Movimiento anulado', confirm: 'Movimiento confirmado', debt_adjustment: 'Saldo de deuda ajustado', debt_details: 'Detalles de deuda actualizados', reminder: 'Recordatorio creado', reminder_done: 'Recordatorio cumplido', goal: 'Meta creada', goal_progress: 'Avance actualizado', budget: 'Referencia de gasto guardada' };
        return `<div class="pfin-section-head"><h2>Historial de cambios</h2></div>${notice('Aquí se conservan las operaciones y los motivos de las anulaciones. Los movimientos confirmados no se sobrescriben.')}<article class="pfin-card">${records.rows.map(item => `<div class="pfin-audit"><b>${esc(labels[item.action] || 'Operación registrada')}</b><p>${esc(readableDate(item.created_at))} · ${new Date(item.created_at).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: '2-digit', minute: '2-digit' })}</p>${item.details?.input?.reason ? `<p>Motivo: ${esc(item.details.input.reason)}</p>` : ''}${item.details?.input?.concept ? `<p>${esc(item.details.input.concept)}</p>` : ''}</div>`).join('') || empty('Aún no hay operaciones registradas.')}</article>${pagination()}`;
    }
    function render() {
        const views = { dashboard: overview, accounts: accountsView, debts: debtsView, transactions: transactionView, calendar: calendarView, goals: goalsView, reports: reportsView, simulator: simulatorView, audit: auditView };
        root.innerHTML = `<header class="pfin-head"><div><a class="pfin-eyebrow" href="contabilidad.html">← Mis Finanzas</a><h1>${esc(snapshot.book.name)}</h1><p>Contabilidad personal · ${snapshot.book.visibility === 'private' ? 'Privada, solo tú' : 'Pública para socios'}${owned() ? '' : ' · Solo lectura'}</p></div><div class="pfin-head-actions">${button('notifications', 'Activar avisos')}${owned() ? button('transaction', '+ Movimiento', '', 'pfin-primary') : ''}</div></header><nav class="pfin-nav" aria-label="Finanzas personales">${PERSONAL_SECTIONS.map(([id, label]) => `<button type="button" data-pf="section" data-id="${id}"${active === id ? ' aria-current="page"' : ''}>${label}</button>`).join('')}</nav><div class="pfin-status" role="status" aria-live="polite">${esc(status)}</div>${views[active]()}`;
        root.querySelector('[data-pf="previous"]')?.toggleAttribute('disabled', page === 0);
        root.querySelector('[data-pf="next"]')?.toggleAttribute('disabled', (page + 1) * 50 >= records.count);
        root.querySelector('#pf-history-account')?.addEventListener('change', event => { accountFilter = event.target.value; page = 0; reload(); });
        root.querySelector('#pf-report_month')?.addEventListener('change', event => { if (/^\d{4}-\d{2}$/.test(event.target.value)) { month = event.target.value; render(); } });
        root.querySelector('#pf-simulator')?.addEventListener('submit', event => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget));
            const debt = snapshot.debts.find(item => item.id === data.debt);
            const estimate = estimateDebt({ ...data, balance: debt.remaining_principal, annualRate: debt.annual_rate || 0 });
            const baseline = estimateDebt({ ...data, extraPayment: 0, balance: debt.remaining_principal, annualRate: debt.annual_rate || 0 });
            root.querySelector('#pf-simulation-result').textContent = estimate.error || `${estimate.months} meses estimados para el capital; intereses estimados: ${money(estimate.interest)}.${!baseline.error && Number(data.extraPayment) > 0 ? ` Diferencia frente a no hacer el abono adicional: ${baseline.months - estimate.months} meses.` : ''}${debt.annual_rate === null ? ' Sin tasa registrada: supuesto de 0%.' : ` Tasa constante de ${debt.annual_rate}% E.A.`} Es una estimación; consulta el saldo y las condiciones de tu entidad.`;
        });
    }

    function closeDialog() {
        root.querySelector('.pfin-backdrop')?.remove();
        returnFocus?.isConnected ? returnFocus.focus({ preventScroll: true }) : root.querySelector('[aria-current="page"]')?.focus({ preventScroll: true });
    }
    function dialog(title, contents, { action, values = {}, submit = 'Guardar', onSave, afterOpen } = {}) {
        closeDialog(); returnFocus = document.activeElement;
        const backdrop = document.createElement('div'); backdrop.className = 'pfin-backdrop';
        backdrop.innerHTML = `<section class="pfin-dialog" role="dialog" aria-modal="true" aria-labelledby="pf-dialog-title"><div class="pfin-dialog-head"><h2 id="pf-dialog-title">${esc(title)}</h2><button type="button" data-pf-close aria-label="Cerrar">×</button></div>${action || onSave ? `<form class="pfin-form" id="pf-dialog-form">${contents}<p class="pfin-error pfin-full" role="alert"></p><div class="pfin-dialog-footer pfin-full"><button type="button" data-pf-close>Cancelar</button><button type="submit" class="pfin-primary">${esc(submit)}</button></div></form>` : contents}</section>`;
        root.append(backdrop);
        backdrop.addEventListener('click', event => { if (!busy && (event.target === backdrop || event.target.closest('[data-pf-close]'))) closeDialog(); });
        backdrop.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !busy) { event.preventDefault(); closeDialog(); }
            if (event.key === 'Tab') {
                const elements = [...backdrop.querySelectorAll('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')].filter(item => !item.hidden);
                const first = elements[0], last = elements.at(-1);
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
            }
        });
        const requestId = crypto.randomUUID();
        backdrop.querySelector('form')?.addEventListener('submit', async event => {
            event.preventDefault(); if (busy || !owned()) return;
            const form = event.currentTarget, fd = new FormData(form), data = { ...values };
            for (const [key, value] of fd) if (!(value instanceof File)) data[key] = value;
            if (form.querySelector('[name="repeat_monthly"]')) data.repeat_monthly = fd.has('repeat_monthly');
            const errorElement = form.querySelector('[role="alert"]'), submitButton = form.querySelector('[type="submit"]');
            errorElement.textContent = ''; busy = true; submitButton.disabled = true;
            try {
                const file = fd.get('receipt');
                if (file instanceof File && file.size) data.receipt_path = await uploadPersonalReceipt(bookId, file, requestId);
                if (onSave) await onSave(data, requestId); else await personalSave(bookId, action, data, requestId);
                busy = false; closeDialog(); await reload('Guardado. Tus saldos están actualizados.');
            } catch (error) { errorElement.textContent = error.message; busy = false; submitButton.disabled = false; }
        });
        afterOpen?.(backdrop);
        (backdrop.querySelector('input,select,textarea') || backdrop.querySelector('button'))?.focus();
    }
    function requireCashAccount() {
        if (snapshot.accounts.some(account => account.account_type !== 'credit_card')) return true;
        dialog('Primero agrega una cuenta', notice('Necesitas una cuenta de dinero para registrar ingresos, gastos o pagos. Agrega un banco, billetera digital, efectivo o ahorros.'));
        return false;
    }
    function openTransaction(kind = 'income', accountId) {
        if (!requireCashAccount()) return;
        const contents = field('kind', 'Tipo de movimiento', { options: ['income', 'expense', 'transfer', 'adjustment'].map(item => option(item, MOVEMENT_TYPES[item], kind)).join('') }) + field('account_id', 'Cuenta de origen', { options: accountOptions(accountId), required: true }) + field('to_account_id', 'Cuenta de destino (solo transferencias)', { options: '<option value="">Selecciona otra cuenta</option>' + accountOptions(), full: true }) + amountField('amount', 'Valor') + field('adjustment_direction', 'Para ajustes de saldo', { options: option('1', 'Aumentar el saldo') + option('-1', 'Disminuir el saldo') }) + dateField() + field('status', 'Estado', { options: option('confirmed', 'Confirmado — ya ocurrió') + option('planned', 'Programado — todavía no ocurre') }) + field('concept', 'Concepto', { required: true, full: true }) + field('category', 'Categoría', { options: CATEGORIES.map(item => option(item, item)).join('') }) + field('notes', 'Notas o motivo de la corrección', { type: 'textarea', full: true, required: kind === 'adjustment' }) + receiptField();
        dialog('Registrar movimiento', contents, { action: 'transaction', afterOpen: backdrop => {
            const select = backdrop.querySelector('[name="kind"]');
            const sync = () => {
                const transfer = select.value === 'transfer', adjustment = select.value === 'adjustment';
                const target = backdrop.querySelector('[name="to_account_id"]'); target.closest('.pfin-field').hidden = !transfer; target.required = transfer; target.disabled = !transfer;
                backdrop.querySelector('[name="adjustment_direction"]').closest('.pfin-field').hidden = !adjustment;
                backdrop.querySelector('[name="notes"]').required = adjustment;
            };
            select.addEventListener('change', sync); sync();
        } });
    }
    async function debtHistory(id) {
        const payments = await personalRows(bookId, 'debt_payments', 0, { debt_id: id });
        const adjustments = await personalRows(bookId, 'debt_adjustments', 0, { debt_id: id });
        const ids = [...new Set([...payments.rows.map(item => item.transaction_id), ...adjustments.rows.map(item => item.reference_transaction_id).filter(Boolean)])];
        let entries = [];
        if (ids.length) { const response = await supabase.from('finance_personal_transactions').select('*').eq('book_id', bookId).in('id', ids); if (response.error) throw response.error; entries = response.data; }
        dialog(`Historial: ${debtName(id)}`, `<p>Últimos ${payments.rows.length} de ${payments.count} abonos. El registro completo está en Movimientos y su exportación.</p><div class="pfin-list">${payments.rows.map(item => { const transaction = entries.find(entry => entry.id === item.transaction_id); return `<div class="pfin-event"><div><strong>${esc(readableDate(transaction?.operation_date))} · ${esc(STATUS_NAMES[transaction?.status] || '')}</strong><small>Capital ${money(item.principal_amount)} · Intereses ${money(item.interest_amount)} · Cargos ${money(item.fees_amount)}</small></div><b>${money(Number(item.principal_amount) + Number(item.interest_amount) + Number(item.fees_amount))}</b></div>`; }).join('') || empty('Sin abonos registrados.')}<h3>Cargos y ajustes de deuda</h3>${adjustments.rows.map(item => `<div class="pfin-event"><div><strong>${esc(item.reason)}</strong><small>${esc(readableDate(item.operation_date))} · ${esc({principal:"Capital",interest:"Intereses",fees:"Cargos"}[item.component])}${item.reference_transaction_id && entries.find(entry => entry.id === item.reference_transaction_id)?.status === "reversed" ? " · Anulado con el pago" : ""}</small></div><b>${money(item.amount)}</b></div>`).join('') || '<p>Sin ajustes.</p>'}</div>`);
    }
    async function exportRows() {
        const { data, error } = await supabase.rpc('finance_personal_export', { p_book_id: bookId });
        if (error) throw error;
        const all = (data || []).filter(item => !accountFilter || item.account_id === accountFilter || item.to_account_id === accountFilter);
        download(toCSV([['Fecha', 'Concepto', 'Tipo', 'Cuenta origen', 'Cuenta destino', 'Valor', 'Moneda', 'Estado', 'Categoría', 'Capital', 'Intereses', 'Cargos', 'Notas'], ...all.map(item => [item.operation_date, item.concept, MOVEMENT_TYPES[item.kind], accountName(item.account_id), item.to_account_id ? accountName(item.to_account_id) : '', Number(item.amount), snapshot.book.currency, STATUS_NAMES[item.status], item.category, item.principal_amount ?? '', item.interest_amount ?? '', item.fees_amount ?? '', item.notes])]), 'movimientos-nexa.csv', 'text/csv;charset=utf-8');
    }
    function download(contents, filename, type) {
        const url = URL.createObjectURL(new Blob([contents], { type })), link = document.createElement('a'); link.href = url; link.download = filename; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    function notifications() {
        if (!('Notification' in window) || Notification.permission !== 'granted' || localStorage.getItem(`pf-notify-${bookId}`) !== 'yes' || document.hidden) return;
        const events = dueEvents(snapshot).filter(event => daysUntil(event.due_date) >= 0 && daysUntil(event.due_date) <= 3);
        for (const event of events.slice(0, 3)) {
            const key = `pf-notified-${bookId}-${event.id}-${today()}`;
            if (!localStorage.getItem(key)) {
                try { new Notification('Nexa · Próximo compromiso', { body: `${event.title} · ${readableDate(event.due_date)}`, tag: key }); localStorage.setItem(key, 'yes'); }
                catch { /* In-app dates and calendar export remain available. */ }
            }
        }
    }
    root.addEventListener('click', async event => {
        const target = event.target.closest('[data-pf]'); if (!target || busy) return;
        const action = target.dataset.pf, id = target.dataset.id;
        try {
            if (action === 'section') { active = id; page = 0; status = ''; const url = new URL(location.href); url.searchParams.set('s', id); history.replaceState({}, '', url); await reload(); return; }
            if (action === 'account-history') { active = 'transactions'; accountFilter = id; page = 0; await reload(); return; }
            if (action === 'next' || action === 'previous') { page = Math.max(0, page + (action === 'next' ? 1 : -1)); await reload(); return; }
            if (action === 'export') { target.disabled = true; try { await exportRows(); } finally { target.disabled = false; } return; }
            if (action === 'calendar-export') { download(calendarFile(dueEvents(snapshot), bookId), 'pagos-nexa.ics', 'text/calendar;charset=utf-8'); return; }
            if (action === 'debt-history') { await debtHistory(id); return; }
            if (action === 'receipt') { const item = records.rows.find(row => row.id === id); const url = await openPersonalReceipt(item.receipt_path); dialog('Comprobante privado', `<p>El enlace caduca en dos minutos.</p><a class="pfin-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir comprobante</a>`); return; }
            if (action === 'notifications') {
                if (!('Notification' in window)) { status = 'Este navegador no admite estos avisos. Puedes usar el calendario de Nexa o exportar las fechas.'; render(); return; }
                const permission = await Notification.requestPermission();
                if (permission === 'granted') { localStorage.setItem(`pf-notify-${bookId}`, 'yes'); status = 'Avisos activados en este navegador mientras Nexa Hub esté abierto.'; notifications(); }
                else status = 'Los avisos no están habilitados. Tus fechas siguen disponibles en Calendario.';
                render(); return;
            }
            if (!owned()) return;
            if (action === 'account') {
                dialog('Agregar cuenta', field('name', 'Nombre de la cuenta', { required: true }) + field('account_type', 'Tipo de cuenta', { options: Object.entries(ACCOUNT_TYPES).map(([value, label]) => option(value, label)).join('') }) + amountField('opening_balance', 'Saldo actual al empezar', 0, -999999999999) + amountField('credit_limit', 'Cupo de crédito (solo tarjetas)', 0, 0) + field('institution', 'Banco o entidad (opcional)', { full: true }), { action: 'account', afterOpen: backdrop => {
                    const select = backdrop.querySelector('[name="account_type"]'), balance = backdrop.querySelector('[name="opening_balance"]'), credit = backdrop.querySelector('[name="credit_limit"]');
                    const sync = () => { const card = select.value === 'credit_card'; balance.closest('.pfin-field').hidden = card; balance.value = card ? '0' : balance.value; credit.closest('.pfin-field').hidden = !card; if (!card) credit.value = '0'; };
                    select.addEventListener('change', sync); sync();
                } });
            } else if (action === 'account-details') {
                const account = snapshot.accounts.find(item => item.id === id);
                dialog('Datos de la cuenta', field('name', 'Nombre', { required: true, value: account.name, full: true }) + field('institution', 'Banco o entidad', { value: account.institution, full: true }) + (account.account_type === 'credit_card' ? amountField('credit_limit', 'Cupo registrado', account.credit_limit, 0) : ''), { action: 'account_details', values: { id } });
            } else if (action === 'transaction' || action === 'adjustment') openTransaction(action === 'adjustment' ? 'adjustment' : 'income', id);
            else if (action === 'debt') {
                dialog('Agregar deuda o crédito', field('name', 'Nombre de la deuda', { required: true }) + field('creditor', 'A quién le debes') + field('debt_type', 'Tipo', { options: Object.entries({ loan: 'Crédito o préstamo', credit_card: 'Tarjeta de crédito', informal: 'Deuda personal', purchase: 'Compra financiada' }).map(([value, label]) => option(value, label)).join('') }) + amountField('opening_balance', 'Capital pendiente al empezar', 0, 0) + amountField('opening_interest', 'Intereses pendientes ya conocidos', 0, 0) + amountField('opening_fees', 'Otros cargos pendientes conocidos', 0, 0) + field('annual_rate', 'Tasa E.A. de referencia (%)', { type: 'number', min: 0, max: 1000, help: 'Opcional. Consulta el extracto; no calcularemos cargos automáticos.' }) + field('due_date', 'Próxima fecha límite', { type: 'date' }) + amountField('minimum_payment', 'Mínimo exigido por la entidad', 0, 0) + field('cutoff_day', 'Día de corte (si aplica)', { type: 'number', min: 1, max: 31, step: '1' }) + field('notes', 'Notas', { type: 'textarea', full: true }), { action: 'debt' });
            } else if (action === 'payment') {
                if (!requireCashAccount()) return;
                const debt = snapshot.debts.find(item => item.id === id);
                dialog(`Registrar abono: ${debt.name}`, `<div class="pfin-notice pfin-full">Saldo pendiente: ${money(debt.remaining_balance)}. Ingresa los valores de tu comprobante; cada componente actualizará su saldo por separado.</div>` + field('account_id', 'Desde qué cuenta pagaste', { options: accountOptions(), required: true, full: true }) + amountField('principal_amount', 'Abono a capital', '', 0) + amountField('interest_amount', 'Intereses pagados', 0, 0) + amountField('fees_amount', 'Otros cargos pagados', 0, 0) + dateField() + field('status', 'Estado', { options: option('confirmed', 'Confirmado — ya lo pagué') + option('planned', 'Programado — aún no lo pagué') }) + field('notes', 'Notas', { type: 'textarea', full: true }) + '<p id="pf-payment-total" class="pfin-notice pfin-full" role="status"></p>' + receiptField(), { action: 'payment', values: { debt_id: id, concept: `Abono a ${debt.name}`, category: 'Deudas' }, submit: 'Registrar abono', afterOpen: backdrop => {
                    const sum = () => { const total = ['principal_amount', 'interest_amount', 'fees_amount'].reduce((value, name) => value + Number(backdrop.querySelector(`[name="${name}"]`).value || 0), 0); backdrop.querySelector('#pf-payment-total').textContent = `Total del pago: ${money(total)}. ${backdrop.querySelector('[name="status"]').value === 'planned' ? 'Se descontará cuando confirmes que ocurrió.' : 'Se descontará una sola vez de la cuenta elegida.'}`; };
                    backdrop.querySelectorAll('input,select').forEach(input => input.addEventListener('input', sum)); sum();
                } });
            } else if (action === 'confirm') dialog('Confirmar que ocurrió', notice('Confirma únicamente si el dinero ya entró o salió de la cuenta. El saldo se actualizará con la fecha que indiques.') + dateField(), { action: 'confirm', values: { id }, submit: 'Confirmar movimiento real' });
            else if (action === 'reverse') dialog('Anular movimiento', field('reason', 'Motivo de la anulación', { required: true, full: true, type: 'textarea', help: 'Se restauran el dinero y el capital que correspondan. El registro original y el motivo permanecen en el historial.' }), { action: 'reverse', values: { id }, submit: 'Anular y conservar historial' });
            else if (action === 'debt-adjustment') dialog('Cargo o ajuste de deuda', field('component', 'Qué parte de la deuda cambia', {options: option('principal','Capital') + option('interest','Intereses') + option('fees','Cargos')}) + amountField('amount', 'Valor del ajuste', '', -999999999999, 'Positivo aumenta la deuda; negativo la reduce. No registra una salida de dinero.') + dateField() + field('reason', 'Motivo según el extracto', { required: true, full: true, type: 'textarea' }), { action: 'debt_adjustment', values: { debt_id: id } });
            else if (action === 'debt-details') { const debt = snapshot.debts.find(item => item.id === id); dialog('Fechas y detalles de la deuda', field('due_date', 'Próximo vencimiento', { type: 'date', value: debt.due_date || '' }) + amountField('minimum_payment', 'Mínimo exigido', debt.minimum_payment, 0) + field('annual_rate', 'Tasa de referencia (% E.A.)', { type: 'number', value: debt.annual_rate ?? '', min: 0, max: 1000 }) + field('cutoff_day', 'Día de corte', { type: 'number', value: debt.cutoff_day ?? '', min: 1, max: 31, step: '1' }) + field('notes', 'Notas', { type: 'textarea', value: debt.notes, full: true }), { action: 'debt_details', values: { id } }); }
            else if (action === 'reminder') dialog('Nuevo recordatorio', field('title', 'Qué necesitas recordar', { required: true, full: true }) + field('due_date', 'Fecha', { type: 'date', required: true }) + '<label class="pfin-actions"><input type="checkbox" name="repeat_monthly">Repetir cada mes al marcar cumplido</label>', { action: 'reminder' });
            else if (action === 'reminder_done') dialog('Marcar recordatorio cumplido', notice('Esto no registra un pago. Si se repite cada mes, avanzará a la siguiente fecha.'), { action, values: { id }, submit: 'Marcar cumplido' });
            else if (action === 'goal') dialog('Nueva meta personal', field('name', 'Nombre de la meta', { required: true, full: true }) + amountField('target_amount', 'Cantidad que quieres alcanzar') + amountField('saved_amount', 'Avance que llevas registrado', 0, 0) + field('target_date', 'Fecha objetivo (opcional)', { type: 'date' }), { action: 'goal' });
            else if (action === 'goal_progress') { const goal = snapshot.goals.find(item => item.id === id); dialog(`Avance: ${goal.name}`, amountField('saved_amount', 'Avance acumulado', goal.saved_amount, 0, 'Este valor no modifica los saldos de tus cuentas.'), { action, values: { id } }); }
            else if (action === 'budget') dialog('Referencia personal de gasto', field('month_key', 'Mes', { type: 'month', required: true, value: month }) + field('category', 'Categoría', { options: CATEGORIES.map(item => option(item, item)).join('') }) + amountField('amount', 'Valor de referencia', '', 0, 'Solo sirve para comparar. No aparta dinero.'), { action: 'budget' });
        } catch (error) { status = error.message; const statusElement = root.querySelector('[role="status"]'); if (statusElement) statusElement.textContent = status; }
    });
    const { data: auth, error } = await supabase.auth.getUser();
    if (error || !auth?.user) throw new Error('Vuelve a iniciar sesión para abrir tus finanzas.');
    userId = auth.user.id;
    await refresh(); render(); notifications();
    const timer = setInterval(() => { if (snapshot) notifications(); }, 60000);
    addEventListener('pagehide', () => clearInterval(timer), { once: true });
}
