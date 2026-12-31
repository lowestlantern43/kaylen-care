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
  const info={appId:app.id,bundleId,version,buildNumber,buildId:build.id,state:target?.attributes.appStoreState||'NO_DRAFT_VERSION',releaseType:target?.attributes.releaseType||null,previousVersion:previous?.attributes.versionString||null};
  if(target){
    info.versionId=target.id;
    const localizations=await api(`/v1/appStoreVersions/${target.id}/appStoreVersionLocalizations?limit=50`);
    info.localizations=(localizations.data||[]).map(item=>({id:item.id,locale:item.attributes.locale,hasDescription:Boolean(item.attributes.description),hasSupportUrl:Boolean(item.attributes.supportUrl),hasReleaseNotes:Boolean(item.attributes.whatsNew)}));
    const related=await api(`/v1/appStoreVersions/${target.id}/build`);
    info.selectedBuild=related.data?.attributes?.version||null;
  }
  return {info,app,build,target,previous};
}
export async function main(env=process.env) {
  const mode=env.APP_STORE_RELEASE_MODE||'inspect';
  if(mode!=='inspect')throw Error('Only inspection is enabled in this preparation step.');
  const {info}=await inspectRelease(appleClient(appleApiToken(env)),{bundleId:env.APP_BUNDLE_ID||'care.familytrack.app',version:env.APP_VERSION||'1.4',buildNumber:env.APP_BUILD_NUMBER||'71'});
  console.log(JSON.stringify(info,null,2));
  if(env.GITHUB_STEP_SUMMARY)appendFileSync(env.GITHUB_STEP_SUMMARY,`## FamilyTrack App Store readiness\n\n\`\`\`json\n${JSON.stringify(info,null,2)}\n\`\`\`\n`);
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){main().catch(error=>{console.error(error.message);process.exitCode=1;});}
