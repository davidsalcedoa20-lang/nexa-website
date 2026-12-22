const assert = require('node:assert/strict');
const test = require('node:test');
const reviews = require('../../api/demo-reviews');

async function query(site,lang='en',method='GET') {
  const res={
    setHeader(name,value){this[name]=value;},
    status(code){this.code=code;return this;},
    json(body){this.body=body;},
    end(){}
  };
  await reviews({method,query:{site,lang}},res);
  assert.match(res['Cache-Control'],/no-store/);
  return res;
}

test('demo profiles, trusted Place IDs and unavailable Google data',async t=>{
  const env={...process.env};
  for(const key in env) if(key.startsWith('DEMO_')) delete env[key];
  t.after(()=>{process.env=env;});
  const fetch=t.mock.method(globalThis,'fetch',async()=>{throw Error('No calls without a profile');});
  for(const slug of ['atlas','clarena','puresmile','usta']) {
    assert.deepEqual((await query(slug)).body,{mode:'demo'});
  }
  assert.equal((await query('unknown')).code,404);
  assert.equal((await query(['atlas','usta'])).code,404);
  assert.equal((await query('atlas','en','POST')).code,405);
  process.env.DEMO_ATLAS_MAPS_URL='https://maps.google.com/example';
  assert.equal((await query('atlas')).body.mode,'links');
  process.env.DEMO_USTA_PLACE_ID='example-usta';
  assert.equal((await query('usta')).body.mode,'unavailable');
  assert.equal(fetch.mock.callCount(),0);
  process.env.DEMO_GOOGLE_PLACES_KEY='test-only-key';
  assert.equal((await query('usta')).body.mode,'unavailable');
  fetch.mock.mockImplementation(async(url,opts)=>{
    assert.equal(url,'https://places.googleapis.com/v1/places/example-usta?languageCode=it');
    assert.equal(opts.headers['X-Goog-Api-Key'],'test-only-key');
    assert.match(opts.headers['X-Goog-FieldMask'],/reviews/);
    return Response.json({displayName:{text:'Studio'},rating:4.5,userRatingCount:23,
      googleMapsLinks:{reviewsUri:'https://maps.google.com/reviews'},
      reviews:[{text:{text:'Example fixture'},rating:4,authorAttribution:{displayName:'Author',uri:'https://maps.google.com/author'},googleMapsUri:'https://maps.google.com/source'}]});
  });
  const {body}=await query('usta','it');
  assert.equal(body.mode,'live');
  assert.equal(body.total,23);
  assert.equal(body.reviews[0].author,'Author');
  assert.equal(body.reviews[0].link,'https://maps.google.com/source');
  assert.equal(body.links.reviewsUri,'https://maps.google.com/reviews');
  assert.equal(JSON.stringify(body).includes('test-only-key'),false);
});
