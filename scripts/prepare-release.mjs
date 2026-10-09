import{readFile,writeFile}from"node:fs/promises";

const input=process.argv[2]?.trim();
const version=input?.replace(/^v/,"");
if(!version||!/^\d+\.\d+\.\d+$/.test(version)){
  console.error("Expected a stable semantic version such as 0.1.2 or v0.1.2");
  process.exit(1);
}

const files=["package.json","packages/core/package.json","packages/react/package.json"];
const packages=await Promise.all(files.map(async path=>({path,json:JSON.parse(await readFile(path,"utf8"))})));

const parse=v=>v.split(".").map(Number);
const compare=(a,b)=>{
  const aa=parse(a),bb=parse(b);
  for(let i=0;i<3;i++){if(aa[i]!==bb[i])return aa[i]-bb[i]}
  return 0;
};

for(const{path,json}of packages){
  if(!/^\d+\.\d+\.\d+$/.test(json.version)){
    console.error(`${path} has unsupported current version ${json.version}`);
    process.exit(1);
  }
  if(compare(version,json.version)<0){
    console.error(`Refusing to downgrade ${path} from ${json.version} to ${version}`);
    process.exit(1);
  }
}

packages[0].json.version=version;
packages[1].json.version=version;
packages[2].json.version=version;
packages[2].json.dependencies["@jsonflowjs/core"]=version;

for(const{path,json}of packages){
  await writeFile(path,JSON.stringify(json)+"\n");
}

console.log(`Prepared JsonFlow release v${version}.`);
