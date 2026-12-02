import { eventMetadata, sharingPatch } from './calendarSharing.ts';

export const CALENDAR_SCOPES = [
    'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
    'https://www.googleapis.com/auth/calendar.events'
];

function fail(message: string, status = 400): never { throw Object.assign(new Error(message), { status }); }

export function calendarEventBody(payload: Record<string, unknown>) {
    const summary = String(payload.title || '').trim();
    if (!summary || summary.length > 300) fail('Escribe un título de hasta 300 caracteres.');
    const allDay = payload.all_day === true;
    const start = String(payload.start_date || ''), end = String(payload.end_date || '');
    const validCivil = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
    let startValue, endValue;
    if (allDay) {
        if (!validCivil(start) || !validCivil(end) || end < start) fail('Revisa las fechas del evento.');
        const exclusive = new Date(`${end}T00:00:00Z`); exclusive.setUTCDate(exclusive.getUTCDate() + 1);
        startValue = { date: start }; endValue = { date: exclusive.toISOString().slice(0, 10) };
    } else {
        const instant = (v: string) => /(?:Z|[+-]\d{2}:\d{2})$/.test(v) && Number.isFinite(Date.parse(v));
        if (!instant(start) || !instant(end) || Date.parse(end) <= Date.parse(start)) fail('El fin debe ser posterior al inicio.');
        startValue = { dateTime: new Date(start).toISOString() }; endValue = { dateTime: new Date(end).toISOString() };
    }
    const description = String(payload.description || '').slice(0, 10000);
    const meeting = String(payload.meeting_url || '').trim();
    if (meeting && !/^https:\/\//i.test(meeting)) fail('El enlace de reunión debe empezar por https://.');
    return { summary, description: meeting && !description.includes(meeting) ? `${description}\n${meeting}`.trim() : description,
        location: String(payload.location || '').slice(0, 1000), start: startValue, end: endValue };
}

export function mapCalendarEvent(event: any) {
    return { id: event.id, title: event.summary || '(Sin título)', description: event.description || '',
        start_date: event.start?.date || event.start?.dateTime, end_date: event.end?.date || event.end?.dateTime,
        all_day: !!event.start?.date, end_exclusive: !!event.start?.date,
        location: event.location || '', meeting_url: event.hangoutLink || event.conferenceData?.entryPoints?.find((e: any) => e.entryPointType === 'video')?.uri || '',
        status: event.status === 'cancelled' ? 'cancelled' : 'scheduled', type: 'meeting',
        html_link: event.htmlLink || '', etag: event.etag, recurring: !!event.recurringEventId, ...eventMetadata(event) };
}

async function request(token: string, route: string, { method = 'GET', params = {}, body, etag }: { method?: string; params?: Record<string, string>; body?: unknown; etag?: string } = {}) {
    const url = new URL(`https://www.googleapis.com/calendar/v3/${route}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const response = await fetch(url, { method, signal: AbortSignal.timeout(20000),
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(etag ? { 'If-Match': etag } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}) });
    if (response.status === 204) return {};
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        const reason = result.error?.errors?.[0]?.reason;
        const messages: Record<number, string> = { 401: 'La autorización de Google caducó. Vuelve a conectar tu cuenta.',
            404: 'No se encontró el calendario o evento. Actualiza el calendario.', 412: 'Este evento cambió en Google. Actualiza antes de volver a editarlo.',
            429: 'Google está limitando las consultas. Espera un momento y vuelve a intentar.' };
        fail(response.status === 403 ? (reason === 'accessNotConfigured' ? 'Google Calendar API no está habilitada para esta conexión. Contacta al administrador.' : 'Google no permite esta operación. Comprueba los permisos del calendario o vuelve a autorizar tu cuenta.') : messages[response.status] || 'Google Calendar no pudo completar la operación. Vuelve a intentar.', response.status);
    }
    return result;
}

export async function handleCalendar(action: string, payload: any, token: string, owner?: string) {
    if (action === 'calendarList') {
        const calendars: any[] = []; let pageToken = '';
        do {
            const page = await request(token, 'users/me/calendarList', { params: { maxResults: '250', ...(pageToken ? { pageToken } : {}) } });
            calendars.push(...(page.items || []).filter((c: any) => !c.deleted && c.accessRole !== 'freeBusyReader').map((c: any) => ({ id: c.id, name: c.summaryOverride || c.summary, primary: !!c.primary,
                timeZone: c.timeZone, writable: ['owner', 'writer'].includes(c.accessRole), color: /^#[0-9a-f]{6}$/i.test(c.backgroundColor || '') ? c.backgroundColor : '#8C52FF' })));
            pageToken = page.nextPageToken || '';
        } while (pageToken);
        return { calendars };
    }
    const calendarId = String(payload.calendarId || '');
    if (!calendarId || calendarId.length > 1024) fail('Selecciona un calendario.');
    const base = `calendars/${encodeURIComponent(calendarId)}/events`;
    if (action === 'calendarEvents') {
        const from = Date.parse(payload.from), to = Date.parse(payload.to);
        if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 120 * 86400000) fail('Elige un rango de hasta 120 días.');
        const events: any[] = []; let pageToken = '';
        do {
            const page = await request(token, base, { params: { timeMin: new Date(from).toISOString(), timeMax: new Date(to).toISOString(),
                singleEvents: 'true', orderBy: 'startTime', maxResults: '2500', ...(payload.teamOnly ? { privateExtendedProperty: 'nexaAudience=team' } : {}), ...(pageToken ? { pageToken } : {}) } });
            events.push(...(page.items || []).filter((e: any) => e.status !== 'cancelled').map(mapCalendarEvent));
            pageToken = page.nextPageToken || '';
        } while (pageToken);
        return { events };
    }
    if (!['calendarCreateEvent', 'calendarUpdateEvent', 'calendarDeleteEvent'].includes(action)) fail('Acción de calendario desconocida.');
    const calendar = await request(token, `users/me/calendarList/${encodeURIComponent(calendarId)}`);
    if (!['owner', 'writer'].includes(calendar.accessRole)) fail('Este calendario es de solo lectura.', 403);
    const eventId = String(payload.eventId || '');
    if (action !== 'calendarCreateEvent' && (!eventId || eventId.length > 1024)) fail('Falta el identificador del evento.');
    if (action === 'calendarDeleteEvent') {
        await request(token, `${base}/${encodeURIComponent(eventId)}`, { method: 'DELETE', etag: payload.etag, params: { sendUpdates: 'all' } });
        return { ok: true };
    }
    const body: any = calendarEventBody(payload.event || {});
    if (payload.event?.audience !== undefined) {
        if (!owner) fail('Sesión requerida para compartir eventos.', 401);
        const existing = action === 'calendarUpdateEvent' ? await request(token, `${base}/${encodeURIComponent(eventId)}`) : {};
        body.extendedProperties = await sharingPatch(payload.event, owner!, calendarId, eventId, existing);
    }
    if (action === 'calendarCreateEvent') {
        if (!/^[0-9a-v]{16,64}$/.test(eventId)) fail('Identificador de creación no válido. Vuelve a abrir el formulario.');
        try {
            const event = await request(token, base, { method: 'POST', body: { ...body, id: eventId }, params: { sendUpdates: 'all' } });
            return { event: mapCalendarEvent(event) };
        } catch (error) {
            if ((error as any).status !== 409) throw error;
            const event = await request(token, `${base}/${encodeURIComponent(eventId)}`);
            if (event.summary !== body.summary || JSON.stringify(event.start) !== JSON.stringify(body.start)) fail('El evento ya existe con otros datos. Actualiza el calendario.', 409);
            if (body.extendedProperties && ['nexaAudience','nexaImages'].some(k => event.extendedProperties?.private?.[k] !== body.extendedProperties.private[k])) fail('El evento ya se guardó con otra visibilidad o imágenes. Actualiza antes de editarlo.', 409);
            return { event: mapCalendarEvent(event) };
        }
    }
    return { event: mapCalendarEvent(await request(token, `${base}/${encodeURIComponent(eventId)}`, { method: 'PATCH', body, etag: payload.etag, params: { sendUpdates: 'all' } })) };
}

