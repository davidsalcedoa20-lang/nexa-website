// Only the four published service demos can request a configured profile.
// Never accept arbitrary place IDs or a Google key from a browser.
const sites = new Set(['clarena','atlas','puresmile','usta']);
const fields = 'displayName,rating,userRatingCount,reviews,googleMapsLinks,attributions';

module.exports = async function reviews(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow','GET');
    return res.status(405).end();
  }
  const {site,lang} = req.query;
  if (!sites.has(site)) return res.status(404).end();
  const prefix = 'DEMO_'+site.toUpperCase();
  const id = process.env[prefix+'_PLACE_ID']?.trim();
  const key = process.env.DEMO_GOOGLE_PLACES_KEY?.trim();
  const url = process.env[prefix+'_MAPS_URL']?.trim();
  const links = {reviewsUri:url, writeAReviewUri:process.env[prefix+'_REVIEW_URL']?.trim()};
  if (!id || !key) {
    return res.status(200).json(url ? {mode:'links',links} : {mode:id?'unavailable':'demo'});
  }
  try {
    const target = 'https://places.googleapis.com/v1/places/'+encodeURIComponent(id)+'?languageCode='+(lang==='it'?'it':'en');
    const result = await fetch(target, {
      headers: {'X-Goog-Api-Key':key,'X-Goog-FieldMask':fields},
      signal: AbortSignal.timeout(5000)
    });
    if (!result.ok) throw Error('Places request failed');
    const place = await result.json();
    return res.status(200).json({
      mode:'live', name:place.displayName?.text, rating:place.rating, total:place.userRatingCount || 0,
      links:place.googleMapsLinks || links, attributions:place.attributions || [],
      reviews:(place.reviews || []).map(r=>({
        author:r.authorAttribution?.displayName, photo:r.authorAttribution?.photoUri,
        profile:r.authorAttribution?.uri, text:r.text?.text || r.originalText?.text,
        when:r.relativePublishTimeDescription, visit:r.visitDate, rating:r.rating,
        link:r.googleMapsUri, report:r.flagContentUri
      }))
    });
  } catch {
    // Never replace an unavailable real listing with sample testimonials.
    return res.status(200).json(url ? {mode:'links',links} : {mode:'unavailable'});
  }
};
