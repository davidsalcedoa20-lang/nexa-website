import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.110.8';
import { handleCalendar } from './calendar.ts';

export const IMAGE_BUCKET = 'calendar-images';
export async function imagePrefix(owner: string, calendarId: string, eventId: string) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${calendarId}\n${eventId}`));
    return `${owner}/${Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')}/`;
}
export function eventMetadata(raw: any) {
    const p = raw.extendedProperties?.private || {};
    let images: string[] = [];
    try { const parsed = JSON.parse(p.nexaImages || '[]'); if (Array.isArray(parsed)) images = parsed.filter(x => typeof x === 'string').slice(0, 5); } catch (_) { /* Metadata externa inválida no autoriza archivos. */ }
    return { nexa_owner: String(p.nexaOwner || ''), audience: p.nexaAudience === 'team' ? 'team' : 'private', image_paths: images };
}
export async function sharingPatch(event: any, owner: string, calendarId: string, eventId: string, existing: any = {}) {
    const previous = existing.extendedProperties?.private || {};
    if (previous.nexaOwner && previous.nexaOwner !== owner) throw Object.assign(new Error('Solo quien publicó este evento puede cambiar su visibilidad o imágenes en Nexa.'), { status: 403 });
    if (!['private', 'team'].includes(event.audience)) throw Object.assign(new Error('Elige quién puede ver el evento.'), { status: 400 });
    const paths = event.image_paths;
    const prefix = await imagePrefix(owner, calendarId, eventId);
    if (!Array.isArray(paths) || paths.length > 5 || new Set(paths).size !== paths.length || paths.some(p => typeof p !== 'string' || !p.startsWith(prefix) || !/^[0-9a-f-]+\.(png|jpg|webp)$/.test(p.slice(prefix.length)))) {
        throw Object.assign(new Error('Las imágenes deben pertenecer a este evento. Máximo cinco imágenes.'), { status: 400 });
    }
    const encoded = JSON.stringify(paths);
    if (encoded.length > 1024) throw new Error('Los nombres de las imágenes exceden el límite.');
    return { private: { ...previous, nexaOwner: owner, nexaAudience: event.audience, nexaImages: encoded } };
}
export async function signEventImages(db: SupabaseClient, event: any, calendarId: string, viewer: string, sourceOwner: string) {
    const authorized = event.nexa_owner === sourceOwner && (viewer === sourceOwner || event.audience === 'team');
    const prefix = await imagePrefix(sourceOwner, calendarId, event.id);
    const paths = authorized ? (event.image_paths || []).filter((p: string) => p.startsWith(prefix) && /^[0-9a-f-]+\.(png|jpg|webp)$/.test(p.slice(prefix.length))) : [];
    if (!paths.length) return { ...event, images: [], image_paths: [] };
    const { data, error } = await db.storage.from(IMAGE_BUCKET).createSignedUrls(paths, 60);
    if (error || data?.some(i => i.error)) throw new Error('No se pudieron cargar las imágenes. Actualiza el calendario.');
    return { ...event, images: (data || []).map(i => ({ path: i.path, url: i.signedUrl })) };
}
export async function teamEvents(db: SupabaseClient, viewer: string, range: any, tokenFor: (id: string) => Promise<{ accessToken: string } | null>) {
    const from = Date.parse(range.from), to = Date.parse(range.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 120 * 86400000) throw Object.assign(new Error('Elige un rango de hasta 120 días.'), { status: 400 });
    const accounts: any[] = [];
    for (let offset = 0; ; offset += 500) {
        const { data, error } = await db.from('profiles').select('id,full_name').in('role', ['owner', 'admin']).eq('is_active', true).range(offset, offset + 499);
        if (error) throw error;
        accounts.push(...(data || [])); if (!data || data.length < 500) break;
    }
    const events: any[] = [], warnings: string[] = [];
    for (let i = 0; i < accounts.length; i += 4) await Promise.all(accounts.slice(i, i + 4).map(async profile => {
        const { data: conn, error } = await db.from('google_drive_connections').select('scopes').eq('user_id', profile.id).maybeSingle();
        if (error) throw error;
        if (!conn || !String(conn.scopes).includes('/auth/calendar')) return;
        try {
            const token = await tokenFor(profile.id); if (!token) throw new Error('Reconexión necesaria');
            const { calendars } = await handleCalendar('calendarList', {}, token.accessToken);
            for (const calendar of calendars || []) {
                try {
                    const data = await handleCalendar('calendarEvents', { ...range, calendarId: calendar.id, teamOnly: true }, token.accessToken);
                    for (const event of data.events || []) {
                        if (event.nexa_owner !== profile.id || event.audience !== 'team') continue;
                        const signed = await signEventImages(db, event, calendar.id, viewer, profile.id);
                        events.push({ ...signed, id: `${profile.id}:${calendar.id}:${event.id}`, google_event_id: event.id, source_calendar: calendar.id, shared_by: profile.full_name || 'Equipo Nexa', readonly: true });
                    }
                } catch (_) { warnings.push(`No se pudo actualizar un calendario de ${profile.full_name || 'un miembro'}.`); }
            }
        } catch (_) { warnings.push(`${profile.full_name || 'Un miembro'} debe revisar su conexión con Google Calendar.`); }
    }));
    return { events: events.sort((a,b) => String(a.start_date).localeCompare(String(b.start_date))), warnings: [...new Set(warnings)] };
}

