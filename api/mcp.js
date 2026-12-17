import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { S3Client, ListBucketsCommand, ListObjectsV2Command, GetObjectCommand, PutObjectCommand, DeleteObjectCommand, CreateBucketCommand } from "@aws-sdk/client-s3";
const server = new Server({name:"backblaze-b2-mcp",version:"1.0.0"},{capabilities:{tools:{}}});
const tools=[
{name:"b2_list_buckets",description:"List B2 buckets",inputSchema:{type:"object",properties:{}}},
{name:"b2_list_files",description:"List objects in a bucket",inputSchema:{type:"object",properties:{bucket:{type:"string"},prefix:{type:"string"},limit:{type:"number"}},required:["bucket"]}},
{name:"b2_upload_file",description:"Upload text or base64 content to B2",inputSchema:{type:"object",properties:{bucket:{type:"string"},key:{type:"string"},content:{type:"string"},encoding:{type:"string",enum:["utf8","base64"]},contentType:{type:"string"}},required:["bucket","key","content"]}},
{name:"b2_download_file",description:"Download object as UTF-8 text",inputSchema:{type:"object",properties:{bucket:{type:"string"},key:{type:"string"}},required:["bucket","key"]}},
{name:"b2_delete_file",description:"Delete an object",inputSchema:{type:"object",properties:{bucket:{type:"string"},key:{type:"string"}},required:["bucket","key"]}},
{name:"b2_create_bucket",description:"Create a bucket (globally unique name)",inputSchema:{type:"object",properties:{bucket:{type:"string"},visibility:{type:"string",enum:["private","public"]}},required:["bucket"]}}
];
server.setRequestHandler(ListToolsRequestSchema,async()=>({tools}));
server.setRequestHandler(CallToolRequestSchema,async(req)=>{
 const a=req.params.arguments||{};
 const s3=new S3Client({region:process.env.B2_REGION||"us-west-004",endpoint:process.env.B2_ENDPOINT||"https://s3.us-west-004.backblazeb2.com",forcePathStyle:true,credentials:{accessKeyId:process.env.B2_KEY_ID,secretAccessKey:process.env.B2_APPLICATION_KEY}});
 try {let x;switch(req.params.name){
 case "b2_list_buckets":x=await s3.send(new ListBucketsCommand({}));return {content:[{type:"text",text:JSON.stringify(x.Buckets?.map(b=>({name:b.Name,created:b.CreationDate})))}]};
 case "b2_list_files":x=await s3.send(new ListObjectsV2Command({Bucket:a.bucket,Prefix:a.prefix,MaxKeys:Math.min(a.limit||100,1000)}));return {content:[{type:"text",text:JSON.stringify(x.Contents?.map(o=>({key:o.Key,size:o.Size,lastModified:o.LastModified})))}]};
 case "b2_upload_file":await s3.send(new PutObjectCommand({Bucket:a.bucket,Key:a.key,Body:a.encoding==="base64"?Buffer.from(a.content,"base64"):a.content,ContentType:a.contentType||"application/octet-stream"}));return {content:[{type:"text",text:"Uploaded "+a.key}]};
 case "b2_download_file":x=await s3.send(new GetObjectCommand({Bucket:a.bucket,Key:a.key}));return {content:[{type:"text",text:await x.Body.transformToString("utf-8")}]};
 case "b2_delete_file":await s3.send(new DeleteObjectCommand({Bucket:a.bucket,Key:a.key}));return {content:[{type:"text",text:"Delete request sent for "+a.key}]};
 case "b2_create_bucket":await s3.send(new CreateBucketCommand({Bucket:a.bucket,ACL:a.visibility==="public"?"public-read":"private"}));return {content:[{type:"text",text:"Created "+a.bucket}]};
 default:throw Error("Unknown tool");}
 }catch(e){return {isError:true,content:[{type:"text",text:e.message||String(e)}]};}
});
export default async function handler(req,res){
 const token=process.env.MCP_ACCESS_TOKEN, got=req.headers.authorization?.replace(/^Bearer\s+/i,"")||req.headers["x-mcp-token"];
 if(!token||got!==token){res.statusCode=401;res.setHeader("content-type","application/json");res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${process.env.OAUTH_ISSUER||"https://backblaze-b2-gpt-ak-dev-studio1.vercel.app"}/.well-known/oauth-protected-resource", scope="mcp"`);return res.end(JSON.stringify({error:"Unauthorized"}));}
 const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});await server.connect(transport);await transport.handleRequest(req,res);
}
