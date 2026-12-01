import { supabase } from './supabaseClient.js';

function check(error) {
    if (error) throw new Error(error.message || 'No se pudo guardar la operación.');
}

export async function personalSnapshot(bookId) {
    const { data, error } = await supabase.rpc('finance_personal_snapshot', { p_book_id: bookId });
    check(error);
    return data;
}

export async function personalRows(bookId, table, page = 0, filters = {}) {
    const tables = ['transactions', 'audit', 'debt_payments', 'debt_adjustments'];
    if (!tables.includes(table)) throw new Error('Consulta no válida.');
    let query = supabase.from(`finance_personal_${table}`).select('*', { count: 'exact' }).eq('book_id', bookId);
    if (table === 'transactions') query = query.order('operation_date', { ascending: false }).order('created_at', { ascending: false }).order('id', { ascending: false });
    else if (table === 'audit' || table === 'debt_adjustments') query = query.order('created_at', { ascending: false }).order('id', { ascending: false });
    else query = query.order('created_at', { ascending: false }).order('id', { ascending: false });
    if (filters.debt_id) query = query.eq('debt_id', filters.debt_id);
    if (filters.account_id) query = query.or(`account_id.eq.${filters.account_id},to_account_id.eq.${filters.account_id}`);
    const { data, count, error } = await query.range(page * 50, page * 50 + 49);
    check(error);
    return { rows: data || [], count: count || 0 };
}

// Keep request IDs stable when retrying a response lost after a successful commit.
export async function personalSave(bookId, action, values, requestId) {
    const { data, error } = await supabase.rpc('finance_personal_mutate', {
        p_book_id: bookId, p_action: action, p_data: values, p_request_id: requestId
    });
    check(error);
    return data;
}

export async function uploadPersonalReceipt(bookId, file, requestId) {
    if (!file) return null;
    const allowed = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
    if (!allowed[file.type] || file.size > 10 * 1024 * 1024) throw new Error('Adjunta una imagen JPG, PNG, WEBP o un PDF de máximo 10 MB.');
    const storagePath = `${bookId}/${requestId}.${allowed[file.type]}`;
    const { error } = await supabase.storage.from('finance-personal-receipts').upload(storagePath, file, { contentType: file.type, upsert: false });
    // A retry may find the receipt that was already uploaded for this operation.
    if (error && String(error.statusCode) !== '409' && !/already exists|duplicate/i.test(error.message)) check(error);
    return storagePath;
}

export async function openPersonalReceipt(storagePath) {
    const { data, error } = await supabase.storage.from('finance-personal-receipts').createSignedUrl(storagePath, 120);
    check(error);
    return data.signedUrl;
}
