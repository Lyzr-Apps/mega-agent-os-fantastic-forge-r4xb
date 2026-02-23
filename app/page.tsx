'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { copyToClipboard } from '@/lib/clipboard'
import {
  RiBuilding2Line, RiCalculatorLine, RiBankLine, RiDashboardLine,
  RiUserSearchLine, RiQuestionAnswerLine, RiFileList3Line,
  RiAlarmWarningLine, RiEdit2Line, RiBarChart2Line, RiSendPlaneFill,
  RiArrowUpSLine, RiArrowDownSLine, RiCheckLine, RiCloseLine,
  RiFileCopyLine, RiArrowLeftLine, RiMenuLine, RiFireLine,
  RiTempColdLine, RiSunLine, RiRefreshLine, RiCheckboxCircleLine,
  RiCheckboxBlankCircleLine, RiInformationLine, RiTimeLine,
  RiCalendarLine, RiHashtag, RiLightbulbLine, RiArrowUpLine,
  RiArrowDownLine, RiSubtractLine, RiArrowRightSLine
} from 'react-icons/ri'

// ─── Agent IDs ───
const AGENTS = {
  leadQualifier: '699b4acd09b5fe7ffc6ff0a9',
  clientFaq: '699b4acd8e7da3b272b01a2b',
  docCollector: '699b4acd99a581580fa602dd',
  complianceReminder: '699b4acd99a581580fa602df',
  contentGenerator: '699b4ace1558055656c1d79f',
  analyticsReporter: '699b4ace458d38ce831d29e4',
}

// ─── Types ───
type IndustryModule = 'none' | 'real-estate' | 'ca' | 'finance'
type Section = 'dashboard' | 'leads' | 'faq' | 'documents' | 'compliance' | 'content' | 'analytics'

interface ChatMessage {
  role: 'user' | 'agent'
  content: string
  data?: Record<string, any>
}

// ─── Module Configs ───
const MODULE_INFO: Record<Exclude<IndustryModule, 'none'>, { label: string; icon: any; desc: string; color: string }> = {
  'real-estate': { label: 'Real Estate', icon: RiBuilding2Line, desc: 'Property listings, buyer management, RERA compliance, and real estate marketing.', color: 'hsl(27, 61%, 35%)' },
  'ca': { label: 'CA Firm', icon: RiCalculatorLine, desc: 'Tax filing, GST registration, audit management, and financial advisory services.', color: 'hsl(36, 60%, 31%)' },
  'finance': { label: 'Finance', icon: RiBankLine, desc: 'Loan processing, insurance, mutual fund KYC, and financial compliance.', color: 'hsl(30, 50%, 40%)' },
}

const SERVICE_TYPES: Record<Exclude<IndustryModule, 'none'>, string[]> = {
  'real-estate': ['Property Purchase', 'Home Loan', 'Lease Agreement', 'Property Registration', 'Property Sale'],
  'ca': ['ITR Filing', 'GST Registration', 'Company Incorporation', 'Audit', 'Tax Planning', 'TDS Filing'],
  'finance': ['Personal Loan', 'Business Loan', 'Insurance', 'Mutual Fund KYC', 'Account Opening', 'Credit Card'],
}

const FAQ_SUGGESTIONS: Record<Exclude<IndustryModule, 'none'>, string[]> = {
  'real-estate': ['What documents are needed for property purchase?', 'How to calculate stamp duty?', 'What is RERA and its benefits?'],
  'ca': ['What is the ITR filing deadline?', 'How to register for GST?', 'What are the current TDS rates?'],
  'finance': ['How to check loan eligibility?', 'What is CIBIL score and how to improve it?', 'What are the types of mutual funds?'],
}

// ─── Sidebar Nav Items ───
const NAV_ITEMS: { key: Section; label: string; icon: any }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: RiDashboardLine },
  { key: 'leads', label: 'Lead Qualifier', icon: RiUserSearchLine },
  { key: 'faq', label: 'Client FAQ', icon: RiQuestionAnswerLine },
  { key: 'documents', label: 'Documents', icon: RiFileList3Line },
  { key: 'compliance', label: 'Compliance', icon: RiAlarmWarningLine },
  { key: 'content', label: 'Content', icon: RiEdit2Line },
  { key: 'analytics', label: 'Analytics', icon: RiBarChart2Line },
]

