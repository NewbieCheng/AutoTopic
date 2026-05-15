export const WORKFLOW_STEPS = ["采集和素材", "分析与选题", "业务融合", "内容生成", "发布分发", "监控互动", "复盘报告"];

export const THEME_PRESETS = [
  { id: 'slate', label: { 'zh-CN': '曜石黑', 'en-US': 'Obsidian', 'ja-JP': '黒曜石' }, accent: '#18181b', soft: '#f4f4f5', border: '#d4d4d8' },
  { id: 'blue', label: { 'zh-CN': '科技蓝', 'en-US': 'Tech Blue', 'ja-JP': 'テックブルー' }, accent: '#2563eb', soft: '#eff6ff', border: '#bfdbfe' },
  { id: 'emerald', label: { 'zh-CN': '增长绿', 'en-US': 'Growth Green', 'ja-JP': 'グロースグリーン' }, accent: '#059669', soft: '#ecfdf5', border: '#a7f3d0' },
  { id: 'rose', label: { 'zh-CN': '灵感红', 'en-US': 'Idea Rose', 'ja-JP': 'アイデアローズ' }, accent: '#e11d48', soft: '#fff1f2', border: '#fecdd3' },
  { id: 'amber', label: { 'zh-CN': '暖金', 'en-US': 'Warm Amber', 'ja-JP': 'ウォームアンバー' }, accent: '#d97706', soft: '#fffbeb', border: '#fde68a' },
];

export const LANGUAGE_OPTIONS = [
  { value: 'zh-CN', label: '简体中文' },
  { value: 'en-US', label: 'English' },
  { value: 'ja-JP', label: '日本語' },
];

export const USER_TIER_OPTIONS = [
  { value: 'trial', zh: '试用', en: 'Trial' },
  { value: 'pro', zh: 'Pro', en: 'Pro' },
  { value: 'admin', zh: '管理员', en: 'Admin' },
];

export const SOCIAL_SOURCE_OPTIONS = [
  { value: 'xiaohongshu', zh: '小红书', en: 'Xiaohongshu' },
  { value: 'douyin', zh: '抖音', en: 'Douyin' },
  { value: 'bilibili', zh: 'B站', en: 'Bilibili' },
  { value: 'weibo', zh: '微博', en: 'Weibo' },
  { value: 'zhihu', zh: '知乎', en: 'Zhihu' },
  { value: 'hotlist', zh: '全网热榜', en: 'Hotlist' },
  { value: 'url', zh: '指定网站', en: 'Custom URL' },
];

export const MODEL_OPTIONS = [
  { value: 'deepseek-v4-flash', label: 'DeepSeek V4 Flash', family: 'Other', intelligence: '高', userConfigured: true },
  { value: 'deepseek-v4-pro', label: 'DeepSeek V4 Pro', family: 'Other', intelligence: '超高', userConfigured: true },
  { value: 'qwen3-max', label: 'Qwen3 Max', family: 'Other', intelligence: '高', userConfigured: true },
  { value: 'kimi-k2.6', label: 'Kimi K2.6', family: 'Other', intelligence: '高', userConfigured: true },
  { value: 'autopic-5.5-low', label: '5.5 低', family: 'GPT-5.5', intelligence: '低' },
  { value: 'autopic-5.5-medium', label: '5.5 中', family: 'GPT-5.5', intelligence: '中' },
  { value: 'autopic-5.5-high', label: '5.5 高', family: 'GPT-5.5', intelligence: '高' },
  { value: 'autopic-5.5-ultra', label: '5.5 超高', family: 'GPT-5.5', intelligence: '超高' },
  { value: 'gpt-5.5', label: 'GPT-5.5', family: 'GPT-5.5', intelligence: '高' },
  { value: 'gpt-5.4', label: 'GPT-5.4', family: 'GPT-5.4', intelligence: '高' },
  { value: 'deepseek-r1', label: 'DeepSeek R1', family: 'Other', intelligence: '高', userConfigured: true },
];

export const INTELLIGENCE_OPTIONS = [
  { value: '低', zh: '低', en: 'Low', ja: '低' },
  { value: '中', zh: '中', en: 'Medium', ja: '中' },
  { value: '高', zh: '高', en: 'High', ja: '高' },
  { value: '超高', zh: '超高', en: 'Ultra', ja: '超高' },
];

export const PERMISSION_OPTIONS = [
  { value: 'default', zh: '默认权限', en: 'Default access' },
  { value: 'full', zh: '完全访问权限', en: 'Full access' },
  { value: 'readOnly', zh: '只读权限', en: 'Read only' },
];
