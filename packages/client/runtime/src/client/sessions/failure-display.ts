/**
 * Convert a durable failure into copy that is safe to expose in the GUI.
 * @param failure - Failure value preserved by the session event.
 * @returns Display-safe copy for client projections.
 */

/**
 * Chinese-friendly copy per stable LlmError code. The harness classifies
 * provider failures into stable codes (dsh-llm / adapters), so this map stays
 * stable across providers and never parses free-form text. `AUTH` deliberately
 * shows fixed copy: provider auth messages may echo a masked or partially
 * preserved credential, so the raw diagnostic stays in the session log and is
 * never projected into UI state.
 */
const FAILURE_COPY: Record<string, string> = {
  QUOTA: '余额不足：模型服务商的账户余额或配额已用完，请充值或等待配额恢复后重试。',
  RATE_LIMIT: '请求过于频繁，被模型服务商限流，请稍等片刻再试。',
  AUTH: 'API Key 无效或已过期，请在设置中检查模型服务商的密钥。',
  INVALID_CREDENTIAL: '凭据无效：请在设置中检查模型服务商的密钥配置。',
  MISSING_CREDENTIAL: '缺少凭据：尚未配置模型服务商的 API Key，请在设置中补充。',
  TIMEOUT: '模型请求超时，请稍后重试。',
  TRANSPORT: '无法连接模型服务（网络或代理问题），请检查网络后重试。',
  CONTEXT_WINDOW_EXCEEDED: '上下文超出模型最大长度，请精简对话或先压缩上下文再继续。',
  INVALID_REQUEST: '请求参数无效，模型服务拒绝了本次请求。',
  SERVER: '模型服务端暂时出错，请稍后重试。',
  ABORTED: '请求已取消。',
  EMPTY_RESPONSE: '模型没有返回有效内容，请重试。',
  NO_ADAPTER: '没有可用的模型适配器，请检查模型服务商配置。',
  MODEL_UNAVAILABLE: '当前模型或服务商不可用，请在设置中更换模型。',
  SETTINGS_NOT_EXPOSED: '该设置项未开放给界面配置，请在配置文件里修改。',
}

/** Keyword fallback for unrecognized codes: classify the raw provider text. */
function classifyFailureMessage(text: string): string {
  const t = text.toLowerCase()
  if (/insufficient[\s_-]+(?:quota|balance|credits?)|insufficient\b[^.]{0,40}\b(?:balance|quota|credits?)|exceed(?:ed|s)?[\s_-]+(?:(?:your|the)[\s_-]+)?(?:current[\s_-]+)?quota|quota[\s_-]+(?:exceeded|exhausted|reached)|balance[\s_-]+(?:insufficient|exhausted|depleted)|out[\s_-]+of[\s_-]+(?:credits?|budget)|\b402\b/i.test(t)) {
    return '余额不足：模型服务商的账户余额或配额已用完，请充值或等待配额恢复后重试。'
  }
  if (/rate[\s_-]*limit|too many requests|\b429\b/i.test(t)) return '请求过于频繁，被模型服务商限流，请稍等片刻再试。'
  if (/unauthorized|authentication|invalid[\s_-]*api[\s_-]*key|\b401\b|\b403\b/i.test(t)) return 'API Key 无效或已过期，请在设置中检查模型服务商的密钥。'
  if (/tim(?:e|ed)[\s_-]*out|\b504\b/i.test(t)) return '模型请求超时，请稍后重试。'
  if (/fetch failed|econnrefused|enotfound|enetunreach|econnreset|certificate|proxy|network/i.test(t)) return '无法连接模型服务（网络或代理问题），请检查网络后重试。'
  if (/context[\s_-]*(?:length|window)|maximum context|too (?:long|large) for/i.test(t)) return '上下文超出模型最大长度，请精简对话或先压缩上下文再继续。'
  if (/server error|internal server|\b500\b|\b502\b|\b503\b/i.test(t)) return '模型服务端暂时出错，请稍后重试。'
  return ''
}

/**
 * Raw (English) message of a durable failure, for a UI technical-detail fold.
 * The friendly copy above is what users see by default; logs and archives keep
 * the original message, and this lets a UI surface expose it on demand.
 */
export function failureDetail(failure: unknown): string {
  if (failure === null || typeof failure !== 'object') return ''
  const record = failure as { message?: unknown }
  return typeof record.message === 'string' ? record.message : ''
}

export function displayFailureMessage(failure: unknown): string {
  if (failure === null || typeof failure !== 'object') return String(failure)
  const record = failure as { code?: unknown; message?: unknown }
  if (typeof record.code === 'string' && Object.prototype.hasOwnProperty.call(FAILURE_COPY, record.code)) {
    return FAILURE_COPY[record.code]
  }
  if (typeof record.message === 'string') {
    const classified = classifyFailureMessage(record.message)
    if (classified !== '') return classified
    return record.message
  }
  return JSON.stringify(failure)
}
