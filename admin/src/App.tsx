import { type FormEvent, useEffect, useState } from 'react'
import './App.css'
<<<<<<< HEAD
<<<<<<< HEAD
import { adminApi, type ReviewItem } from './services/api/admin'

export default function App() {
  const [queue, setQueue] = useState<ReviewItem[]>([])
  const [stats, setStats] = useState({ pendingReviews: 0, approvedReviews: 0, rejectedReviews: 0, pendingCategoryProposals: 0 })
  const [error, setError] = useState('')
  const load = async () => { try { const [items, summary] = await Promise.all([adminApi.queue(), adminApi.stats()]); setQueue(items); setStats(summary); setError('') } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load AI review queue') } }
  useEffect(() => { void load() }, [])
  const decide = async (item: ReviewItem, decision: 'approve' | 'reject') => { const category = decision === 'approve' ? window.prompt('Confirm or correct category:', item.suggestedCategory) ?? item.suggestedCategory : undefined; try { await adminApi.decide(item.id, decision, category); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Action failed') } }
  return <div className="admin-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark">W</span><span>WedaLink</span></div><p className="eyebrow">ADMINISTRATION</p><nav><a className="active" href="#ai-review">✦ <span>AI review queue</span><b>{stats.pendingReviews}</b></a><a href="#categories">◇ <span>Category proposals</span><b>{stats.pendingCategoryProposals}</b></a><a href="#dashboard">▦ <span>Dashboard</span></a></nav></aside><main className="content"><header className="topbar"><div><p className="eyebrow">AI GOVERNANCE</p><h1>AI review center</h1></div><div className="avatar">A</div></header><section className="welcome"><div><p className="eyebrow">MODEL FEEDBACK</p><h2>Review uncertain classifications</h2><p className="muted">Approve or correct fallback predictions before retraining.</p></div><button className="primary" onClick={() => void load()}>Refresh queue</button></section><section className="metric-grid">{[['Pending reviews', stats.pendingReviews], ['Approved', stats.approvedReviews], ['Rejected', stats.rejectedReviews], ['Category proposals', stats.pendingCategoryProposals]].map(([label, value]) => <article className="metric-card blue" key={label}><p>{label}</p><strong>{value}</strong></article>)}</section>{error && <p className="error">{error}</p>}<section className="panel"><div className="panel-heading"><div><p className="eyebrow">PENDING AI DECISIONS</p><h3>Classification review queue</h3></div></div>{queue.length === 0 ? <p className="muted">No pending AI reviews.</p> : <div className="activity-list">{queue.map(item => <div className="activity" key={item.id}><div className="activity-dot"/><div className="activity-copy"><b>{item.suggestedCategory} · {Math.round(item.confidence * 100)}% confidence</b><span>{item.text}</span><small>Request #{item.requestId ?? '—'}</small></div><button className="text-button" onClick={() => void decide(item, 'approve')}>Approve →</button><button className="text-button" onClick={() => void decide(item, 'reject')}>Reject</button></div>)}</div>}</section></main></div>
=======
import { adminApi, type ReviewItem, type ServiceCategory, type UnmatchedRequest } from './services/api/admin'
=======
import { adminApi, ApiError, type PendingProvider, type ReviewItem, type ServiceCategory, type UnmatchedRequest } from './services/api/admin'
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1

const metrics = [
  ['Pending reviews', 'AI decisions waiting for you', 'pendingReviews', '✦'],
  ['Unmatched requests', 'Customers waiting for a category', 'pendingUnmatchedRequests', '⌁'],
  ['Approved', 'Reviewed and ready to match', 'approvedReviews', '✓'],
  ['Category proposals', 'New categories to consider', 'pendingCategoryProposals', '◇'],
] as const

export default function App() {
  const [authenticated, setAuthenticated] = useState(false)
  const [authReady, setAuthReady] = useState(false)
  const [authError, setAuthError] = useState('')
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [pendingProviders, setPendingProviders] = useState<PendingProvider[]>([])
  const [queue, setQueue] = useState<ReviewItem[]>([])
  const [unmatched, setUnmatched] = useState<UnmatchedRequest[]>([])
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [selectedCategories, setSelectedCategories] = useState<Record<number, string>>({})
  const [stats, setStats] = useState({ pendingReviews: 0, approvedReviews: 0, rejectedReviews: 0, pendingCategoryProposals: 0, pendingUnmatchedRequests: 0 })
  const [error, setError] = useState('')

  const load = async () => {
    try {
      const [items, summary, requests, activeCategories, providers] = await Promise.all([adminApi.queue(), adminApi.stats(), adminApi.unmatched(), adminApi.categories(), adminApi.pendingProviders()])
      setQueue(items); setStats(summary); setUnmatched(requests); setCategories(activeCategories); setPendingProviders(providers); setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load the review center') }
  }
  useEffect(() => {
    let active = true
    const token = localStorage.getItem('wedalink_admin_token')
    if (!token) {
      Promise.resolve().then(() => { if (active) setAuthReady(true) })
      return () => { active = false }
    }
    adminApi.currentUser()
      .then(user => {
        if (user.role !== 'admin') {
          adminApi.clearToken()
          if (active) setAuthError('This account does not have admin access.')
          return
        }
        if (active) setAuthenticated(true)
      })
      .catch(error => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          adminApi.clearToken()
          if (active) setAuthError('Your admin session expired. Sign in again.')
        } else if (active) {
          setAuthError('Unable to verify the admin session. Check the server connection and try again.')
        }
      })
      .finally(() => { if (active) setAuthReady(true) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!authenticated) return
    let active = true
    Promise.all([adminApi.queue(), adminApi.stats(), adminApi.unmatched(), adminApi.categories(), adminApi.pendingProviders()])
      .then(([items, summary, requests, activeCategories, providers]) => {
        if (!active) return
        setQueue(items); setStats(summary); setUnmatched(requests); setCategories(activeCategories); setPendingProviders(providers); setError('')
      })
      .catch(e => { if (active) setError(e instanceof Error ? e.message : 'Unable to load the review center') })
    return () => { active = false }
  }, [authenticated])

  const signOut = () => {
    adminApi.clearToken()
    setAuthenticated(false)
    setAuthError('')
    setError('')
    setQueue([])
    setUnmatched([])
    setPendingProviders([])
    setCategories([])
    setSelectedCategories({})
    setStats({ pendingReviews: 0, approvedReviews: 0, rejectedReviews: 0, pendingCategoryProposals: 0, pendingUnmatchedRequests: 0 })
  }

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setAuthError('')
    try {
      const response = await adminApi.login(loginEmail, loginPassword)
      if (response.user.role !== 'admin') {
        throw new Error('This account does not have admin access.')
      }
      adminApi.saveToken(response.access_token)
      setLoginPassword('')
      setAuthenticated(true)
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Unable to sign in')
    }
  }
  const decide = async (item: ReviewItem, decision: 'approve' | 'reject') => {
    const category = decision === 'approve' ? window.prompt('Confirm or correct category:', item.suggestedCategory) ?? item.suggestedCategory : undefined
    try { await adminApi.decide(item.id, decision, category); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Action failed') }
  }
  const reviewUnmatched = async (item: UnmatchedRequest, decision: 'assign' | 'close') => {
    const categoryId = Number(selectedCategories[item.id])
    if (decision === 'assign' && !categoryId) { setError('Choose a category before assigning this request.'); return }
    try { await adminApi.reviewUnmatched(item.id, decision, decision === 'assign' ? categoryId : undefined); await load() } catch (e) { setError(e instanceof Error ? e.message : 'Unable to review this request') }
  }
  const reviewProvider = async (provider: PendingProvider, decision: 'approve' | 'reject') => {
    try { await adminApi.decideProvider(provider.providerId, decision); await load() }
    catch (e) { setError(e instanceof Error ? e.message : 'Unable to update provider approval') }
  }
  if (!authReady) {
    return <main className="auth-screen"><p role="status">Checking admin session…</p></main>
  }
  if (!authenticated) {
    return <main className="auth-screen">
      <form className="auth-card" onSubmit={event => void signIn(event)}>
        <div className="brand auth-brand"><span className="brand-mark">W</span><span>WedaLink</span></div>
        <p className="eyebrow accent-label">ADMINISTRATION</p>
        <h1>Sign in to your workspace</h1>
        <p className="muted">Use an administrator account to review platform activity.</p>
        {authError && <div className="error" role="alert"><span>!</span>{authError}</div>}
        <label className="auth-field">Email
          <input type="email" autoComplete="username" required value={loginEmail} onChange={event => setLoginEmail(event.target.value)} />
        </label>
        <label className="auth-field">Password
          <input type="password" autoComplete="current-password" required value={loginPassword} onChange={event => setLoginPassword(event.target.value)} />
        </label>
        <button className="primary auth-submit" type="submit">Sign in</button>
      </form>
    </main>
  }

  return <div className="admin-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">W</span><span>WedaLink</span></div>
      <div className="workspace"><span className="workspace-dot" />Operations workspace</div>
      <p className="eyebrow">WORKSPACE</p>
      <nav aria-label="Admin sections">
        <a className="active" href="#review-queue"><span className="nav-icon">✦</span><span>Review queue</span><b>{stats.pendingReviews}</b></a>
        <a href="#unmatched"><span className="nav-icon">⌁</span><span>Unmatched requests</span><b>{stats.pendingUnmatchedRequests}</b></a>
        <a href="#provider-approvals"><span className="nav-icon">✓</span><span>Provider approvals</span><b>{pendingProviders.length}</b></a>
        <a href="#overview"><span className="nav-icon">▦</span><span>Overview</span></a>
      </nav>
      <div className="sidebar-help"><span className="help-icon">?</span><div><strong>Need a hand?</strong><small>Review the guide for each decision.</small></div></div>
      <div className="sidebar-footer"><span className="avatar">A</span><div><strong>Admin workspace</strong><small>Signed in securely</small></div></div>
    </aside>
    <main className="content">
      <header className="topbar"><div><p className="eyebrow">AI GOVERNANCE</p><h1>Review center</h1></div><div className="top-actions"><span className="live-chip"><span />Live data</span><button className="quiet-button logout-button" onClick={signOut}>Sign out</button></div></header>
      <section className="welcome" id="overview"><div><p className="eyebrow accent-label">GOOD MORNING, ADMIN</p><h2>Keep WedaLink helpful.</h2><p className="muted">A quick review keeps recommendations accurate for customers and providers.</p></div><button className="primary" onClick={() => void load()}><span>↻</span> Refresh data</button></section>
      <section className="metric-grid" aria-label="Review summary">{metrics.map(([label, hint, key, icon]) => <article className="metric-card" key={label}><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span></div><strong>{stats[key]}</strong><p>{hint}</p></article>)}</section>
      {error && <div className="error" role="alert"><span>!</span>{error}</div>}
      <section className="panel" id="provider-approvals"><div className="panel-heading"><div><p className="eyebrow">PROVIDER ONBOARDING</p><h3>Provider approvals</h3><p className="muted">Review new provider accounts before they join the marketplace.</p></div><span className="count-chip">{pendingProviders.length} pending</span></div>{pendingProviders.length === 0 ? <div className="empty"><span className="empty-icon">✓</span><strong>No provider approvals waiting</strong><span>New applications will appear here.</span></div> : <div className="activity-list">{pendingProviders.map(provider => <div className="activity" key={provider.providerId}><div className="activity-icon cyan">✓</div><div className="activity-copy"><b>{provider.businessName || provider.name}</b><span>{provider.name} · {provider.email}</span><small>Provider #{provider.providerId}</small></div><button className="secondary-button" onClick={() => void reviewProvider(provider, 'approve')}>Approve</button><button className="quiet-button danger-button" onClick={() => void reviewProvider(provider, 'reject')}>Reject</button></div>)}</div>}</section>
      <section className="panel" id="unmatched"><div className="panel-heading"><div><p className="eyebrow">CUSTOMER SUPPORT</p><h3>Requests needing a category</h3><p className="muted">Help these customers move forward by choosing the closest service type.</p></div><span className="count-chip">{unmatched.length} open</span></div>{unmatched.length === 0 ? <div className="empty"><span className="empty-icon">✓</span><strong>All requests are matched</strong><span>Nothing needs your attention here.</span></div> : <div className="activity-list">{unmatched.map(item => <div className="activity unmatched-activity" key={item.id}><div className="activity-icon orange">⌁</div><div className="activity-copy"><b>Request #{item.requestId}</b><span>{item.text}</span><small>{item.reason}</small><select aria-label={`Category for request ${item.requestId}`} value={selectedCategories[item.id] ?? ''} onChange={event => setSelectedCategories({ ...selectedCategories, [item.id]: event.target.value })}><option value="">Choose a category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div><button className="secondary-button" onClick={() => void reviewUnmatched(item, 'assign')}>Assign</button><button className="quiet-button" onClick={() => void reviewUnmatched(item, 'close')}>Close</button></div>)}</div>}</section>
      <section className="panel" id="review-queue"><div className="panel-heading"><div><p className="eyebrow">PENDING AI DECISIONS</p><h3>Classification review queue</h3><p className="muted">Approve confident suggestions or reject them when they need a closer look.</p></div><span className="count-chip blue-chip">{queue.length} to review</span></div>{queue.length === 0 ? <div className="empty"><span className="empty-icon">✓</span><strong>Your queue is clear</strong><span>New uncertain classifications will appear here.</span></div> : <div className="activity-list">{queue.map(item => <div className="activity" key={item.id}><div className="activity-icon cyan">✦</div><div className="activity-copy"><div className="decision-line"><b>{item.suggestedCategory}</b><span className="confidence">{Math.round(item.confidence * 100)}% confidence</span></div><span>{item.text}</span><small>Request #{item.requestId ?? '—'}</small></div><button className="secondary-button" onClick={() => void decide(item, 'approve')}>Approve</button><button className="quiet-button danger-button" onClick={() => void decide(item, 'reject')}>Reject</button></div>)}</div>}</section>
    </main>
  </div>
>>>>>>> origin/develop
}
