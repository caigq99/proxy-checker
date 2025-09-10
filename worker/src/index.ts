export interface Env {
  ENVIRONMENT?: string;
}

interface ProxyNode {
  name: string;
  type: string;
  server: string;
  port: number;
  protocol?: string;
  [key: string]: any;
}

interface CheckResult {
  name: string;
  type: string;
  server: string;
  port: number;
  status: 'online' | 'offline' | 'checking';
  latency?: number;
  error?: string;
}

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Handle CORS preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);
    
    // Route handling
    if (url.pathname === '/api/parse' && request.method === 'POST') {
      return handleParse(request);
    }
    
    if (url.pathname === '/api/check' && request.method === 'POST') {
      return handleCheck(request);
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response('Not Found', { status: 404, headers: corsHeaders });
  },
};

// Check subscription URL validity (simplified)
async function handleParse(request: Request): Promise<Response> {
  try {
    const body = await request.json() as { url?: string, urls?: string[] };
    
    // 支持单个url或多个urls
    let urlsToProcess: string[] = [];
    
    if (body.urls && Array.isArray(body.urls)) {
      urlsToProcess = body.urls.filter(u => u && u.trim());
    } else if (body.url) {
      urlsToProcess = [body.url];
    }
    
    if (urlsToProcess.length === 0) {
      return new Response(JSON.stringify({ error: '请提供订阅链接' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 检查订阅链接有效性
    const validUrls: { url: string, contentLength: number, hasNodes: boolean }[] = [];
    const invalidUrls: { url: string, error: string }[] = [];
    
    console.log(`检查 ${urlsToProcess.length} 个订阅链接的有效性`);
    
    for (const originalUrl of urlsToProcess) {
      console.log(`检查订阅: ${originalUrl}`);
      try {
        // 定义多组请求头，优先使用 v2rayN UA（根据 Node.js 测试结果）
        const headerSets: Record<string, string>[] = [
          {
            'User-Agent': 'v2rayN/6.42',
            'Accept': '*/*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Cache-Control': 'no-cache',
          },
          {
            'User-Agent': 'v2rayN/6.50',
            'Accept': '*/*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Cache-Control': 'no-cache',
          },
          {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
            'Accept': '*/*',
            'Accept-Language': 'zh-CN,zh;q=0.9',
            'Cache-Control': 'no-cache',
          },
        ];

        // 生成带防缓存参数的 URL 变体
        const makeBusted = (u: string) => {
          try {
            const tmp = new URL(u);
            tmp.searchParams.set('_r', Math.random().toString(36).slice(2));
            return tmp.toString();
          } catch {
            return u; // 如果 URL 无效，直接返回原始
          }
        };

        const urlVariants = [originalUrl, makeBusted(originalUrl)];

        let response: Response | null = null;
        let lastStatus: number | null = null;
        let lastError: string | null = null;

        // 尝试多策略请求（最多 headerSets.length * urlVariants.length 次）
        outer: for (const u of urlVariants) {
          for (const headers of headerSets) {
            try {
              response = await fetch(u, {
                method: 'GET',
                headers,
                // @ts-ignore cf options for workers
                cf: { cacheTtl: 0, cacheEverything: false },
              });
              lastStatus = response.status;

              // 如果不是 403/5xx，或是 200-299，则接受此响应
              if (response.ok) {
                break outer;
              }

              // 对于 403，尝试下一组策略
              if (response.status === 403) {
                continue; // 继续尝试下一组 headers/URL 变体
              }

              // 其他错误，记录后也允许后续尝试
              continue;
            } catch (e) {
              lastError = e instanceof Error ? e.message : '请求失败';
              // 继续尝试其他策略
              continue;
            }
          }
        }

        if (!response || !response.ok) {
          let errorMessage = lastStatus ? `HTTP ${lastStatus}` : (lastError || '连接失败');
          if (lastStatus === 403) {
            errorMessage = '403 - 访问被拒绝（可能来源限制/需要鉴权）';
          } else if (lastStatus === 404) {
            errorMessage = '404 - 链接不存在';
          } else if ((lastStatus || 0) >= 500) {
            errorMessage = `${lastStatus} - 服务器错误`;
          }
          console.log(`订阅无效 [${originalUrl}]: ${errorMessage}`);
          invalidUrls.push({ url: originalUrl, error: errorMessage });
          continue;
        }
        
        const content = await response.text();
        const contentLength = content.length;
        
        // 简单检查内容是否包含节点信息
        let hasNodes = false;
        let decodedContent = content;
        
        // 尝试 Base64 解码
        try {
          decodedContent = atob(content.trim());
        } catch {
          // 不是 Base64，使用原始内容
        }
        
        // 检查是否包含常见的节点协议或格式
        if (decodedContent.includes('proxies:') || 
            decodedContent.includes('vmess://') || 
            decodedContent.includes('vless://') || 
            decodedContent.includes('trojan://') || 
            decodedContent.includes('ss://') ||
            decodedContent.includes('hysteria://') ||
            decodedContent.includes('hysteria2://') ||
            decodedContent.includes('hy2://')) {
          hasNodes = true;
        }
        
        // 也检查 JSON 格式
        try {
          const jsonData = JSON.parse(decodedContent);
          if (jsonData.proxies && Array.isArray(jsonData.proxies)) {
            hasNodes = true;
          }
        } catch {
          // 不是 JSON 格式
        }
        
        if (contentLength > 0) {
          console.log(`订阅有效 [${originalUrl}]: ${contentLength} 字符, 包含节点: ${hasNodes}`);
          validUrls.push({ url: originalUrl, contentLength, hasNodes });
        } else {
          console.log(`订阅无效 [${originalUrl}]: 内容为空`);
          invalidUrls.push({ url: originalUrl, error: '内容为空' });
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : '连接失败';
        console.log(`订阅无效 [${originalUrl}]: ${errorMessage}`);
        invalidUrls.push({ url: originalUrl, error: errorMessage });
      }
    }
    
    console.log(`检查完成: ${validUrls.length} 个有效，${invalidUrls.length} 个无效`);

    return new Response(JSON.stringify({ 
      valid: validUrls,
      invalid: invalidUrls,
      summary: {
        total: urlsToProcess.length,
        valid: validUrls.length,
        invalid: invalidUrls.length
      }
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Check error:', error);
    const errorMessage = error instanceof Error ? error.message : '检查失败';
    
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

// Parse Clash YAML format
function parseClashFormat(content: string): ProxyNode[] {
  const nodes: ProxyNode[] = [];
  
  try {
    // Simple YAML parser for proxies section
    const lines = content.split('\n');
    let inProxies = false;
    let currentNode: any = null;
    
    for (const line of lines) {
      const trimmed = line.trim();
      
      if (trimmed === 'proxies:') {
        inProxies = true;
        continue;
      }
      
      if (!inProxies) continue;
      
      // Check if it's a new proxy entry
      if (trimmed.startsWith('- ')) {
        if (currentNode) {
          nodes.push(currentNode);
        }
        currentNode = {};
        const firstProp = trimmed.substring(2).trim();
        if (firstProp.includes(':')) {
          const [key, value] = firstProp.split(':').map(s => s.trim());
          currentNode[key] = parseYamlValue(value);
        }
      } else if (trimmed.includes(':') && currentNode) {
        const [key, value] = trimmed.split(':').map(s => s.trim());
        currentNode[key] = parseYamlValue(value);
      } else if (trimmed && !trimmed.startsWith('#')) {
        // End of proxies section
        break;
      }
    }
    
    if (currentNode) {
      nodes.push(currentNode);
    }
  } catch (error) {
    console.error('Clash parse error:', error);
  }
  
  return nodes;
}

// Parse V2Ray subscription format
function parseV2RayFormat(content: string): ProxyNode[] {
  const nodes: ProxyNode[] = [];
  const lines = content.split('\n').filter(line => line.trim());
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    try {
      if (trimmed.startsWith('vmess://')) {
        const decoded = atob(trimmed.substring(8));
        const vmess = JSON.parse(decoded);
        nodes.push({
          name: vmess.ps || vmess.add,
          type: 'vmess',
          server: vmess.add,
          port: parseInt(vmess.port),
          uuid: vmess.id,
          alterId: parseInt(vmess.aid || '0'),
          cipher: vmess.scy || 'auto',
          network: vmess.net || 'tcp',
          ...vmess
        });
      } else if (trimmed.startsWith('vless://')) {
        // Parse VLESS URL format
        const url = new URL(trimmed);
        const params = new URLSearchParams(url.search);
        nodes.push({
          name: decodeURIComponent(url.hash.substring(1)) || url.hostname,
          type: 'vless',
          server: url.hostname,
          port: parseInt(url.port || '443'),
          uuid: url.username,
          flow: params.get('flow') || '',
          network: params.get('type') || 'tcp',
        });
      } else if (trimmed.startsWith('trojan://')) {
        // Parse Trojan URL format
        const url = new URL(trimmed);
        nodes.push({
          name: decodeURIComponent(url.hash.substring(1)) || url.hostname,
          type: 'trojan',
          server: url.hostname,
          port: parseInt(url.port || '443'),
          password: url.username,
        });
      } else if (trimmed.startsWith('ss://')) {
        // Parse Shadowsocks URL format
        try {
          const encoded = trimmed.substring(5).split('#')[0];
          const decoded = atob(encoded);
          const [method, rest] = decoded.split(':');
          const [password, serverPort] = rest.split('@');
          const [server, port] = serverPort.split(':');
          const name = trimmed.includes('#') ? decodeURIComponent(trimmed.split('#')[1]) : server;
          
          nodes.push({
            name,
            type: 'ss',
            server,
            port: parseInt(port),
            cipher: method,
            password,
          });
        } catch {
          // Alternative SS format
          const url = new URL(trimmed);
          const decoded = atob(url.username);
          const [method, password] = decoded.split(':');
          nodes.push({
            name: decodeURIComponent(url.hash.substring(1)) || url.hostname,
            type: 'ss',
            server: url.hostname,
            port: parseInt(url.port || '443'),
            cipher: method,
            password,
          });
        }
      }
    } catch (error) {
      console.error(`Failed to parse line: ${trimmed}`, error);
    }
  }
  
  return nodes;
}

// Helper function to parse YAML values
function parseYamlValue(value: string): any {
  if (!value) return '';
  
  // Remove quotes if present
  if ((value.startsWith('"') && value.endsWith('"')) || 
      (value.startsWith("'") && value.endsWith("'"))) {
    return value.substring(1, value.length - 1);
  }
  
  // Check for boolean
  if (value === 'true') return true;
  if (value === 'false') return false;
  
  // Check for number
  if (!isNaN(Number(value))) {
    return Number(value);
  }
  
  return value;
}

// Check node connectivity
async function handleCheck(request: Request): Promise<Response> {
  try {
    const { nodes } = await request.json() as { nodes: ProxyNode[] };
    
    if (!nodes || !Array.isArray(nodes)) {
      return new Response(JSON.stringify({ error: '请提供节点列表' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check nodes in parallel with limit
    const BATCH_SIZE = 5;
    const results: CheckResult[] = [];
    
    for (let i = 0; i < nodes.length; i += BATCH_SIZE) {
      const batch = nodes.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(node => checkNode(node))
      );
      results.push(...batchResults);
    }

    return new Response(JSON.stringify({ results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Check error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : '检测失败' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}

// Check individual node
async function checkNode(node: ProxyNode): Promise<CheckResult> {
  const result: CheckResult = {
    name: node.name,
    type: node.type,
    server: node.server,
    port: node.port,
    status: 'checking',
  };

  try {
    // Try to connect to the server using TCP handshake simulation
    // Note: Direct TCP connection is not possible in Workers, so we'll use HTTP(S) as a proxy
    const startTime = Date.now();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

    // Try to make a simple HTTPS request to test connectivity
    const testUrl = `https://${node.server}:${node.port}`;
    
    try {
      const response = await fetch(testUrl, {
        method: 'HEAD',
        signal: controller.signal,
        // @ts-ignore - cf property exists in Cloudflare Workers
        cf: {
          connectTimeout: 5000,
        },
      });
      
      clearTimeout(timeoutId);
      const latency = Date.now() - startTime;
      
      // Even if we get an error response, the connection was established
      result.status = 'online';
      result.latency = latency;
    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      // Check if it's a connection error or just an HTTP error
      if (fetchError instanceof Error) {
        if (fetchError.name === 'AbortError') {
          result.status = 'offline';
          result.error = '连接超时';
        } else if (fetchError.message.includes('unreachable') || 
                   fetchError.message.includes('refused') ||
                   fetchError.message.includes('ERR_')) {
          result.status = 'offline';
          result.error = '无法连接';
        } else {
          // Connection was established but returned an error (which is fine for our test)
          const latency = Date.now() - startTime;
          result.status = 'online';
          result.latency = latency;
        }
      }
    }
  } catch (error) {
    result.status = 'offline';
    result.error = error instanceof Error ? error.message : '检测失败';
  }

  return result;
}
