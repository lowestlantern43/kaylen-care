import {createPrivateKey, sign} from 'node:crypto';
import {appendFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const origin='https://api.appstoreconnect.apple.com';
export function appleApiToken(env=process.env, now=Math.floor(Date.now()/1000)) {
  const keyId=env.APP_STORE_CONNECT_KEY_ID,issuer=env.APP_STORE_CONNECT_ISSUER_ID,key=env.APP_STORE_CONNECT_PRIVATE_KEY;
  if(!keyId||!issuer||!key)throw Error('The existing App Store Connect signing credentials are missing.');
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const content=`${encode({alg:'ES256',kid:keyId,typ:'JWT'})}.${encode({iss:issuer,iat:now,exp:now+600,aud:'appstoreconnect-v1'})}`;
  return `${content}.${sign('sha256',Buffer.from(content),{key:createPrivateKey(key.replace(/\\n/g,'\n')),dsaEncoding:'ieee-p1363'}).toString('base64url')}`;
}
export function appleClient(token,fetcher=fetch) {
  return async(path,options={})=>{
    const url=new URL(path,origin);
    if(url.origin!==origin||!url.pathname.startsWith('/v1/'))throw Error('Unexpected App Store Connect destination.');
    const response=await fetcher(url,{method:options.method||'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),...(options.body?{body:JSON.stringify(options.body)}:{})});
    const json=await response.json().catch(()=>({}));
    if(!response.ok){
      const details=(json.errors||[]).map(error=>`${error.code||response.status}: ${error.detail||error.title||'Request failed'}`).join('; ');
      throw Error(`${response.status} ${url.pathname}: ${details.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').slice(0,1600)}`);
    }
    return json;
  };
}
export async function inspectRelease(api,{bundleId='care.familytrack.app',version='1.4',buildNumber='71'}={}) {
  const apps=await api(`/v1/apps?filter[bundleId]=${encodeURIComponent(bundleId)}&limit=2`);
  if(apps.data?.length!==1)throw Error('Exactly one matching FamilyTrack app is required.');
  const app=apps.data[0];
  const versions=await api(`/v1/apps/${app.id}/appStoreVersions?filter[platform]=IOS&limit=50`);
  const builds=await api(`/v1/builds?filter[app]=${app.id}&filter[version]=${encodeURIComponent(buildNumber)}&include=preReleaseVersion&limit=10`);
  const preVersions=new Map((builds.included||[]).filter(item=>item.type==='preReleaseVersions').map(item=>[item.id,item.attributes.version]));
  const build=builds.data?.find(item=>item.attributes.version===buildNumber&&preVersions.get(item.relationships?.preReleaseVersion?.data?.id)===version);
  if(!build)throw Error(`FamilyTrack ${version} build ${buildNumber} was not found.`);
  if(build.attributes.processingState!=='VALID'||build.attributes.expired)throw Error('The chosen build is not ready for an App Store submission.');
  const target=versions.data.find(item=>item.attributes.versionString===version);
  const previous=versions.data.find(item=>['READY_FOR_SALE','READY_FOR_DISTRIBUTION'].includes(item.attributes.appStoreState)&&item.attributes.versionString!==version);
  const info={versionStates:versions.data.map(item=>({version:item.attributes.versionString,state:item.attributes.appStoreState})),appId:app.id,bundleId,version,buildNumber,buildId:build.id,state:target?.attributes.appStoreState||'NO_DRAFT_VERSION',releaseType:target?.attributes.releaseType||null,previousVersion:previous?.attributes.versionString||null};
  if(target){
    info.versionId=target.id;
    const localizations=await api(`/v1/appStoreVersions/${target.id}/appStoreVersionLocalizations?limit=50`);
    info.localizations=(localizations.data||[]).map(item=>({id:item.id,locale:item.attributes.locale,hasDescription:Boolean(item.attributes.description),hasSupportUrl:Boolean(item.attributes.supportUrl),hasReleaseNotes:Boolean(item.attributes.whatsNew)}));
    const related=await api(`/v1/appStoreVersions/${target.id}/build`);
    info.selectedBuild=related.data?.attributes?.version||null;
  }
  return {info,app,build,target,previous};
}
export const releaseNotes='Food, drink and scheduled medication reminders now show profile initials and colours in the Dynamic Island, with the full profile name when expanded.\n\nSnooze a reminder for 15 minutes or cancel its alert from the expanded Island or Lock Screen, then confirm in FamilyTrack. Medication schedules and care records stay unchanged.\n\nIncludes reminder reliability improvements.';
const editableStates=new Set(['PREPARE_FOR_SUBMISSION','DEVELOPER_REJECTED','REJECTED','METADATA_REJECTED']);
const reviewFields=['contactFirstName','contactLastName','contactPhone','contactEmail','demoAccountName','demoAccountPassword','demoAccountRequired','notes'];
const listingFields=['description','keywords','marketingUrl','supportUrl','promotionalText'];
function attributesFrom(record,fields){return Object.fromEntries(fields.filter(key=>record?.[key]!==null&&record?.[key]!==undefined).map(key=>[key,record[key]]));}
async function optionalReview(api,id){
  try{return (await api(`/v1/appStoreVersions/${id}/appStoreReviewDetail`)).data;}
  catch(error){if(error.message.startsWith('404 '))return null;throw error;}
}
export async function prepareRelease(api,options={}) {
  const initial=await inspectRelease(api,options);
  const {app,build,previous}=initial;
  let target=initial.target;
  if(!target){
    const attributes={platform:'IOS',versionString:initial.info.version,releaseType:'AFTER_APPROVAL'};
    if(previous?.attributes?.copyright)attributes.copyright=previous.attributes.copyright;
    target=(await api('/v1/appStoreVersions',{method:'POST',body:{data:{type:'appStoreVersions',attributes,relationships:{app:{data:{type:'apps',id:app.id}}}}}})).data;
  }
  if(!editableStates.has(target.attributes.appStoreState))return {...initial,info:{...initial.info,state:target.attributes.appStoreState,preparationSkipped:true}};
  await api(`/v1/appStoreVersions/${target.id}`,{method:'PATCH',body:{data:{type:'appStoreVersions',id:target.id,attributes:{releaseType:'AFTER_APPROVAL'}}}});
  await api(`/v1/appStoreVersions/${target.id}/relationships/build`,{method:'PATCH',body:{data:{type:'builds',id:build.id}}});
  let localizations=(await api(`/v1/appStoreVersions/${target.id}/appStoreVersionLocalizations?limit=50`)).data||[];
  if(!localizations.length&&previous){
    const previousLocales=(await api(`/v1/appStoreVersions/${previous.id}/appStoreVersionLocalizations?limit=50`)).data||[];
    for(const source of previousLocales){
      const attrs={...attributesFrom(source.attributes,listingFields),locale:source.attributes.locale};
      if(source.attributes.locale.startsWith('en'))attrs.whatsNew=releaseNotes;
      const created=await api('/v1/appStoreVersionLocalizations',{method:'POST',body:{data:{type:'appStoreVersionLocalizations',attributes:attrs,relationships:{appStoreVersion:{data:{type:'appStoreVersions',id:target.id}}}}}});
      localizations.push(created.data);
    }
  }
  for(const locale of localizations){
    if(locale.attributes.locale.startsWith('en')){
      await api(`/v1/appStoreVersionLocalizations/${locale.id}`,{method:'PATCH',body:{data:{type:'appStoreVersionLocalizations',id:locale.id,attributes:{whatsNew:releaseNotes}}}});
    }
  }
  let review=await optionalReview(api,target.id);
  if(!review&&previous){
    const source=await optionalReview(api,previous.id);
    if(source)review=(await api('/v1/appStoreReviewDetails',{method:'POST',body:{data:{type:'appStoreReviewDetails',attributes:attributesFrom(source.attributes,reviewFields),relationships:{appStoreVersion:{data:{type:'appStoreVersions',id:target.id}}}}}})).data;
  }
  const final=await inspectRelease(api,options);
  final.info.reviewDetailsPresent=Boolean(review);
  final.info.reviewContactComplete=Boolean(review&&['contactFirstName','contactLastName','contactPhone','contactEmail'].every(key=>review.attributes[key]));
  final.info.reviewDemoAccountComplete=Boolean(review&&(!review.attributes.demoAccountRequired||(review.attributes.demoAccountName&&review.attributes.demoAccountPassword)));
  final.info.screenshots=[];
  for(const locale of final.info.localizations||[]){
    const shots=await api(`/v1/appStoreVersionLocalizations/${locale.id}/appScreenshotSets?include=appScreenshots&limit=50`);
    final.info.screenshots.push({locale:locale.locale,sets:(shots.data||[]).map(set=>({displayType:set.attributes.screenshotDisplayType,count:set.relationships?.appScreenshots?.data?.length||0}))});
  }
  return final;
}
export async function main(env=process.env) {
  const mode=env.APP_STORE_RELEASE_MODE||'inspect';
  if(!['inspect','prepare'].includes(mode))throw Error('Unsupported App Store release action.');
  const operation=mode==='prepare'?prepareRelease:inspectRelease;
  if(mode==='prepare'){
    const {info}=await inspectRelease(appleClient(appleApiToken(env)),{bundleId:env.APP_BUNDLE_ID||'care.familytrack.app',version:env.APP_VERSION||'1.4',buildNumber:env.APP_BUILD_NUMBER||'71'});
    console.log(JSON.stringify({readiness:info},null,2));
  }
  const {info}=await operation(appleClient(appleApiToken(env)),{bundleId:env.APP_BUNDLE_ID||'care.familytrack.app',version:env.APP_VERSION||'1.4',buildNumber:env.APP_BUILD_NUMBER||'71'});
  console.log(JSON.stringify(info,null,2));
  if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,`## FamilyTrack App Store readiness\n\n\`\`\`json\n${JSON.stringify(info,null,2)}\n\`\`\`\n`);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){main().catch(error=>{console.error(error.message);process.exitCode=1;});}
