import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Send,
  Sparkles,
  Bot,
  ExternalLink,
  BookOpen,
  ArrowRight,
  RotateCcw,
  Compass,
  CalendarCheck,
  Star,
  BrainCircuit,
  FileText,
  Link2,
  Video,
} from 'lucide-react';
import { fetchChatbotFaqs, fetchChatbotTools, queryChatbot } from '../api/chatbot';

export function HubAssistant({ user }) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'bot',
      isWelcomeHero: true,
      text: "Welcome to the **Highspring Digital Solutions Hub** AI Assistant. I can provide instant overviews of our internal applications, direct you to official enterprise operations manuals, or guide you through candidate scheduling and rating workflows.",
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [faqs, setFaqs] = useState([]);
  const [tools, setTools] = useState([]);
  const [toolsLoaded, setToolsLoaded] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const toolMenuSentRef = useRef(false);

  // Auto-scroll on new messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [messages, isOpen, isTyping]);

  // Global keyboard listener for Esc to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Fetch FAQs and tools on mount
  useEffect(() => {
    let cancelled = false;
    const loadData = async () => {
      try {
        const [faqsData, toolsData] = await Promise.all([
          fetchChatbotFaqs(),
          fetchChatbotTools(),
        ]);
        if (!cancelled) {
          setFaqs(faqsData);
          setTools(toolsData);
          setToolsLoaded(true);
        }
      } catch (error) {
        console.error('Failed to load chatbot data:', error);
        if (!cancelled) {
          setToolsLoaded(true);
        }
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Offer clickable tool options once tools are loaded and the chat is open.
  // Resets when chat closes so the tool menu reappears on every open / refresh.
  useEffect(() => {
    if (!isOpen) {
      toolMenuSentRef.current = false;
      return;
    }
    if (toolsLoaded && tools.length > 0 && !toolMenuSentRef.current) {
      toolMenuSentRef.current = true;
      sendToolOptions();
    }
  }, [isOpen, toolsLoaded, tools.length]);

  // Map FAQ key to label for display
  const getFaqLabel = (key) => {
    const faq = faqs.find((f) => f.key === key);
    return faq?.label || key;
  };

  // Map tool ID to tool object
  const getToolById = (id) => tools.find((t) => t.id === id);

  const uid = () => Math.random().toString(36).slice(2);

  const isDemoUser = user?.rawRole === 'DEMO_USER';

  const pickUrl = (realUrl, demoUrl) => (isDemoUser ? demoUrl : realUrl);

  // Build clickable action links from a query response
  const buildToolActions = (data, faqType) => {
    const actions = [];
    if (faqType === 'video_demo') {
      if (data.video_url)
        actions.push({ type: 'tool', label: 'Watch video demo', subtitle: 'Video link', url: data.video_url });
    } else if (faqType === 'tool_overview') {
      const link = pickUrl(data.link, data.demo_link);
      if (link) actions.push({ type: 'tool', label: 'Open tool / demo link', subtitle: 'Direct link', url: link });
      if (data.video_url) actions.push({ type: 'tool', label: 'Watch video demo', subtitle: 'Video link', url: data.video_url });
      if (data.user_guide_url) actions.push({ type: 'manual', label: 'Open user guide', subtitle: 'Documentation', url: data.user_guide_url });
    }
    return actions;
  };

  const buildToolText = (data, faqType) => {
    const name = data.tool_name || data.name || 'This tool';
    if (faqType === 'video_demo') {
      return data.video_url
        ? `### ${name} — Video demo\n\nHere is the video demo link:`
        : `### ${name}\n\nNo video demo is available for this tool.`;
    }
    const parts = [`### ${name} — Demo / overview`];
    const link = pickUrl(data.link, data.demo_link);
    if (link) parts.push(`**Tool / demo link:** ${link}`);
    else if (isDemoUser) parts.push('**Demo link:** Not configured for this tool.');
    if (data.video_url) parts.push(`**Video demo:** ${data.video_url}`);
    if (data.user_guide_url) parts.push(`**User guide:** ${data.user_guide_url}`);
    return parts.join('\n\n');
  };

  // Ask the user which tool they want links for, as clickable chatbot options
  const sendToolOptions = () => {
    if (!toolsLoaded || tools.length === 0) return;
    const quickReplies = tools.map((t) => ({
      id: `tool-${t.id}`,
      label: t.name,
      toolId: t.id,
      onClick: () => handleToolSelect(t.id, t.name),
    }));
    setMessages((prev) => [
      ...prev,
      {
        id: uid(),
        sender: 'bot',
        text: 'Here are the available tools. Pick one to get its demo and video links.',
        quickReplies,
      },
    ]);
  };

  // Handle a tool being clicked in the chatbot
  const handleToolSelect = (toolId, toolName) => {
    setMessages((prev) => [
      ...prev,
      { id: uid(), sender: 'user', text: toolName },
      {
        id: uid(),
        sender: 'bot',
        text: `You picked **${toolName}**. What do you need?`,
        quickReplies: [
          { id: `video-${toolId}`, label: '🎥 Video demo URL', faqType: 'video_demo', toolId, onClick: () => fetchToolUrls(toolId, 'video_demo', toolName) },
          { id: `overview-${toolId}`, label: '🔗 Demo / overview URL', faqType: 'tool_overview', toolId, onClick: () => fetchToolUrls(toolId, 'tool_overview', toolName) },
        ],
      },
    ]);
  };

  // Fetch URLs for the chosen tool and reply in-chat
  const fetchToolUrls = async (toolId, faqType, toolName) => {
    setIsTyping(true);
    try {
      const data = await queryChatbot(Number(toolId), faqType);
      const actions = buildToolActions(data, faqType);
      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          sender: 'bot',
          text: buildToolText(data, faqType),
          actions,
        },
      ]);
    } catch (error) {
      console.error('Chatbot tool URL fetch failed:', error);
      setMessages((prev) => [
        ...prev,
        {
          id: uid(),
          sender: 'bot',
          text: `### Error\n\nUnable to fetch URLs for ${toolName}. Please try again.`,
          actions: [],
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  // Map user query to FAQ type
  const mapQueryToFaqType = (query) => {
    const q = query.toLowerCase().trim();
    
    // Video walkthroughs are distinct from the role-specific tool demo link.
    if (q.includes('video') || q.includes('walkthrough')) {
      return 'video_demo';
    }

    if (q.includes('demo')) return 'tool_overview';
    
    // User guide / manual
    if (
      q.includes('manual') ||
      q.includes('guide') ||
      q.includes('docs') ||
      q.includes('documentation') ||
      q.includes('user manual')
    ) {
      return 'user_guide';
    }
    
    // Tool overview
    if (
      q.includes('overview') ||
      q.includes('what does this app do') ||
      q.includes('what is this') ||
      q.includes('about') ||
      q.includes('purpose') ||
      q.includes('all apps') ||
      q.includes('capabilities')
    ) {
      return 'tool_overview';
    }
    
    // POC contact
    if (
      q.includes('poc') ||
      q.includes('point of contact') ||
      q.includes('contact') ||
      q.includes('owner') ||
      q.includes('who owns')
    ) {
      return 'poc_contact';
    }
    
    // Interview tool queries
    if (q.includes('interview') || q.includes('scheduling') || q.includes('schedule') || q.includes('calendar')) {
      return 'tool_overview'; // Will be handled with tool detection
    }
    
    // Rating tool queries
    if (q.includes('rating') || q.includes('ratting') || q.includes('performance') || q.includes('score') || q.includes('eval')) {
      return 'tool_overview';
    }
    
    // HAT/Assessment queries
    if (q.includes('assessment') || q.includes('hiring') || q.includes('evaluat') || q.includes('test') || q.includes('hat')) {
      return 'tool_overview';
    }
    
    return null;
  };

  // Detect which tool the user is asking about
  const detectToolId = (query) => {
    const q = query.toLowerCase().trim();

    // Keyword patterns → substrings to look for in actual tool names
    const keywordMap = [
      {
        keywords: [/staffing|interview|scheduling|schedule|calendar|candidate/],
        nameMatch: ['staffing', 'interview'],
      },
      {
        keywords: [/rating|ratting|performance|evaluation|score|eval|scorecard/],
        nameMatch: ['performance', 'evaluation', 'rating', 'eval'],
      },
      {
        keywords: [/hat|assessment|recruitment|hiring|talent|evaluat|test/],
        nameMatch: ['recruitment', 'assessment', 'hat', 'hiring'],
      },
      // Direct aliases users may type
      { keywords: [/teamsphere/], nameMatch: ['teamshpere'] },
      { keywords: [/eval.tool/], nameMatch: ['eval tool'] },
    ];

    for (const { keywords, nameMatch } of keywordMap) {
      if (keywords.some((p) => p.test(q))) {
        const matchedTool = tools.find((t) =>
          nameMatch.some((n) => t.name.toLowerCase().includes(n))
        );
        if (matchedTool) return matchedTool.id;
      }
    }

    // Fallback: direct substring match on tool names/descriptions/capabilities
    const matchedTool = tools.find((t) =>
      t.name.toLowerCase().includes(q) ||
      (t.description && t.description.toLowerCase().includes(q)) ||
      (t.capabilities && t.capabilities.some((c) => c.toLowerCase().includes(q)))
    );
    return matchedTool?.id;
  };

  const generateBotResponse = async (query) => {
    const q = query.toLowerCase().trim();
    const faqType = mapQueryToFaqType(query);
    const toolId = detectToolId(query);

    // If a tool was matched, resolve the FAQ type (default to tool_overview which
    // returns all URLs including video, link, and user guide) and call API
    let resolvedFaqType = faqType;
    if (!resolvedFaqType && toolId && toolsLoaded) {
      resolvedFaqType = /video|walkthrough/.test(q) ? 'video_demo' : 'tool_overview';
    }

    // If we have a tool and a FAQ type, call the API
    if (resolvedFaqType && toolId && toolsLoaded) {
      try {
        setIsTyping(true);
        const data = await queryChatbot(toolId, resolvedFaqType);
        setIsTyping(false);
        
        // Format response based on FAQ type
        switch (resolvedFaqType) {
          case 'video_demo':
            return {
              text: data.video_url 
                ? `### ${data.tool_name} - Video Demo\n\n**Video URL:** ${data.video_url}`
                : `### ${data.tool_name}\n\nNo video demo is available for this tool.`,
              actions: data.video_url ? [{
                type: 'tool',
                label: 'Watch Video Demo',
                subtitle: 'Opens in new tab',
                url: data.video_url,
              }] : [],
            };
            
          case 'user_guide':
            return {
              text: data.user_guide_url
                ? `### ${data.tool_name} - User Guide\n\n**Guide URL:** ${data.user_guide_url}`
                : `### ${data.tool_name}\n\nNo user guide is available for this tool.`,
              actions: data.user_guide_url ? [{
                type: 'manual',
                label: 'Open User Guide',
                subtitle: 'Official Documentation',
                url: data.user_guide_url,
              }] : [],
            };
            
          case 'tool_overview':
            const parts = [`### ${data.name}\n`];
            if (data.description) parts.push(`**Description:** ${data.description}\n`);
            const toolLink = pickUrl(data.link, data.demo_link);
            if (toolLink) parts.push(`**${isDemoUser ? 'Demo' : 'Tool'} URL:** ${toolLink}\n`);
            else if (isDemoUser) parts.push('**Demo link:** Not configured for this tool.\n');
            if (data.video_url) parts.push(`**Video Demo:** ${data.video_url}\n`);
            if (data.user_guide_url) parts.push(`**User Guide:** ${data.user_guide_url}\n`);
            parts.push(`**Status:** ${data.is_product_live ? 'Live' : data.is_upcoming ? 'Coming Soon' : 'Inactive'}`);
            
            const actions = [];
            if (toolLink) {
              actions.push({
                type: 'tool',
                label: isDemoUser ? `Open ${data.name} demo` : `Launch ${data.name}`,
                subtitle: isDemoUser ? 'Demo link' : 'Direct SSO Hand-off',
                url: toolLink,
              });
            }
            if (data.video_url) {
              actions.push({
                type: 'tool',
                label: 'Watch Video Demo',
                subtitle: 'Video Walkthrough',
                url: data.video_url,
              });
            }
            if (data.user_guide_url) {
              actions.push({
                type: 'manual',
                label: 'Open User Guide',
                subtitle: 'Official Documentation',
                url: data.user_guide_url,
              });
            }
            
            return {
              text: parts.join('\n'),
              actions,
            };
            
          case 'poc_contact':
            if (data.poc) {
              return {
                text: `### ${data.tool_name} - Point of Contact\n\n**POC:** ${data.poc.name}\n**Email:** ${data.poc.hs_email_id}`,
                actions: [{
                  type: 'tool',
                  label: `Contact ${data.poc.name}`,
                  subtitle: data.poc.hs_email_id,
                  url: `mailto:${data.poc.hs_email_id}`,
                }],
              };
            } else {
              return {
                text: `### ${data.tool_name}\n\nNo point of contact is assigned for this tool.`,
                actions: [],
              };
            }
            
          default:
            break;
        }
      } catch (error) {
        setIsTyping(false);
        console.error('Chatbot query failed:', error);
        return {
          text: `### Error\n\nUnable to fetch information. Please try again later.`,
          actions: [],
        };
      }
    }
    
    // Fallback: Show available FAQs and tools as quick replies
    const quickReplies = [
      ...faqs.map((f) => f.label),
      ...tools.slice(0, 3).map((t) => ({
        id: `tool-${t.id}`,
        label: `${t.name} Overview`,
        toolId: t.id,
        onClick: () => handleToolSelect(t.id, t.name),
      })),
    ].slice(0, 6);
    
    return {
      text: `### How can I assist you?\n\nI can help you with information about our internal tools. Try asking about:\n\n${faqs.map((f) => `• **${f.label}** - ${f.description}`).join('\n')}\n\nOr ask about a specific tool: ${tools.map((t) => t.name).join(', ')}.`,
      quickReplies,
    };
  };

  const handleSend = (textToSend) => {
    const text = textToSend || inputValue;
    if (!text.trim()) return;

    const userMsg = {
      id: Date.now().toString(),
      sender: 'user',
      text: text,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsTyping(true);

    // Process response asynchronously
    generateBotResponse(text).then((botResponse) => {
      const botMsg = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        ...botResponse,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsTyping(false);
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const resetChat = () => {
    toolMenuSentRef.current = false;
    setMessages([
      {
        id: 'welcome',
        sender: 'bot',
        isWelcomeHero: true,
        text: "Welcome to the **Highspring Digital Solutions Hub** AI Assistant. I can provide instant overviews of our internal applications, direct you to official enterprise operations manuals, or guide you through candidate scheduling and rating workflows.",
      },
    ]);
  };

  return (
    <>
      {/* Executive Floating Launcher Button */}
      {!isOpen && user && (
        <button
          type="button"
          className="bot-launcher"
          onClick={() => setIsOpen(true)}
          aria-label="Open chatbot"
          title="Open chatbot"
        >
          <Bot size={20} />
        </button>
      )}

      {/* Luxury Copilot Floating Window */}
      {isOpen && (
        <aside
          className="bot-copilot-window"
          role="dialog"
          aria-labelledby="copilot-title"
          aria-modal="false"
        >
          {/* Top Iridescent Ambient Light Edge */}
          <div className="copilot-top-edge" aria-hidden="true" />

          {/* Copilot Header */}
          <div className="copilot-header">
            <div className="copilot-header-brand">
              <div className="copilot-emblem-wrap">
                <Sparkles size={18} className="copilot-sparkle-icon" />
                <span className="copilot-beacon-pulse" />
              </div>
              <div className="copilot-title-group">
                <div className="copilot-title-row">
                  <h3 id="copilot-title" className="copilot-title">
                    Highspring Assistant
                  </h3>
                  <span className="copilot-badge">AI COPILOT</span>
                </div>
                <span className="copilot-meta">Enterprise Knowledge & Operations</span>
                {user?.rawRole === 'DEMO_USER' && (
                  <span className="copilot-demo-badge">Demo User</span>
                )}
              </div>
            </div>

            <div className="copilot-header-actions">
              <button
                type="button"
                className="copilot-icon-btn"
                onClick={resetChat}
                title="Reset conversation"
                aria-label="Reset chat"
              >
                <RotateCcw size={15} />
              </button>
              <button
                type="button"
                className="copilot-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Close assistant (Esc)"
                aria-label="Close assistant"
              >
                <X size={17} />
              </button>
            </div>
          </div>

          {/* Tool chatbot options are sent as messages once tools load */}

          {/* Messages Stream */}
          <div className="copilot-stream">
            {messages.map((msg) => (
              <div key={msg.id} className={`copilot-msg-row ${msg.sender === 'user' ? 'msg-is-user' : 'msg-is-bot'}`}>
                {msg.sender === 'bot' && (
                  <div className="copilot-avatar-circle" aria-hidden="true">
                    <Bot size={15} />
                  </div>
                )}

                <div className="copilot-bubble-card">
                  {/* Optional Welcome Hero Card inside chat */}
                  {msg.isWelcomeHero && (
                    <div className="copilot-welcome-card">
                      <div className="welcome-tag">
                        <Compass size={13} />
                        <span>INTELLIGENT WORKFLOW COPILOT</span>
                      </div>
                      <h4 className="welcome-heading">How can I assist your workflow today?</h4>
                      <div className="welcome-quick-grid">
                        <button
                          type="button"
                          className="welcome-grid-btn"
                          onClick={() => handleSend("User manuals & guides")}
                        >
                          <BookOpen size={16} className="btn-icon-cyan" />
                          <div className="btn-text-wrap">
                            <span className="btn-primary-text">Operations Manuals</span>
                            <span className="btn-secondary-text">Google Docs Guides</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="welcome-grid-btn"
                          onClick={() => handleSend("What does this app do?")}
                        >
                          <Compass size={16} className="btn-icon-indigo" />
                          <div className="btn-text-wrap">
                            <span className="btn-primary-text">App Overview</span>
                            <span className="btn-secondary-text">Capabilities & Tools</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="welcome-grid-btn"
                          onClick={() => handleSend("Interview Scheduling Guide")}
                        >
                          <CalendarCheck size={16} className="btn-icon-cyan" />
                          <div className="btn-text-wrap">
                            <span className="btn-primary-text">Interview Hub</span>
                            <span className="btn-secondary-text">Panel & Calendar Sync</span>
                          </div>
                        </button>

                        <button
                          type="button"
                          className="welcome-grid-btn"
                          onClick={() => handleSend("Rating Tool Guide")}
                        >
                          <Star size={16} className="btn-icon-amber" />
                          <div className="btn-text-wrap">
                            <span className="btn-primary-text">Rating Tool</span>
                            <span className="btn-secondary-text">Scorecards & Normalization</span>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Message Content */}
                  <div className="copilot-body-text">
                    {msg.text.split('\n').map((line, i) => {
                      if (line.startsWith('### ')) {
                        return (
                          <h4 key={i} className="copilot-heading-3">
                            {line.replace(/^###\s*/, '')}
                          </h4>
                        );
                      }
                      if (line.startsWith('• ') || line.startsWith('- ')) {
                        return (
                          <div key={i} className="copilot-bullet">
                            <span className="copilot-bullet-dot" />
                            <span>{renderFormattedText(line.replace(/^[•-]\s*/, ''))}</span>
                          </div>
                        );
                      }
                      if (/^\d+\.\s/.test(line)) {
                        return (
                          <div key={i} className="copilot-numbered-line">
                            <span className="copilot-number-badge">{line.match(/^\d+/)[0]}</span>
                            <span>{renderFormattedText(line.replace(/^\d+\.\s*/, ''))}</span>
                          </div>
                        );
                      }
                      return (
                        <p key={i} className="copilot-paragraph">
                          {renderFormattedText(line)}
                        </p>
                      );
                    })}
                  </div>

                  {/* Direct Action Cards */}
                  {msg.actions && msg.actions.length > 0 && (
                    <div className="copilot-action-cards-grid">
                      {msg.actions.map((act, idx) => (
                        <a
                          key={idx}
                          href={act.url}
                          target={act.type === 'manual' ? '_blank' : '_self'}
                          rel={act.type === 'manual' ? 'noopener noreferrer' : undefined}
                          className={`copilot-action-card ${act.type === 'manual' ? 'action-is-manual' : 'action-is-tool'}`}
                        >
                          <div className="action-card-lead">
                            {act.type === 'manual' ? (
                              <div className="action-icon-badge badge-manual">
                                <BookOpen size={16} />
                              </div>
                            ) : (
                              <div className="action-icon-badge badge-tool">
                                <ArrowRight size={16} />
                              </div>
                            )}
                            <div className="action-card-text">
                              <span className="action-card-title">{act.label}</span>
                              {act.subtitle && (
                                <span className="action-card-sub">{act.subtitle}</span>
                              )}
                            </div>
                          </div>
                          <div className="action-card-tail">
                            {act.type === 'manual' ? (
                              <span className="gdoc-pill">
                                Google Docs ↗
                              </span>
                            ) : (
                              <span className="launch-pill">
                                Open Portal →
                              </span>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Suggestion Chips */}
                  {msg.quickReplies && (
                    <div className="copilot-chips-cluster">
                      {msg.quickReplies.map((chip, idx) => {
                        const isObject = chip && typeof chip === 'object';
                        const label = isObject ? chip.label : chip;
                        const onClick = isObject ? chip.onClick : () => handleSend(chip);
                        return (
                          <button
                            key={idx}
                            type="button"
                            className="copilot-chip"
                            onClick={onClick}
                          >
                            <span>{label}</span>
                            <ArrowRight size={11} className="chip-arrow" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isTyping && (
              <div className="copilot-msg-row msg-is-bot">
                <div className="copilot-avatar-circle" aria-hidden="true">
                  <Bot size={15} />
                </div>
                <div className="copilot-bubble-card typing-box">
                  <div className="typing-wave">
                    <span className="wave-dot" />
                    <span className="wave-dot" />
                    <span className="wave-dot" />
                  </div>
                  <span className="typing-label">Consulting knowledge base...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Chat Command Input Bar */}
          <div className="copilot-input-zone">
            <div className="copilot-input-frame">
              <input
                ref={inputRef}
                type="text"
                className="copilot-text-input"
                placeholder="Ask anything (e.g. 'overview', 'user manuals', 'rating tool')..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Type a question for Highspring Assistant"
              />
              <button
                type="button"
                className="copilot-send-button"
                onClick={() => handleSend()}
                disabled={!inputValue.trim() || isTyping}
                title="Send message"
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            </div>
            <div className="copilot-input-meta">
              <span>Press <kbd>Enter ↵</kbd> to ask</span>
              <span className="meta-sep">•</span>
              <span><kbd>Esc</kbd> to close</span>
              <span className="meta-sep">•</span>
              <span style={{ color: 'var(--cyan-core)' }}>Direct Manual Links</span>
            </div>
          </div>
        </aside>
      )}
    </>
  );
}

// Markdown bold helper
function renderFormattedText(text) {
  if (!text) return '';
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    return part;
  });
}