// ─── Skeleton Loader ───
function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse bg-muted rounded-lg ${className}`} />
}

function SkeletonCard() {
  return (
    <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
      <Skeleton className="h-5 w-1/3" />
      <Skeleton className="h-4 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-20 w-full" />
    </div>
  )
}

// ─── Score Badge ───
function ScoreBadge({ score }: { score: string }) {
  const s = (score || '').toLowerCase()
  if (s.includes('hot')) return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-green-900/40 text-green-300 border border-green-800"><RiFireLine className="text-base" /> Hot</span>
  if (s.includes('warm')) return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-amber-900/40 text-amber-300 border border-amber-800"><RiSunLine className="text-base" /> Warm</span>
  return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-blue-900/40 text-blue-300 border border-blue-800"><RiTempColdLine className="text-base" /> Cold</span>
}

// ─── Priority Badge ───
function PriorityBadge({ priority }: { priority: string }) {
  const p = (priority || '').toLowerCase()
  if (p.includes('mandatory') || p.includes('required')) return <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-900/40 text-red-300 border border-red-800">Mandatory</span>
  if (p.includes('optional')) return <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-900/40 text-green-300 border border-green-800">Optional</span>
  return <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-900/40 text-amber-300 border border-amber-800">Conditional</span>
}

// ─── Urgency Badge ───
function UrgencyBadge({ urgency }: { urgency: string }) {
  const u = (urgency || '').toLowerCase()
  if (u.includes('critical') || u.includes('high')) return <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-900/40 text-red-300 border border-red-800">Critical</span>
  if (u.includes('warning') || u.includes('medium')) return <span className="px-2 py-0.5 rounded text-xs font-medium bg-amber-900/40 text-amber-300 border border-amber-800">Warning</span>
  return <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-900/40 text-green-300 border border-green-800">Normal</span>
}

// ─── Trend Icon ───
function TrendIcon({ trend }: { trend: string }) {
  const t = (trend || '').toLowerCase()
  if (t.includes('up') || t.includes('increas') || t.includes('improv') || t.includes('grow')) return <RiArrowUpLine className="text-green-400 text-lg" />
  if (t.includes('down') || t.includes('decreas') || t.includes('declin') || t.includes('drop')) return <RiArrowDownLine className="text-red-400 text-lg" />
  return <RiSubtractLine className="text-muted-foreground text-lg" />
}

// ─── Inline Status ───
function InlineStatus({ type, message }: { type: 'error' | 'success' | 'info'; message: string }) {
  const styles = {
    error: 'bg-red-900/30 border-red-800 text-red-300',
    success: 'bg-green-900/30 border-green-800 text-green-300',
    info: 'bg-blue-900/30 border-blue-800 text-blue-300',
  }
  return (
    <div className={`flex items-center gap-2 px-4 py-3 rounded-lg border text-sm ${styles[type]}`}>
      {type === 'error' && <RiCloseLine className="text-base flex-shrink-0" />}
      {type === 'success' && <RiCheckLine className="text-base flex-shrink-0" />}
      {type === 'info' && <RiInformationLine className="text-base flex-shrink-0" />}
      <span>{message}</span>
    </div>
  )
}

// ─── Main App ───
export default function Page() {
  const [activeModule, setActiveModule] = useState<IndustryModule>('none')
  const [activeSection, setActiveSection] = useState<Section>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)

  // Lead Qualifier state
  const [leadSource, setLeadSource] = useState('Website')
  const [leadName, setLeadName] = useState('')
  const [leadPhone, setLeadPhone] = useState('')
  const [leadEmail, setLeadEmail] = useState('')
  const [leadInquiry, setLeadInquiry] = useState('')
  const [leadLoading, setLeadLoading] = useState(false)
  const [leadResult, setLeadResult] = useState<Record<string, any> | null>(null)
  const [leadError, setLeadError] = useState('')

  // FAQ Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  // Document Collector state
  const [docServiceType, setDocServiceType] = useState('')
  const [docDetails, setDocDetails] = useState('')
  const [docLoading, setDocLoading] = useState(false)
  const [docResult, setDocResult] = useState<Record<string, any> | null>(null)
  const [docError, setDocError] = useState('')
  const [checkedDocs, setCheckedDocs] = useState<Set<string>>(new Set())

  // Compliance state
  const [compEntityType, setCompEntityType] = useState('Individual')
  const [compClientCategory, setCompClientCategory] = useState('')
  const [compRegistrations, setCompRegistrations] = useState('')
  const [compLoading, setCompLoading] = useState(false)
  const [compResult, setCompResult] = useState<Record<string, any> | null>(null)
  const [compError, setCompError] = useState('')
  const [expandedDeadlines, setExpandedDeadlines] = useState<Set<string>>(new Set())

  // Content Generator state
  const [contentType, setContentType] = useState('Social Media Post')
  const [contentPlatform, setContentPlatform] = useState('LinkedIn')
  const [contentTopic, setContentTopic] = useState('')
  const [contentTone, setContentTone] = useState('Professional')
  const [contentDetails, setContentDetails] = useState('')
  const [contentLoading, setContentLoading] = useState(false)
  const [contentResult, setContentResult] = useState<Record<string, any> | null>(null)
  const [contentError, setContentError] = useState('')
  const [copied, setCopied] = useState(false)

  // Analytics state
  const [reportType, setReportType] = useState('Weekly')
  const [reportPeriod, setReportPeriod] = useState('')
  const [reportKpis, setReportKpis] = useState('')
  const [reportFocus, setReportFocus] = useState('')
  const [reportLoading, setReportLoading] = useState(false)
  const [reportResult, setReportResult] = useState<Record<string, any> | null>(null)
  const [reportError, setReportError] = useState('')

  // Reset states when module changes
  useEffect(() => {
    setLeadResult(null); setLeadError('');
    setChatMessages([]); setChatInput('');
    setDocResult(null); setDocError(''); setDocServiceType(''); setCheckedDocs(new Set());
    setCompResult(null); setCompError('');
    setContentResult(null); setContentError('');
    setReportResult(null); setReportError('');
  }, [activeModule])

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatMessages, chatLoading])

  const moduleLabel = activeModule !== 'none' ? MODULE_INFO[activeModule].label : ''

  // ─── Agent Handlers ───
  const handleQualifyLead = async () => {
    if (!leadInquiry.trim()) return
    setLeadLoading(true); setLeadError(''); setLeadResult(null)
    try {
      const msg = `Industry: ${moduleLabel}. Lead Source: ${leadSource}. Contact: ${leadName}, Phone: ${leadPhone}, Email: ${leadEmail}. Inquiry: ${leadInquiry}`
      const result = await callAIAgent(msg, AGENTS.leadQualifier)
      if (result.success) {
        setLeadResult(result.response?.result || {})
      } else {
        setLeadError(result.error || 'Failed to qualify lead. Please try again.')
      }
    } catch { setLeadError('Network error. Please try again.') }
    setLeadLoading(false)
  }

  const handleSendFaq = async (questionOverride?: string) => {
    const question = questionOverride || chatInput.trim()
    if (!question) return
    setChatInput('')
    setChatMessages(prev => [...prev, { role: 'user', content: question }])
    setChatLoading(true)
    try {
      const msg = `Industry: ${moduleLabel}. Question: ${question}`
      const result = await callAIAgent(msg, AGENTS.clientFaq)
      if (result.success) {
        const data = result.response?.result || {}
        setChatMessages(prev => [...prev, { role: 'agent', content: data.answer || 'No answer received.', data }])
      } else {
        setChatMessages(prev => [...prev, { role: 'agent', content: result.error || 'Failed to get answer.' }])
      }
    } catch {
      setChatMessages(prev => [...prev, { role: 'agent', content: 'Network error. Please try again.' }])
    }
    setChatLoading(false)
  }

  const handleGenerateChecklist = async () => {
    if (!docServiceType) return
    setDocLoading(true); setDocError(''); setDocResult(null); setCheckedDocs(new Set())
    try {
      const msg = `Industry: ${moduleLabel}. Service Type: ${docServiceType}. Additional context: ${docDetails || 'None'}`
      const result = await callAIAgent(msg, AGENTS.docCollector)
      if (result.success) {
        setDocResult(result.response?.result || {})
      } else {
        setDocError(result.error || 'Failed to generate checklist.')
      }
    } catch { setDocError('Network error. Please try again.') }
    setDocLoading(false)
  }

  const handleCheckDeadlines = async () => {
    if (!compClientCategory.trim()) return
    setCompLoading(true); setCompError(''); setCompResult(null)
    try {
      const msg = `Industry: ${moduleLabel}. Entity Type: ${compEntityType}. Client Category: ${compClientCategory}. Registration Numbers: ${compRegistrations || 'Not provided'}`
      const result = await callAIAgent(msg, AGENTS.complianceReminder)
      if (result.success) {
        setCompResult(result.response?.result || {})
      } else {
        setCompError(result.error || 'Failed to check deadlines.')
      }
    } catch { setCompError('Network error. Please try again.') }
    setCompLoading(false)
  }

  const handleGenerateContent = async () => {
    if (!contentTopic.trim()) return
    setContentLoading(true); setContentError(''); setContentResult(null)
    try {
      const msg = `Industry: ${moduleLabel}. Content Type: ${contentType}. Platform: ${contentPlatform}. Topic: ${contentTopic}. Tone: ${contentTone}. Details: ${contentDetails || 'None'}`
      const result = await callAIAgent(msg, AGENTS.contentGenerator)
      if (result.success) {
        setContentResult(result.response?.result || {})
      } else {
        setContentError(result.error || 'Failed to generate content.')
      }
    } catch { setContentError('Network error. Please try again.') }
    setContentLoading(false)
  }

  const handleCopyContent = async () => {
    if (contentResult?.content) {
      const ok = await copyToClipboard(contentResult.content)
      if (ok) { setCopied(true); setTimeout(() => setCopied(false), 2000) }
    }
  }

  const handleGenerateReport = async () => {
    if (!reportKpis.trim()) return
    setReportLoading(true); setReportError(''); setReportResult(null)
    try {
      const msg = `Industry: ${moduleLabel}. Report Type: ${reportType}. Period: ${reportPeriod || 'Current'}. KPIs and Metrics: ${reportKpis}. Focus Areas: ${reportFocus || 'General performance'}`
      const result = await callAIAgent(msg, AGENTS.analyticsReporter)
      if (result.success) {
        setReportResult(result.response?.result || {})
      } else {
        setReportError(result.error || 'Failed to generate report.')
      }
    } catch { setReportError('Network error. Please try again.') }
    setReportLoading(false)
  }

  const toggleDocCheck = (docName: string) => {
    setCheckedDocs(prev => {
      const next = new Set(prev)
      if (next.has(docName)) next.delete(docName); else next.add(docName)
      return next
    })
  }

  const toggleDeadlineExpand = (name: string) => {
    setExpandedDeadlines(prev => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name); else next.add(name)
      return next
    })
  }

  // ─── Landing Screen ───
  if (activeModule === 'none') {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center px-4 py-16">
        <div className="text-center mb-12 max-w-2xl">
          <h1 className="font-serif text-5xl md:text-6xl font-semibold text-foreground mb-4 tracking-tight">
            AI Agency Operating System
          </h1>
          <p className="text-muted-foreground text-lg">
            Select an industry module to access specialized AI agents for lead capture, client communication, compliance tracking, content generation, and analytics.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl w-full">
          {(Object.keys(MODULE_INFO) as Exclude<IndustryModule, 'none'>[]).map(key => {
            const mod = MODULE_INFO[key]
            const Icon = mod.icon
            return (
              <button
                key={key}
                onClick={() => { setActiveModule(key); setActiveSection('dashboard') }}
                className="group bg-card border border-border rounded-lg p-8 shadow-md hover:shadow-xl hover:border-accent transition-all duration-300 text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <div className="w-14 h-14 rounded-lg bg-accent/20 flex items-center justify-center mb-5 group-hover:bg-accent/30 transition-colors">
                  <Icon className="text-3xl" style={{ color: mod.color }} />
                </div>
                <h2 className="font-serif text-2xl font-semibold text-foreground mb-2">{mod.label}</h2>
                <p className="text-muted-foreground text-sm leading-relaxed">{mod.desc}</p>
                <div className="mt-5 flex items-center gap-1 text-accent text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                  <span>Open Module</span>
                  <RiArrowRightSLine className="text-base" />
                </div>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  // ─── Module Selected: Sidebar + Content ───
  const currentMod = MODULE_INFO[activeModule]
  const CurrentIcon = currentMod.icon

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 bg-[hsl(20,28%,6%)] border-r border-[hsl(20,18%,12%)] flex flex-col transition-all duration-300 ${sidebarOpen ? 'w-60' : 'w-0 -translate-x-full'} md:translate-x-0 ${sidebarOpen ? 'md:w-60' : 'md:w-16'}`}>
        {/* Module Header */}
        <div className="p-4 border-b border-[hsl(20,18%,12%)]">
          {sidebarOpen ? (
            <>
              <div className="flex items-center gap-3 mb-3">
                <div className="w-9 h-9 rounded-lg bg-accent/20 flex items-center justify-center flex-shrink-0">
                  <CurrentIcon className="text-xl" style={{ color: currentMod.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">Active Module</p>
                  <p className="text-sm font-medium text-[hsl(35,20%,90%)] truncate">{currentMod.label}</p>
                </div>
              </div>
              <button
                onClick={() => { setActiveModule('none'); setActiveSection('dashboard') }}
                className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-[hsl(35,20%,90%)] px-3 py-2 rounded-lg hover:bg-[hsl(20,18%,12%)] transition-colors"
              >
                <RiArrowLeftLine className="text-sm" />
                <span>Switch Module</span>
              </button>
            </>
          ) : (
            <div className="flex justify-center">
              <div className="w-9 h-9 rounded-lg bg-accent/20 flex items-center justify-center">
                <CurrentIcon className="text-xl" style={{ color: currentMod.color }} />
              </div>
            </div>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon
            const isActive = activeSection === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActiveSection(item.key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-[hsl(20,18%,12%)] text-[hsl(36,60%,31%)] font-medium'
                    : 'text-[hsl(35,20%,90%)] hover:bg-[hsl(20,18%,12%)] hover:text-[hsl(35,20%,90%)]'
                }`}
                title={item.label}
              >
                <Icon className={`text-lg flex-shrink-0 ${isActive ? 'text-[hsl(36,60%,31%)]' : ''}`} />
                {sidebarOpen && <span>{item.label}</span>}
              </button>
            )
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <main className={`flex-1 min-h-screen transition-all duration-300 ${sidebarOpen ? 'md:ml-60' : 'md:ml-16'}`}>
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border px-4 md:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 rounded-lg hover:bg-muted transition-colors text-foreground">
              <RiMenuLine className="text-xl" />
            </button>
            <h1 className="font-serif text-xl font-semibold text-foreground hidden sm:block">
              {NAV_ITEMS.find(n => n.key === activeSection)?.label || 'Dashboard'}
            </h1>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border border-border text-xs">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: currentMod.color }} />
            <span className="text-muted-foreground">{currentMod.label}</span>
          </div>
        </header>

        <div className="p-4 md:p-8 max-w-6xl mx-auto">
          {/* ─── Dashboard Section ─── */}
          {activeSection === 'dashboard' && (
            <div>
              <div className="mb-8">
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Welcome to {currentMod.label}</h2>
                <p className="text-muted-foreground">Access your AI agents below to streamline operations.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  { key: 'leads' as Section, title: 'Lead Qualifier', desc: 'Qualify and score incoming leads automatically with AI-powered analysis.', icon: RiUserSearchLine, cta: 'Qualify Lead' },
                  { key: 'faq' as Section, title: 'Client FAQ', desc: 'Get instant answers to client questions with industry-specific knowledge.', icon: RiQuestionAnswerLine, cta: 'Ask FAQ' },
                  { key: 'documents' as Section, title: 'Document Collector', desc: 'Generate comprehensive document checklists for any service type.', icon: RiFileList3Line, cta: 'Generate Checklist' },
                  { key: 'compliance' as Section, title: 'Compliance Reminders', desc: 'Track upcoming deadlines and set multi-stage reminder schedules.', icon: RiAlarmWarningLine, cta: 'Check Deadlines' },
                  { key: 'content' as Section, title: 'Content Generator', desc: 'Create marketing content tailored to your industry and platform.', icon: RiEdit2Line, cta: 'Generate Content' },
                  { key: 'analytics' as Section, title: 'Analytics Reporter', desc: 'Generate KPI reports with insights and improvement recommendations.', icon: RiBarChart2Line, cta: 'Generate Report' },
                ].map(card => {
                  const Icon = card.icon
                  return (
                    <div key={card.key} className="bg-card border border-border rounded-lg p-6 shadow-md hover:shadow-lg transition-shadow">
                      <div className="w-11 h-11 rounded-lg bg-accent/15 flex items-center justify-center mb-4">
                        <Icon className="text-2xl text-accent" />
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-foreground mb-1.5">{card.title}</h3>
                      <p className="text-muted-foreground text-sm mb-5 leading-relaxed">{card.desc}</p>
                      <button
                        onClick={() => setActiveSection(card.key)}
                        className="bg-accent text-accent-foreground rounded-lg px-5 py-2.5 text-sm font-medium hover:brightness-110 transition-all"
                      >
                        {card.cta}
                      </button>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ─── Lead Qualification ─── */}
          {activeSection === 'leads' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Lead Qualification</h2>
                <p className="text-muted-foreground">Enter lead details and let AI qualify and score prospects for {currentMod.label}.</p>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Lead Source</label>
                    <select value={leadSource} onChange={e => setLeadSource(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Website', 'Referral', 'Social Media', 'Cold Call', 'Walk-in', 'Other'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Contact Name</label>
                    <input value={leadName} onChange={e => setLeadName(e.target.value)} placeholder="Full name" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Phone</label>
                    <input value={leadPhone} onChange={e => setLeadPhone(e.target.value)} placeholder="Phone number" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Email</label>
                    <input value={leadEmail} onChange={e => setLeadEmail(e.target.value)} placeholder="Email address" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Inquiry Details</label>
                  <textarea value={leadInquiry} onChange={e => setLeadInquiry(e.target.value)} rows={4} placeholder="Describe the lead inquiry, requirements, preferences..." className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                </div>
                <button onClick={handleQualifyLead} disabled={leadLoading || !leadInquiry.trim()} className="bg-accent text-accent-foreground rounded-lg px-6 py-3 font-medium hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                  {leadLoading ? <><span className="w-4 h-4 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin" /> Analyzing...</> : 'Qualify Lead'}
                </button>
              </div>

              {leadLoading && <SkeletonCard />}
              {leadError && <InlineStatus type="error" message={leadError} />}

              {leadResult && !leadLoading && (
                <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <h3 className="font-serif text-xl font-semibold text-foreground">Lead Profile</h3>
                    <ScoreBadge score={leadResult.lead_score || ''} />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div className="bg-muted/50 rounded-lg p-4"><p className="text-muted-foreground text-xs uppercase mb-1">Industry</p><p className="text-foreground font-medium">{leadResult.industry || moduleLabel}</p></div>
                    <div className="bg-muted/50 rounded-lg p-4"><p className="text-muted-foreground text-xs uppercase mb-1">Budget</p><p className="text-foreground font-medium">{leadResult.budget_indicator || 'Not specified'}</p></div>
                    <div className="bg-muted/50 rounded-lg p-4"><p className="text-muted-foreground text-xs uppercase mb-1">Timeline</p><p className="text-foreground font-medium">{leadResult.timeline || 'Not specified'}</p></div>
                  </div>
                  {leadResult.contact_summary && <div><p className="text-muted-foreground text-xs uppercase mb-1.5">Contact Summary</p><p className="text-foreground text-sm">{leadResult.contact_summary}</p></div>}
                  {Array.isArray(leadResult.intent_signals) && leadResult.intent_signals.length > 0 && (
                    <div><p className="text-muted-foreground text-xs uppercase mb-2">Intent Signals</p><div className="flex flex-wrap gap-2">{leadResult.intent_signals.map((s: string, i: number) => <span key={i} className="px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-medium">{s}</span>)}</div></div>
                  )}
                  {Array.isArray(leadResult.pain_points) && leadResult.pain_points.length > 0 && (
                    <div><p className="text-muted-foreground text-xs uppercase mb-2">Pain Points</p><ul className="space-y-1">{leadResult.pain_points.map((p: string, i: number) => <li key={i} className="text-foreground text-sm flex items-start gap-2"><span className="text-accent mt-0.5">-</span>{p}</li>)}</ul></div>
                  )}
                  {Array.isArray(leadResult.recommended_actions) && leadResult.recommended_actions.length > 0 && (
                    <div><p className="text-muted-foreground text-xs uppercase mb-2">Recommended Actions</p><ol className="space-y-1.5">{leadResult.recommended_actions.map((a: string, i: number) => <li key={i} className="text-foreground text-sm flex items-start gap-2"><span className="text-accent font-semibold min-w-[20px]">{i + 1}.</span>{a}</li>)}</ol></div>
                  )}
                  {leadResult.qualification_summary && (
                    <div className="bg-muted/30 rounded-lg p-4 border border-border"><p className="text-muted-foreground text-xs uppercase mb-1.5">Summary</p><p className="text-foreground text-sm leading-relaxed">{leadResult.qualification_summary}</p></div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ─── Client FAQ Chat ─── */}
          {activeSection === 'faq' && (
            <div className="flex flex-col h-[calc(100vh-120px)]">
              <div className="mb-4">
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-1">Client FAQ</h2>
                <p className="text-muted-foreground text-sm">Ask any {currentMod.label} question and get instant AI-powered answers.</p>
              </div>

              {/* Chat Messages */}
              <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
                {chatMessages.length === 0 && !chatLoading && (
                  <div className="text-center py-16">
                    <RiQuestionAnswerLine className="text-5xl text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground text-sm">Start a conversation or use a suggestion below.</p>
                  </div>
                )}
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[80%] rounded-lg p-4 text-sm ${msg.role === 'user' ? 'bg-secondary text-secondary-foreground' : 'bg-card border border-border text-foreground'}`}>
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                      {msg.data && (
                        <div className="mt-3 space-y-2">
                          {Array.isArray(msg.data.key_points) && msg.data.key_points.length > 0 && (
                            <div>
                              <p className="text-muted-foreground text-xs uppercase mb-1">Key Points</p>
                              <ul className="space-y-0.5">{msg.data.key_points.map((p: string, j: number) => <li key={j} className="flex items-start gap-1.5 text-xs"><RiCheckLine className="text-accent mt-0.5 flex-shrink-0" />{p}</li>)}</ul>
                            </div>
                          )}
                          {msg.data.disclaimer && <p className="text-muted-foreground text-xs italic mt-2 border-t border-border pt-2">{msg.data.disclaimer}</p>}
                          {Array.isArray(msg.data.related_topics) && msg.data.related_topics.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">{msg.data.related_topics.map((t: string, j: number) => (
                              <button key={j} onClick={() => handleSendFaq(t)} className="px-2.5 py-1 rounded-full bg-accent/15 text-accent text-xs hover:bg-accent/25 transition-colors">{t}</button>
                            ))}</div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="bg-card border border-border rounded-lg p-4 max-w-[80%]">
                      <div className="flex gap-1.5"><span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0ms' }} /><span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '150ms' }} /><span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '300ms' }} /></div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Suggestions */}
              {chatMessages.length === 0 && activeModule !== 'none' && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {FAQ_SUGGESTIONS[activeModule].map((q, i) => (
                    <button key={i} onClick={() => handleSendFaq(q)} className="px-3 py-1.5 rounded-full bg-card border border-border text-foreground text-xs hover:bg-muted transition-colors">
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {/* Input */}
              <div className="flex gap-2 items-end">
                <textarea value={chatInput} onChange={e => setChatInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendFaq() } }} rows={1} placeholder="Type your question..." className="flex-1 bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                <button onClick={() => handleSendFaq()} disabled={chatLoading || !chatInput.trim()} className="bg-accent text-accent-foreground rounded-lg p-3 hover:brightness-110 transition-all disabled:opacity-50 flex-shrink-0">
                  <RiSendPlaneFill className="text-lg" />
                </button>
              </div>
            </div>
          )}

          {/* ─── Document Collection ─── */}
          {activeSection === 'documents' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Document Collection</h2>
                <p className="text-muted-foreground">Generate comprehensive document checklists for {currentMod.label} services.</p>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Service Type</label>
                  <select value={docServiceType} onChange={e => setDocServiceType(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                    <option value="">Select a service type...</option>
                    {activeModule !== 'none' && SERVICE_TYPES[activeModule].map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Additional Details <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <textarea value={docDetails} onChange={e => setDocDetails(e.target.value)} rows={3} placeholder="Any specific requirements or context..." className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                </div>
                <button onClick={handleGenerateChecklist} disabled={docLoading || !docServiceType} className="bg-accent text-accent-foreground rounded-lg px-6 py-3 font-medium hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                  {docLoading ? <><span className="w-4 h-4 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin" /> Generating...</> : 'Generate Doc Checklist'}
                </button>
              </div>

              {docLoading && <SkeletonCard />}
              {docError && <InlineStatus type="error" message={docError} />}

              {docResult && !docLoading && (
                <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div>
                      <h3 className="font-serif text-xl font-semibold text-foreground">{docResult.service_type || docServiceType} Checklist</h3>
                      <p className="text-muted-foreground text-sm">{docResult.industry || moduleLabel}</p>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-accent/15 text-accent text-sm font-medium">{docResult.total_documents || 0} Documents</span>
                  </div>

                  {Array.isArray(docResult.document_categories) && docResult.document_categories.map((cat: any, ci: number) => (
                    <div key={ci} className="border border-border rounded-lg overflow-hidden">
                      <div className="bg-muted/30 px-4 py-3 font-medium text-sm text-foreground">{cat.category_name}</div>
                      <div className="divide-y divide-border">
                        {Array.isArray(cat.documents) && cat.documents.map((doc: any, di: number) => {
                          const docKey = `${ci}-${di}-${doc.name}`
                          return (
                            <div key={di} className="px-4 py-3 space-y-1">
                              <div className="flex items-start gap-3">
                                <button onClick={() => toggleDocCheck(docKey)} className="mt-0.5 flex-shrink-0 text-lg">
                                  {checkedDocs.has(docKey)
                                    ? <RiCheckboxCircleLine className="text-green-400" />
                                    : <RiCheckboxBlankCircleLine className="text-muted-foreground" />
                                  }
                                </button>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className={`text-sm font-medium ${checkedDocs.has(docKey) ? 'line-through text-muted-foreground' : 'text-foreground'}`}>{doc.name}</span>
                                    <PriorityBadge priority={doc.priority} />
                                  </div>
                                  <p className="text-muted-foreground text-xs mt-0.5">{doc.purpose}</p>
                                  {doc.format_requirements && <p className="text-muted-foreground text-xs italic mt-0.5">Format: {doc.format_requirements}</p>}
                                  {doc.notes && <p className="text-xs text-accent/80 mt-0.5"><RiInformationLine className="inline mr-1" />{doc.notes}</p>}
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  ))}

                  {Array.isArray(docResult.important_notes) && docResult.important_notes.length > 0 && (
                    <div className="bg-amber-900/20 border border-amber-800/30 rounded-lg p-4">
                      <p className="text-amber-300 text-xs uppercase font-medium mb-2 flex items-center gap-1"><RiLightbulbLine /> Important Notes</p>
                      <ul className="space-y-1">{docResult.important_notes.map((n: string, i: number) => <li key={i} className="text-amber-200/80 text-sm flex items-start gap-2"><span className="text-amber-400">-</span>{n}</li>)}</ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ─── Compliance Deadlines ─── */}
          {activeSection === 'compliance' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Compliance Deadlines</h2>
                <p className="text-muted-foreground">Check upcoming deadlines and set reminder schedules for {currentMod.label}.</p>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Entity Type</label>
                    <select value={compEntityType} onChange={e => setCompEntityType(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Individual', 'Partnership', 'LLP', 'Private Limited', 'Public Limited', 'Trust', 'HUF'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Client Category</label>
                    <input value={compClientCategory} onChange={e => setCompClientCategory(e.target.value)} placeholder="e.g., Salaried, Business, Professional" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Registration Numbers <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <textarea value={compRegistrations} onChange={e => setCompRegistrations(e.target.value)} rows={2} placeholder="GST, PAN, TAN, CIN numbers..." className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                </div>
                <button onClick={handleCheckDeadlines} disabled={compLoading || !compClientCategory.trim()} className="bg-accent text-accent-foreground rounded-lg px-6 py-3 font-medium hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                  {compLoading ? <><span className="w-4 h-4 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin" /> Checking...</> : 'Check Deadlines'}
                </button>
              </div>

              {compLoading && <><SkeletonCard /><SkeletonCard /></>}
              {compError && <InlineStatus type="error" message={compError} />}

              {compResult && !compLoading && (
                <div className="space-y-5">
                  <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                    <div className="flex items-center gap-3 mb-3">
                      <h3 className="font-serif text-xl font-semibold text-foreground">Compliance Overview</h3>
                      <span className="px-2 py-0.5 rounded text-xs bg-muted text-muted-foreground">{compResult.entity_type || compEntityType} - {compResult.client_category || compClientCategory}</span>
                    </div>
                    {compResult.summary && <p className="text-foreground text-sm leading-relaxed">{compResult.summary}</p>}
                  </div>

                  {Array.isArray(compResult.deadlines) && compResult.deadlines.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="font-serif text-lg font-semibold text-foreground">Upcoming Deadlines</h4>
                      {compResult.deadlines.map((dl: any, i: number) => {
                        const urgencyColor = (dl.urgency || '').toLowerCase().includes('critical') ? 'border-l-red-500' : (dl.urgency || '').toLowerCase().includes('warning') ? 'border-l-amber-500' : 'border-l-green-500'
                        return (
                          <div key={i} className={`bg-card border border-border rounded-lg p-5 shadow-sm border-l-4 ${urgencyColor}`}>
                            <div className="flex items-start justify-between flex-wrap gap-2 mb-2">
                              <div>
                                <h5 className="text-foreground font-medium text-sm">{dl.name}</h5>
                                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                  <span className="flex items-center gap-1"><RiCalendarLine /> {dl.due_date}</span>
                                  <span>{dl.regulatory_body}</span>
                                </div>
                              </div>
                              <UrgencyBadge urgency={dl.urgency} />
                            </div>
                            {dl.description && <p className="text-foreground text-sm mt-2">{dl.description}</p>}
                            {dl.penalty && <p className="text-red-300 text-xs mt-2 flex items-center gap-1"><RiAlarmWarningLine /> Penalty: {dl.penalty}</p>}

                            {/* Reminder Schedule Toggle */}
                            {Array.isArray(compResult.reminder_schedule) && (() => {
                              const schedule = compResult.reminder_schedule.find((rs: any) => rs.deadline_name === dl.name)
                              if (!schedule || !Array.isArray(schedule.reminders) || schedule.reminders.length === 0) return null
                              const isExpanded = expandedDeadlines.has(dl.name)
                              return (
                                <div className="mt-3">
                                  <button onClick={() => toggleDeadlineExpand(dl.name)} className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors">
                                    {isExpanded ? <RiArrowUpSLine /> : <RiArrowDownSLine />}
                                    <span>Reminder Schedule ({schedule.reminders.length})</span>
                                  </button>
                                  {isExpanded && (
                                    <div className="mt-2 bg-muted/30 rounded-lg overflow-hidden">
                                      <table className="w-full text-xs">
                                        <thead><tr className="border-b border-border"><th className="text-left px-3 py-2 text-muted-foreground">Days Before</th><th className="text-left px-3 py-2 text-muted-foreground">Date</th><th className="text-left px-3 py-2 text-muted-foreground">Action</th></tr></thead>
                                        <tbody>{schedule.reminders.map((r: any, ri: number) => <tr key={ri} className="border-b border-border last:border-0"><td className="px-3 py-2 text-foreground">{r.days_before} days</td><td className="px-3 py-2 text-foreground">{r.reminder_date}</td><td className="px-3 py-2 text-foreground">{r.action}</td></tr>)}</tbody>
                                      </table>
                                    </div>
                                  )}
                                </div>
                              )
                            })()}
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ─── Content Generator ─── */}
          {activeSection === 'content' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Content Generator</h2>
                <p className="text-muted-foreground">Create marketing content tailored for {currentMod.label}.</p>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Content Type</label>
                    <select value={contentType} onChange={e => setContentType(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Property Listing', 'Social Media Post', 'Email Newsletter', 'Blog Post', 'Tax Tip', 'Financial Literacy Post', 'WhatsApp Message'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Platform</label>
                    <select value={contentPlatform} onChange={e => setContentPlatform(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Instagram', 'LinkedIn', 'WhatsApp', 'Email', 'Blog', 'General'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Topic / Subject</label>
                    <input value={contentTopic} onChange={e => setContentTopic(e.target.value)} placeholder="What is this content about?" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Tone</label>
                    <select value={contentTone} onChange={e => setContentTone(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Professional', 'Casual', 'Informative', 'Persuasive', 'Educational'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Additional Details <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <textarea value={contentDetails} onChange={e => setContentDetails(e.target.value)} rows={3} placeholder="Property details, product info, key points to cover..." className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                </div>
                <button onClick={handleGenerateContent} disabled={contentLoading || !contentTopic.trim()} className="bg-accent text-accent-foreground rounded-lg px-6 py-3 font-medium hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                  {contentLoading ? <><span className="w-4 h-4 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin" /> Generating...</> : 'Generate Content'}
                </button>
              </div>

              {contentLoading && <SkeletonCard />}
              {contentError && <InlineStatus type="error" message={contentError} />}

              {contentResult && !contentLoading && (
                <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-5">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <h3 className="font-serif text-xl font-semibold text-foreground">{contentResult.title || 'Generated Content'}</h3>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded text-xs bg-accent/15 text-accent">{contentResult.content_type || contentType}</span>
                      <span className="px-2.5 py-0.5 rounded text-xs bg-muted text-muted-foreground">{contentResult.platform || contentPlatform}</span>
                      {contentResult.character_count && <span className="px-2.5 py-0.5 rounded text-xs bg-muted text-muted-foreground">{contentResult.character_count} chars</span>}
                    </div>
                  </div>

                  <div className="bg-muted/30 rounded-lg p-5 border border-border">
                    <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{contentResult.content || ''}</p>
                  </div>

                  {contentResult.call_to_action && (
                    <div className="bg-accent/10 border border-accent/20 rounded-lg p-4">
                      <p className="text-xs text-muted-foreground uppercase mb-1">Call to Action</p>
                      <p className="text-accent font-medium text-sm">{contentResult.call_to_action}</p>
                    </div>
                  )}

                  {Array.isArray(contentResult.hashtags) && contentResult.hashtags.length > 0 && (
                    <div>
                      <p className="text-muted-foreground text-xs uppercase mb-2 flex items-center gap-1"><RiHashtag /> Hashtags</p>
                      <div className="flex flex-wrap gap-2">{contentResult.hashtags.map((h: string, i: number) => <span key={i} className="px-2.5 py-1 rounded-full bg-accent/15 text-accent text-xs">{h.startsWith('#') ? h : `#${h}`}</span>)}</div>
                    </div>
                  )}

                  {Array.isArray(contentResult.platform_tips) && contentResult.platform_tips.length > 0 && (
                    <div>
                      <p className="text-muted-foreground text-xs uppercase mb-2 flex items-center gap-1"><RiLightbulbLine /> Platform Tips</p>
                      <ul className="space-y-1">{contentResult.platform_tips.map((t: string, i: number) => <li key={i} className="text-foreground text-sm flex items-start gap-2"><span className="text-accent">-</span>{t}</li>)}</ul>
                    </div>
                  )}

                  <button onClick={handleCopyContent} className="flex items-center gap-2 bg-primary text-primary-foreground rounded-lg px-5 py-2.5 text-sm font-medium hover:opacity-90 transition-all">
                    {copied ? <><RiCheckLine /> Copied!</> : <><RiFileCopyLine /> Copy to Clipboard</>}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ─── Analytics & Reports ─── */}
          {activeSection === 'analytics' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-semibold text-foreground mb-2">Analytics & Reports</h2>
                <p className="text-muted-foreground">Generate performance reports and KPI narratives for {currentMod.label}.</p>
              </div>

              <div className="bg-card border border-border rounded-lg p-6 shadow-md space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Report Type</label>
                    <select value={reportType} onChange={e => setReportType(e.target.value)} className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm">
                      {['Daily', 'Weekly', 'Monthly'].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1.5">Reporting Period</label>
                    <input value={reportPeriod} onChange={e => setReportPeriod(e.target.value)} placeholder="e.g., Feb 15-21, 2026" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">KPIs & Metrics</label>
                  <textarea value={reportKpis} onChange={e => setReportKpis(e.target.value)} rows={4} placeholder="Paste key numbers, metrics, and data points..." className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm resize-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Focus Areas <span className="text-muted-foreground font-normal">(optional)</span></label>
                  <input value={reportFocus} onChange={e => setReportFocus(e.target.value)} placeholder="e.g., Revenue growth, Client acquisition" className="w-full bg-input border border-border rounded-lg px-4 py-3 text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-ring focus:outline-none text-sm" />
                </div>
                <button onClick={handleGenerateReport} disabled={reportLoading || !reportKpis.trim()} className="bg-accent text-accent-foreground rounded-lg px-6 py-3 font-medium hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 text-sm">
                  {reportLoading ? <><span className="w-4 h-4 border-2 border-accent-foreground/30 border-t-accent-foreground rounded-full animate-spin" /> Generating...</> : 'Generate Report'}
                </button>
              </div>

              {reportLoading && <><SkeletonCard /><SkeletonCard /></>}
              {reportError && <InlineStatus type="error" message={reportError} />}

              {reportResult && !reportLoading && (
                <div className="space-y-5">
                  {/* Executive Summary */}
                  <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                    <div className="flex items-center gap-3 mb-3 flex-wrap">
                      <h3 className="font-serif text-xl font-semibold text-foreground">
                        {reportResult.report_type || reportType} Report
                      </h3>
                      <span className="px-2.5 py-0.5 rounded text-xs bg-accent/15 text-accent">{reportResult.industry || moduleLabel}</span>
                      {reportResult.period && <span className="px-2.5 py-0.5 rounded text-xs bg-muted text-muted-foreground">{reportResult.period}</span>}
                    </div>
                    {reportResult.executive_summary && (
                      <div className="bg-accent/10 border border-accent/20 rounded-lg p-4">
                        <p className="text-xs text-muted-foreground uppercase mb-1.5">Executive Summary</p>
                        <p className="text-foreground text-sm leading-relaxed">{reportResult.executive_summary}</p>
                      </div>
                    )}
                  </div>

                  {/* KPI Highlights */}
                  {Array.isArray(reportResult.kpi_highlights) && reportResult.kpi_highlights.length > 0 && (
                    <div>
                      <h4 className="font-serif text-lg font-semibold text-foreground mb-3">KPI Highlights</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {reportResult.kpi_highlights.map((kpi: any, i: number) => (
                          <div key={i} className="bg-card border border-border rounded-lg p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                              <p className="text-muted-foreground text-xs uppercase">{kpi.metric_name}</p>
                              <TrendIcon trend={kpi.trend || ''} />
                            </div>
                            <p className="text-foreground text-2xl font-serif font-semibold mb-1">{kpi.value}</p>
                            <p className="text-muted-foreground text-xs">{kpi.trend}</p>
                            {kpi.analysis && <p className="text-foreground text-xs mt-2 leading-relaxed">{kpi.analysis}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Detailed Analysis */}
                  {reportResult.detailed_analysis && (
                    <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                      <h4 className="font-serif text-lg font-semibold text-foreground mb-3">Detailed Analysis</h4>
                      <p className="text-foreground text-sm leading-relaxed whitespace-pre-wrap">{reportResult.detailed_analysis}</p>
                    </div>
                  )}

                  {/* Recommendations */}
                  {Array.isArray(reportResult.recommendations) && reportResult.recommendations.length > 0 && (
                    <div className="bg-card border border-border rounded-lg p-6 shadow-md">
                      <h4 className="font-serif text-lg font-semibold text-foreground mb-3 flex items-center gap-2"><RiLightbulbLine className="text-accent" /> Recommendations</h4>
                      <ol className="space-y-2">{reportResult.recommendations.map((r: string, i: number) => <li key={i} className="text-foreground text-sm flex items-start gap-3"><span className="text-accent font-semibold min-w-[24px]">{i + 1}.</span>{r}</li>)}</ol>
                    </div>
                  )}

                  {/* Forward Outlook */}
                  {reportResult.forward_outlook && (
                    <div className="bg-accent/10 border border-accent/20 rounded-lg p-5">
                      <h4 className="font-serif text-lg font-semibold text-foreground mb-2 flex items-center gap-2"><RiTimeLine className="text-accent" /> Forward Outlook</h4>
                      <p className="text-foreground text-sm leading-relaxed">{reportResult.forward_outlook}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
