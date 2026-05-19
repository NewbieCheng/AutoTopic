import type { ModelConfig, ModelSettings } from '../../shared/contracts';

const MODEL_SETTINGS_KEY = 'autopic.modelSettings';

const DEFAULT_CONFIGS: ModelConfig[] = [
  { id: '1', name: 'DeepSeek (V4 Flash · 1M)', provider: 'custom_openai', baseUrl: 'https://api.deepseek.com', apiKey: '', model: 'deepseek-v4-flash' },
  { id: '2', name: 'DeepSeek (V4 Pro · 1M)', provider: 'custom_openai', baseUrl: 'https://api.deepseek.com', apiKey: '', model: 'deepseek-v4-pro' },
  { id: '3', name: 'OpenAI (GPT-5.2)', provider: 'custom_openai', baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-5.2' },
  { id: '4', name: 'Anthropic (Claude Sonnet 4)', provider: 'custom_anthropic', baseUrl: 'https://api.anthropic.com', apiKey: '', model: 'claude-sonnet-4-20250514' }
];

export function getDefaultModelSettings(): ModelSettings {
  return { configs: DEFAULT_CONFIGS, activeId: DEFAULT_CONFIGS[0].id, smartRouting: true };
}

export function loadModelSettings(): ModelSettings {
  try {
    const raw = localStorage.getItem(MODEL_SETTINGS_KEY);
    if (!raw) return getDefaultModelSettings();
    const parsed = JSON.parse(raw);
    return normalizeModelSettings(parsed);
  } catch {
    return getDefaultModelSettings();
  }
}

export function saveModelSettings(settings: ModelSettings): ModelSettings {
  const normalized = normalizeModelSettings(settings);
  localStorage.setItem(MODEL_SETTINGS_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new CustomEvent('autopic:modelSettingsChanged', { detail: normalized }));
  return normalized;
}

export function normalizeModelSettings(input: Partial<ModelSettings> | null | undefined): ModelSettings {
  const defaults = getDefaultModelSettings();
  const baseConfigs = Array.isArray(input?.configs) && input?.configs.length
    ? input.configs.map((config, index) => ({
        id: String(config?.id || Date.now() + index),
        name: String(config?.name || `模型配置 ${index + 1}`),
        provider: (config?.provider === 'custom_anthropic' ? 'custom_anthropic' : 'custom_openai') as ModelConfig['provider'],
        baseUrl: String(config?.baseUrl || ''),
        apiKey: String(config?.apiKey || ''),
        model: String(config?.model || '')
      }))
    : defaults.configs;
  const configs = migratePresetConfigs(baseConfigs);
  const activeId = configs.some((config) => config.id === input?.activeId) ? String(input?.activeId) : configs[0]?.id || '';
  return {
    configs,
    activeId: preferFlashDefault(configs, activeId),
    smartRouting: input?.smartRouting ?? defaults.smartRouting
  };
}

export function getActiveModelConfig(settings: ModelSettings): ModelConfig | undefined {
  return settings.configs.find((config) => config.id === settings.activeId) || settings.configs[0];
}

export function validateInsightModelConfig(config?: ModelConfig): string {
  if (!config) return '未找到默认模型配置。';
  if (config.provider !== 'custom_openai') return '当前默认模型不是 OpenAI 兼容配置，暂不支持用于智能洞察。';
  if (!config.baseUrl.trim()) return '默认模型缺少 Base URL。';
  if (!config.apiKey.trim()) return '默认模型缺少 API Key。';
  if (!config.model.trim()) return '默认模型缺少 Model ID。';
  return '';
}

function migratePresetConfigs(configs: ModelConfig[]): ModelConfig[] {
  const current = [...configs];
  const legacyAliases = new Map([
    ['OpenAI (GPT-4o)', DEFAULT_CONFIGS[2]],
    ['DeepSeek (V3-Chat)', DEFAULT_CONFIGS[0]],
    ['DeepSeek (R1-Reasoning)', DEFAULT_CONFIGS[1]],
    ['Anthropic (Claude-3.5)', DEFAULT_CONFIGS[3]],
  ]);
  for (let index = 0; index < current.length; index += 1) {
    const config = current[index];
    const preset = legacyAliases.get(config.name);
    if (!preset) continue;
    current[index] = {
      ...preset,
      id: config.id,
      apiKey: config.apiKey,
      baseUrl: config.baseUrl?.trim() || preset.baseUrl
    };
  }
  const knownModels = new Set(current.map((config) => config.model));
  for (const preset of DEFAULT_CONFIGS) {
    if (!knownModels.has(preset.model)) current.push(preset);
  }
  return current;
}

function preferFlashDefault(configs: ModelConfig[], fallbackId: string): string {
  const flash = configs.find((config) => config.model === 'deepseek-v4-flash');
  return flash?.id || fallbackId;
}
