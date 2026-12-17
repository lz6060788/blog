import type { Scope } from './config'

const labels: Record<Scope, [string, string]> = {
  'blog:read': ['阅读文章和草稿', '查看全文、草稿、分类、标签和系列。'],
  'blog:write': ['编辑草稿', '创建和修改草稿，新增分类和系列。需要阅读权限。'],
  'blog:upload': ['上传文件和封面', '上传文件到云存储。设置草稿封面还需要阅读权限。'],
  'blog:publish': ['发布与撤回', '发布和撤回文章，需要阅读权限。若同时允许上传，还可修改线上封面。'],
}

// Isolated, script-free document. Do not include analytics or third-party resources
// on a page containing the authorization request. Only server-owned values enter the markup.
export function consentPage(requested: Scope[], csrf: string) {
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>授权 ChatGPT 访问博客</title>
<style>
*{box-sizing:border-box}body{margin:0;padding:24px 16px;background:#f5f6f2;color:#192e2a;font:16px/1.65 system-ui,sans-serif;display:grid;min-height:100svh;place-items:center}
main{width:min(100%,500px);padding:clamp(22px,5vw,36px);background:white;border:1px solid #dde3dc;border-radius:22px;box-shadow:0 12px 40px #213a2b09}
header{font-size:14px;color:#236655;font-weight:650}h1{font-size:clamp(21px,4vw,26px);line-height:1.35;margin:10px 0}
p,small{color:#52645f;font-size:14px}p{margin:8px 0 20px}small{display:block;margin-top:2px}
label{display:flex;gap:14px;align-items:flex-start;padding:15px 0;border-top:1px solid #e6ebe7;cursor:pointer}
input{width:19px;height:19px;margin:4px 0;flex:none;accent-color:#176551}strong{font-weight:600}
footer{display:flex;gap:12px}button{font:inherit;border:1px solid #ccd7d0;background:white;color:inherit;border-radius:10px;padding:10px 20px;cursor:pointer}
button:last-child{flex:1;color:white;background:#185b4d;border-color:#185b4d;font-weight:600}button:hover{filter:brightness(.93)}
:focus-visible{outline:3px solid #569980;outline-offset:3px}
</style></head><body><main>
<header>Irises Blog · 管理员授权</header>
<h1>允许 ChatGPT 访问你的博客？</h1>
<p>请核对本次连接所需的权限。如果你没有在 ChatGPT 中发起连接，请拒绝。</p>
<form method="post">
<input type="hidden" name="csrf" value="${csrf}">
${requested.map(scope => `<label><input type="checkbox" name="${scope}" value="yes" ${scope === 'blog:publish' ? '' : 'checked'}>
<span><strong>${labels[scope][0]}</strong><small>${labels[scope][1]}</small></span></label>`).join('')}
<p>授权最长有效 30 天。拒绝本次申请不会影响已有连接。</p>
<footer><button name="decision" value="deny">拒绝</button><button name="decision" value="allow">允许所选权限</button></footer>
</form></main></body></html>`
}
