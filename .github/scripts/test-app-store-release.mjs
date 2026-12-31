import assert from 'node:assert/strict';
import {inspectRelease,prepareRelease,appleClient,releaseNotes} from './app-store-release.mjs';
const requests=[];
const api=async path=>{
  requests.push(path);
  if(path.startsWith('/v1/apps?'))return {data:[{id:'app',attributes:{name:'FamilyTrack'}}]};
  if(path.includes('/appStoreVersions?'))return {data:[{id:'draft',attributes:{versionString:'1.4',appStoreState:'PREPARE_FOR_SUBMISSION',releaseType:'AFTER_APPROVAL'}},{id:'previous',attributes:{versionString:'1.3',appStoreState:'READY_FOR_SALE'}}]};
  if(path.startsWith('/v1/builds?'))return {data:[{id:'build',attributes:{version:'71',processingState:'VALID',expired:false},relationships:{preReleaseVersion:{data:{id:'pre'}}}}],included:[{id:'pre',type:'preReleaseVersions',attributes:{version:'1.4'}}]};
  if(path.includes('/appStoreVersionLocalizations'))return {data:[{id:'locale',attributes:{locale:'en-GB',description:'Existing description',supportUrl:'https://familytrack.care',whatsNew:''}}]};
  if(path.endsWith('/build'))return {data:null};
  throw Error('Unexpected API call');
};
const result=await inspectRelease(api);
assert.equal(result.info.buildNumber,'71');assert.equal(result.info.state,'PREPARE_FOR_SUBMISSION');
assert.equal(result.info.previousVersion,'1.3');assert.equal(result.info.localizations[0].hasReleaseNotes,false);
assert.ok(!JSON.stringify(result.info).includes('Existing description'));
await assert.rejects(inspectRelease(async path=>path.startsWith('/v1/apps?')?{data:[]}:api(path)),/Exactly one/);
await assert.rejects(appleClient('not-a-real-token')('https://example.invalid/v1/apps'),/destination/);
assert.ok(requests.every(path=>path.startsWith('/v1/')));
console.log('PASS: App Store inspection selects the exact version/build and exposes only release status, with a fixed Apple API destination');

const actions=[];
let draft=null,selected=null,createdLocale=null,newReview=null;
const existingReview={id:'old-review',attributes:{contactFirstName:'Test',contactLastName:'Contact',contactPhone:'+441234567890',contactEmail:'test@example.invalid',demoAccountRequired:false,notes:'Existing review instructions'}};
const prepareApi=async(path,options={})=>{
 actions.push({path,...options});
 if(path==='/v1/appStoreVersions'&&options.method==='POST')return {data:draft={id:'new-version',attributes:{...options.body.data.attributes,appStoreState:'PREPARE_FOR_SUBMISSION'}}};
 if(path==='/v1/appStoreVersions/new-version'&&options.method==='PATCH'){Object.assign(draft.attributes,options.body.data.attributes);return {data:draft};}
 if(path.endsWith('/relationships/build')){selected=options.body.data.id;return {};}
 if(path==='/v1/appStoreVersionLocalizations'&&options.method==='POST')return {data:createdLocale={id:'new-locale',attributes:options.body.data.attributes}};
 if(path==='/v1/appStoreVersionLocalizations/new-locale'&&options.method==='PATCH'){Object.assign(createdLocale.attributes,options.body.data.attributes);return {data:createdLocale};}
 if(path==='/v1/appStoreReviewDetails'&&options.method==='POST')return {data:newReview={id:'new-review',attributes:options.body.data.attributes}};
 if(path.endsWith('/previous/appStoreReviewDetail'))return {data:existingReview};
 if(path.endsWith('/new-version/appStoreReviewDetail'))return {data:newReview};
 if(path.includes('/previous/appStoreVersionLocalizations'))return {data:[{id:'old-locale',attributes:{locale:'en-GB',description:'Keep existing listing',supportUrl:'https://familytrack.care',keywords:'family,care'}}]};
 if(path.includes('/new-version/appStoreVersionLocalizations'))return {data:createdLocale?[createdLocale]:[]};
 if(path.includes('/appScreenshotSets?'))return {data:[]};
 if(path.endsWith('/new-version/build'))return {data:selected?{attributes:{version:'71'}}:null};
 if(path.includes('/appStoreVersions?'))return {data:[...(draft?[draft]:[]),{id:'previous',attributes:{versionString:'1.3',appStoreState:'READY_FOR_SALE',copyright:'Existing owner'}}]};
 return api(path);
};
const prepared=await prepareRelease(prepareApi);
assert.equal(draft.attributes.releaseType,'AFTER_APPROVAL');
assert.equal(selected,'build');
assert.equal(createdLocale.attributes.description,'Keep existing listing');
assert.equal(createdLocale.attributes.whatsNew,releaseNotes);
assert.equal(prepared.info.reviewContactComplete,true);
assert.equal(prepared.info.reviewDemoAccountComplete,true);
assert.ok(!JSON.stringify(prepared.info).includes('test@example.invalid'));
assert.ok(!actions.some(action=>action.method&&action.path.includes('/previous')));
console.log('PASS: release preparation selects build 71, preserves the existing listing and review details, and enables release after approval');
