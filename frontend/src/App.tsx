import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Loader2, CheckCircle, XCircle, AlertCircle, Link, FileText, Copy, Clipboard } from 'lucide-react'
import axios from 'axios'

interface SubscriptionResult {
  url: string;
  contentLength?: number;
  hasNodes?: boolean;
  error?: string;
}

function App() {
  const [subscriptionUrls, setSubscriptionUrls] = useState('')
  const [validUrls, setValidUrls] = useState<SubscriptionResult[]>([])
  const [invalidUrls, setInvalidUrls] = useState<SubscriptionResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<{total: number, valid: number, invalid: number} | null>(null)

  // Worker URL - 在开发环境使用本地，生产环境使用自定义域名
  const WORKER_URL = import.meta.env.DEV 
    ? 'http://localhost:8787' 
    : 'https://proxycheckerapi.caigq.site'

  const handleCheck = async () => {
    if (!subscriptionUrls.trim()) {
      setError('请输入订阅链接')
      return
    }

    // 分割多个URL（支持换行、空格、逗号分隔）
    const urls = subscriptionUrls
      .split(/[\n\s,]+/)
      .map(url => url.trim())
      .filter(url => url && (url.startsWith('http://') || url.startsWith('https://')))

    if (urls.length === 0) {
      setError('请输入有效的订阅链接（以http://或https://开头）')
      return
    }

    setLoading(true)
    setError('')
    setValidUrls([])
    setInvalidUrls([])
    setSummary(null)

    try {
      const response = await axios.post(`${WORKER_URL}/api/parse`, {
        urls: urls
      })

      if (response.data.valid || response.data.invalid) {
        setValidUrls(response.data.valid || [])
        setInvalidUrls(response.data.invalid || [])
        setSummary(response.data.summary)
      }
    } catch (err: any) {
      setError(err.response?.data?.error || '检查订阅失败，请检查链接是否正确')
    } finally {
      setLoading(false)
    }
  }

  const getStatusIcon = (isValid: boolean) => {
    return isValid 
      ? <CheckCircle className="w-5 h-5 text-green-500" />
      : <XCircle className="w-5 h-5 text-red-500" />
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  }

  const copyToClipboard = async (text: string, type: string = '链接') => {
    try {
      await navigator.clipboard.writeText(text)
      // 简单的复制成功提示，可以后续用 toast 替换
      alert(`${type}已复制到剪贴板`)
    } catch (err) {
      console.error('复制失败:', err)
      alert('复制失败，请手动复制')
    }
  }

  const copyAllValidUrls = () => {
    const allUrls = validUrls.map(item => item.url).join(',')
    copyToClipboard(allUrls, '所有有效链接')
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 py-8">
      <div className="container mx-auto px-4 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-white mb-2">
            订阅链接有效性检查器
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            快速检查代理订阅链接是否有效，区分可用和不可用的链接
          </p>
          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-blue-700 text-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span className="font-medium">注意：</span>
            </div>
            <div className="mt-1 ml-6">
              当前仅支持 <strong>V2RayN</strong> 格式的订阅链接检查。部分订阅服务对 User-Agent 有严格限制，只允许特定客户端访问。
            </div>
          </div>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link className="w-5 h-5" />
              订阅链接检查
            </CardTitle>
            <CardDescription>
              输入你的 V2RayN 订阅链接进行有效性检查（支持多个链接，每行一个）
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="space-y-2">
                <textarea
                  className="w-full min-h-[100px] px-3 py-2 text-sm rounded-md border border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  placeholder="https://example.com/subscribe1&#10;https://example.com/subscribe2&#10;https://example.com/subscribe3"
                  value={subscriptionUrls}
                  onChange={(e) => setSubscriptionUrls(e.target.value)}
                  disabled={loading}
                />
                <Button 
                  onClick={handleCheck} 
                  disabled={loading}
                  className="w-full"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      检查中
                    </>
                  ) : (
                    '开始检查'
                  )}
                </Button>
              </div>

              {summary && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-md text-blue-600 text-sm">
                  检查完成：共 {summary.total} 个链接，{summary.valid} 个有效，{summary.invalid} 个无效
                </div>
              )}


              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-600 text-sm">
                  {error}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {(validUrls.length > 0 || invalidUrls.length > 0) && (
          <div className="space-y-6">
            {/* 有效链接 */}
            {validUrls.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-green-600">
                      <CheckCircle className="w-5 h-5" />
                      有效链接 ({validUrls.length}个)
                    </span>
                    <Button 
                      onClick={copyAllValidUrls}
                      size="sm"
                      variant="outline"
                      className="flex items-center gap-2 text-green-600 border-green-200 hover:bg-green-50"
                    >
                      <Clipboard className="w-4 h-4" />
                      复制全部
                    </Button>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {validUrls.map((result, index) => (
                      <div 
                        key={index} 
                        className="flex items-center justify-between p-3 bg-green-50 rounded-lg border border-green-200"
                      >
                        <div className="flex items-center gap-3 flex-1">
                          {getStatusIcon(true)}
                          <div className="flex-1">
                            <div className="font-medium text-gray-900 text-sm break-all">
                              {result.url}
                            </div>
                            <div className="text-sm text-gray-500 mt-1">
                              大小: {result.contentLength ? formatFileSize(result.contentLength) : 'N/A'}
                              {result.hasNodes !== undefined && (
                                <span className="ml-2">
                                  {result.hasNodes ? (
                                    <span className="inline-flex items-center gap-1 text-green-600">
                                      <FileText className="w-3 h-3" />
                                      包含节点
                                    </span>
                                  ) : (
                                    <span className="text-amber-600">未检测到节点</span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <Button
                          onClick={() => copyToClipboard(result.url)}
                          size="sm"
                          variant="ghost"
                          className="ml-2 text-green-600 hover:bg-green-100"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            
            {/* 无效链接 */}
            {invalidUrls.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-red-600">
                    <XCircle className="w-5 h-5" />
                    无效链接 ({invalidUrls.length}个)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {invalidUrls.map((result, index) => (
                      <div 
                        key={index} 
                        className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200"
                      >
                        <div className="flex items-center gap-3">
                          {getStatusIcon(false)}
                          <div className="flex-1">
                            <div className="font-medium text-gray-900 text-sm break-all">
                              {result.url}
                            </div>
                            <div className="text-sm text-red-600 mt-1">
                              {result.error}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default App
