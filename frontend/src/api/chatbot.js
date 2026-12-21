const API_BASE = '/api';

export async function fetchChatbotFaqs() {
  const response = await fetch(`${API_BASE}/chatbot/faqs`);
  const result = await response.json();
  if (!response.ok || result?.success === false) {
    throw new Error(result?.message || 'Failed to fetch FAQs');
  }
  return result.data.faqs;
}

export async function fetchChatbotTools() {
  const response = await fetch(`${API_BASE}/chatbot/tools`);
  const result = await response.json();
  if (!response.ok || result?.success === false) {
    throw new Error(result?.message || 'Failed to fetch tools');
  }
  return result.data.tools;
}

export async function queryChatbot(toolId, faqType) {
  const response = await fetch(`${API_BASE}/chatbot/query`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool_id: toolId, faq_type: faqType }),
  });
  const result = await response.json();
  if (!response.ok || result?.success === false) {
    throw new Error(result?.message || result?.error || 'Query failed');
  }
  return result.data;
}