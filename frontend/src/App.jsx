
import React, { useEffect, useMemo, useState } from 'react'
import {
  Landmark, Wallet, ArrowLeftRight, ReceiptText, LogOut,
  ArrowDownLeft, ArrowUpRight, RefreshCw, ShieldCheck,
  Eye, EyeOff, Plus, Users, TrendingUp, TrendingDown,
  LayoutDashboard, CreditCard, Settings, Trash2
} from 'lucide-react'
import './style.css'

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/$/, '') + '/api'

const money = n => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2
}).format(Number(n || 0))

async function request(path, { token, ...options } = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  })
  const body = response.status === 204 ? null : await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body?.message || body?.error || `Request failed (${response.status})`)
  return body
}

const navItems = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'My Accounts', icon: Wallet },
  { name: 'Fund Transfer', icon: ArrowLeftRight },
  { name: 'Transactions', icon: ReceiptText },
  { name: 'Beneficiaries', icon: Users },
  { name: 'Settings', icon: Settings }
]

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('novaToken') || '')
  const [profile, setProfile] = useState(null)
  const [accounts, setAccounts] = useState([])
  const [transactions, setTransactions] = useState([])
  const [beneficiaries, setBeneficiaries] = useState([])
  const [mode, setMode] = useState('login')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState('Overview')
  const [hide, setHide] = useState(false)

  const [auth, setAuth] = useState({
    fullName: '', email: '', password: '',
    accountType: 'SAVINGS', initialDeposit: '500'
  })

  const [action, setAction] = useState({
    type: '', accountId: '', fromAccount: '',
    toAccount: '', amount: '', description: ''
  })

  const [newAccount, setNewAccount] = useState('SAVINGS')
  const [beneficiaryForm, setBeneficiaryForm] = useState({
    name: '', accountNumber: '', bankName: ''
  })

  const flash = message => {
    setNotice(message)
    window.clearTimeout(window.__novaNotice)
    window.__novaNotice = window.setTimeout(() => setNotice(''), 4500)
  }

  const load = async currentToken => {
    const [me, ac, tx] = await Promise.all([
      request('/me', { token: currentToken }),
      request('/accounts', { token: currentToken }),
      request('/transactions', { token: currentToken })
    ])
    setProfile(me)
    setAccounts(Array.isArray(ac) ? ac : [])
    setTransactions(Array.isArray(tx) ? tx : [])
    try {
      const b = await request('/beneficiaries', { token: currentToken })
      setBeneficiaries(Array.isArray(b) ? b : [])
    } catch {
      setBeneficiaries([])
    }
  }

  useEffect(() => {
    if (!token) return
    load(token).catch(error => {
      localStorage.removeItem('novaToken')
      setToken('')
      flash(error.message)
    })
  }, [token])

  const total = useMemo(
    () => accounts.reduce((sum, account) => sum + Number(account.balance || 0), 0),
    [accounts]
  )

  const income = useMemo(
    () => transactions
      .filter(t => ['DEPOSIT', 'TRANSFER_RECEIVED'].includes(t.type))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  )

  const expenses = useMemo(
    () => transactions
      .filter(t => ['WITHDRAWAL', 'TRANSFER_SENT'].includes(t.type))
      .reduce((sum, t) => sum + Number(t.amount || 0), 0),
    [transactions]
  )

  const chartData = useMemo(() => {
    const months = []
    const now = new Date()
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      months.push({
        key: `${d.getFullYear()}-${d.getMonth()}`,
        label: d.toLocaleString('en-IN', { month: 'short' }),
        income: 0,
        expenses: 0
      })
    }
    transactions.forEach(t => {
      const d = new Date(t.createdAt)
      if (Number.isNaN(d.getTime())) return
      const month = months.find(m => m.key === `${d.getFullYear()}-${d.getMonth()}`)
      if (!month) return
      if (['DEPOSIT', 'TRANSFER_RECEIVED'].includes(t.type)) month.income += Number(t.amount || 0)
      if (['WITHDRAWAL', 'TRANSFER_SENT'].includes(t.type)) month.expenses += Number(t.amount || 0)
    })
    return months
  }, [transactions])

  const signout = () => {
    localStorage.removeItem('novaToken')
    setToken('')
    setProfile(null)
    setAccounts([])
    setTransactions([])
    setBeneficiaries([])
    setMode('login')
  }

  const submitAuth = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'register') {
        const result = await request('/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            ...auth,
            initialDeposit: Number(auth.initialDeposit || 0)
          })
        })
        localStorage.setItem('novaToken', result.token)
        setToken(result.token)
        flash('Registration successful!')
      } else {
        const result = await request('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: auth.email, password: auth.password })
        })
        localStorage.setItem('novaToken', result.token)
        setToken(result.token)
        flash('Welcome back!')
      }
    } catch (error) {
      flash(error.message)
    } finally {
      setBusy(false)
    }
  }

  const startAction = (type, accountId = '') => {
    const selected = accounts.find(a => String(a.id) === String(accountId || accounts[0]?.id))
    setAction({
      type,
      accountId: String(accountId || accounts[0]?.id || ''),
      fromAccount: selected?.accountNumber || '',
      toAccount: '',
      amount: '',
      description: ''
    })
    if (type === 'TRANSFER') setPage('Fund Transfer')
  }

  const submitAction = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      if (action.type === 'TRANSFER') {
        await request('/transfers', {
          token, method: 'POST',
          body: JSON.stringify({
            fromAccount: action.fromAccount,
            toAccount: action.toAccount,
            amount: Number(action.amount),
            description: action.description
          })
        })
      } else {
        await request(`/accounts/${action.accountId}/${action.type.toLowerCase()}`, {
          token, method: 'POST',
          body: JSON.stringify({
            amount: Number(action.amount),
            description: action.description
          })
        })
      }
      await load(token)
      setAction({ ...action, type: '' })
      flash('Transaction completed successfully.')
    } catch (error) {
      flash(error.message)
    } finally {
      setBusy(false)
    }
  }

  const addAccount = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      await request('/accounts', {
        token, method: 'POST',
        body: JSON.stringify({ accountType: newAccount })
      })
      await load(token)
      flash('New account created.')
    } catch (error) {
      flash(error.message)
    } finally {
      setBusy(false)
    }
  }

  const addBeneficiary = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      await request('/beneficiaries', {
        token, method: 'POST',
        body: JSON.stringify(beneficiaryForm)
      })
      const result = await request('/beneficiaries', { token })
      setBeneficiaries(Array.isArray(result) ? result : [])
      setBeneficiaryForm({ name: '', accountNumber: '', bankName: '' })
      flash('Beneficiary added.')
    } catch (error) {
      flash(error.message)
    } finally {
      setBusy(false)
    }
  }

  const deleteBeneficiary = async id => {
    if (!window.confirm('Remove this beneficiary?')) return
    try {
      await request(`/beneficiaries/${id}`, { token, method: 'DELETE' })
      setBeneficiaries(old => old.filter(b => b.id !== id))
      flash('Beneficiary removed.')
    } catch (error) {
      flash(error.message)
    }
  }

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-visual">
          <div className="brand"><Landmark /> NOVA<span>BANK</span></div>
          <div>
            <p className="eyebrow">BANKING, MADE SIMPLE</p>
            <h1>Your money.<br />Your future.</h1>
            <p className="visual-copy">A clear and convenient way to manage your everyday finances.</p>
            <div className="visual-points">
              <span><ShieldCheck /> Secure password hashing</span>
              <span><Wallet /> Personal account dashboard</span>
              <span><ArrowLeftRight /> Track your transactions</span>
            </div>
          </div>
          <small>Educational banking simulator · No real money involved</small>
        </div>

        <div className="auth-panel">
          <form className="auth-card" onSubmit={submitAuth}>
            <div className="mobile-brand"><Landmark /> NOVABANK</div>
            <p className="eyebrow">{mode === 'register' ? 'GET STARTED' : 'WELCOME BACK'}</p>
            <h2>{mode === 'register' ? 'Create your account' : 'Sign in to your account'}</h2>
            <p className="muted">{mode === 'register' ? 'Register to create your demo bank account.' : 'Enter your registered email and password.'}</p>

            {mode === 'register' && <>
              <label>Full name</label>
              <input required minLength="2" maxLength="80" value={auth.fullName}
                onChange={e => setAuth({ ...auth, fullName: e.target.value })} placeholder="Your full name" />
              <label>Account type</label>
              <select value={auth.accountType} onChange={e => setAuth({ ...auth, accountType: e.target.value })}>
                <option value="SAVINGS">Savings account</option>
                <option value="CURRENT">Current account</option>
              </select>
              <label>Opening deposit (₹)</label>
              <input type="number" min="0" max="1000000" step="0.01" value={auth.initialDeposit}
                onChange={e => setAuth({ ...auth, initialDeposit: e.target.value })} />
            </>}

            <label>Email address</label>
            <input type="email" required value={auth.email}
              onChange={e => setAuth({ ...auth, email: e.target.value })} placeholder="you@example.com" />
            <label>Password</label>
            <input type="password" required minLength={mode === 'register' ? 8 : 1}
              value={auth.password} onChange={e => setAuth({ ...auth, password: e.target.value })}
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'} />

            <button className="primary wide" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
            </button>
            <p className="switch">
              {mode === 'register' ? 'Already registered?' : 'New to NovaBank?'}
              <button type="button" onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>
                {mode === 'register' ? 'Sign in' : 'Create an account'}
              </button>
            </p>
            <p className="disclaimer">Demo project only. Do not enter real banking passwords or sensitive financial information.</p>
          </form>
        </div>
        {notice && <div className="toast">{notice}</div>}
      </div>
    )
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand"><Landmark /> NOVA<span>BANK</span></div>
        <p className="nav-caption">MAIN MENU</p>
        {navItems.map(item => {
          const Icon = item.icon
          return (
            <button key={item.name} className={page === item.name ? 'nav active' : 'nav'}
              onClick={() => setPage(item.name)}>
              <span><Icon size={18} /></span>{item.name}
            </button>
          )
        })}
        <div className="sidebar-bottom">
          <div className="secure-card">
            <ShieldCheck />
            <b>Your security matters</b>
            <p>Keep your account details private and use a strong password.</p>
          </div>
          <div className="user-row">
            <div className="avatar">{profile?.fullName?.slice(0, 1)?.toUpperCase() || 'U'}</div>
            <div><b>{profile?.fullName || 'Customer'}</b><small>{profile?.email}</small></div>
            <button title="Sign out" onClick={signout}><LogOut size={17} /></button>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div><span className="muted">Workspace / </span><b>{page}</b></div>
          <div className="top-right">
            <span className="live-dot" /> Secure session
            <button className="icon-button" onClick={() => load(token)} title="Refresh"><RefreshCw size={17} /></button>
          </div>
        </header>

        <section className="content">
          <div className="page-title">
            <div>
              <p className="eyebrow">PERSONAL BANKING</p>
              <h1>{page === 'Overview' ? `Welcome, ${profile?.fullName?.split(' ')[0] || 'Customer'}` : page}</h1>
              <p className="muted">{page === 'Overview' ? 'Here is your financial summary.' : 'Manage your banking activity securely.'}</p>
            </div>
            <button className="primary" onClick={() => startAction('TRANSFER')}>
              <ArrowLeftRight size={17} /> Transfer money
            </button>
          </div>

          {page === 'Overview' && <>
            <div className="summary-grid overview-kpis">
              <article className="balance-card">
                <div className="card-label">TOTAL AVAILABLE BALANCE
                  <button onClick={() => setHide(!hide)}>{hide ? <Eye size={16} /> : <EyeOff size={16} />}</button>
                </div>
                <h2>{hide ? '••••••••' : money(total)}</h2>
                <p>{accounts.length} active account{accounts.length === 1 ? '' : 's'}</p>
              </article>
              <article className="summary-card"><TrendingUp /><span>Total income</span><b>{hide ? '••••••' : money(income)}</b><small>From returned transactions</small></article>
              <article className="summary-card"><TrendingDown /><span>Total expenses</span><b>{hide ? '••••••' : money(expenses)}</b><small>From returned transactions</small></article>
              <article className="summary-card"><ReceiptText /><span>Transactions</span><b>{transactions.length}</b><small>Records received</small></article>
            </div>

            <div className="dashboard-columns">
              <div className="panel chart-panel">
                <div className="section-head">
                  <div><h2>Financial overview</h2><p className="muted">Income and expenses · Last 6 months</p></div>
                </div>
                <div className="chart-legend"><span className="legend-income">Income</span><span className="legend-expense">Expenses</span></div>
                <div className="chart-bars">
                  {chartData.map(m => {
                    const max = Math.max(1, ...chartData.flatMap(x => [x.income, x.expenses]))
                    return <div className="chart-month" key={m.key}>
                      <div className="bar-pair">
                        <div className="bar income-bar" title={`Income: ${money(m.income)}`} style={{ height: `${Math.max(3, m.income / max * 100)}%` }} />
                        <div className="bar expense-bar" title={`Expenses: ${money(m.expenses)}`} style={{ height: `${Math.max(3, m.expenses / max * 100)}%` }} />
                      </div>
                      <small>{m.label}</small>
                    </div>
                  })}
                </div>
                <p className="chart-note">Chart values use the transaction records currently returned by the server.</p>
              </div>

              <div className="panel mini-accounts">
                <div className="section-head">
                  <div><h2>My accounts</h2><p className="muted">Your available accounts</p></div>
                  <button className="text-button" onClick={() => setPage('My Accounts')}>View all</button>
                </div>
                {accounts.length ? accounts.slice(0, 3).map(a => (
                  <div className="mini-account" key={a.id}>
                    <span className="account-icon"><Landmark size={18} /></span>
                    <div><b>{a.accountType} account</b><small>{a.accountNumber}</small></div>
                    <strong>{hide ? '••••' : money(a.balance)}</strong>
                  </div>
                )) : <div className="empty">No accounts found.</div>}
              </div>
            </div>

            <div className="section-head">
              <div><h2>Recent transactions</h2><p className="muted">Your latest account activity</p></div>
              <button className="text-button" onClick={() => setPage('Transactions')}>View history →</button>
            </div>
            <Transactions rows={transactions.slice(0, 5)} />
          </>}

          {page === 'My Accounts' && <>
            <div className="section-head">
              <div><h2>Your accounts</h2><p className="muted">View balances and manage your accounts.</p></div>
              <form className="inline-add" onSubmit={addAccount}>
                <select value={newAccount} onChange={e => setNewAccount(e.target.value)}>
                  <option value="SAVINGS">Savings</option><option value="CURRENT">Current</option>
                </select>
                <button className="primary" disabled={busy}><Plus size={16} /> Add account</button>
              </form>
            </div>
            <AccountCards accounts={accounts} hide={hide} startAction={startAction} />
          </>}

          {page === 'Fund Transfer' && <>
            <div className="transfer-layout">
              <form className="panel form-panel" onSubmit={submitAction}>
                <h2>Transfer funds</h2>
                <p className="muted">Move demo funds from your account to another NovaBank account.</p>
                <label>From your account</label>
                <select required value={action.fromAccount}
                  onChange={e => setAction({ ...action, fromAccount: e.target.value })}>
                  <option value="">Select account</option>
                  {accounts.map(a => <option key={a.id} value={a.accountNumber}>{a.accountType} · {a.accountNumber}</option>)}
                </select>
                <label>Recipient account number</label>
                <input required minLength="12" maxLength="12" value={action.toAccount}
                  onChange={e => setAction({ ...action, toAccount: e.target.value })} placeholder="12-digit account number" />
                <label>Amount (₹)</label>
                <input required type="number" min="0.01" step="0.01" value={action.amount}
                  onChange={e => setAction({ ...action, amount: e.target.value })} placeholder="Enter amount" />
                <label>Description</label>
                <input maxLength="120" value={action.description}
                  onChange={e => setAction({ ...action, description: e.target.value })} placeholder="Transfer note (optional)" />
                <button className="primary wide" disabled={busy || !accounts.length}>
                  {busy ? 'Processing…' : 'Confirm transfer'}
                </button>
                <p className="disclaimer">Educational banking simulator only. No real money is transferred.</p>
              </form>
              <div className="panel">
                <h2>Saved beneficiaries</h2>
                <p className="muted">Choose a saved recipient to fill the account number.</p>
                {beneficiaries.length ? beneficiaries.map(b => (
                  <div className="beneficiary-row" key={b.id}>
                    <div className="avatar">{b.name?.slice(0, 1)?.toUpperCase() || 'B'}</div>
                    <div><b>{b.name}</b><small>{b.bankName} · {b.accountNumber}</small></div>
                    <button className="text-button" onClick={() => setAction({ ...action, type: 'TRANSFER', toAccount: b.accountNumber })}>Use</button>
                  </div>
                )) : <div className="empty">No saved beneficiaries yet.</div>}
                <button className="text-button" onClick={() => setPage('Beneficiaries')}>Manage beneficiaries →</button>
              </div>
            </div>
          </>}

          {page === 'Transactions' && <>
            <div className="section-head"><div><h2>All transactions</h2><p className="muted">Latest transaction records from your account.</p></div></div>
            <Transactions rows={transactions} />
          </>}

          {page === 'Beneficiaries' && <>
            <div className="transfer-layout">
              <form className="panel form-panel" onSubmit={addBeneficiary}>
                <h2>Add beneficiary</h2>
                <p className="muted">Save a recipient for easier transfers.</p>
                <label>Beneficiary name</label>
                <input required maxLength="80" value={beneficiaryForm.name}
                  onChange={e => setBeneficiaryForm({ ...beneficiaryForm, name: e.target.value })} placeholder="Recipient name" />
                <label>Account number</label>
                <input required value={beneficiaryForm.accountNumber}
                  onChange={e => setBeneficiaryForm({ ...beneficiaryForm, accountNumber: e.target.value })} placeholder="Account number" />
                <label>Bank name</label>
                <input required maxLength="80" value={beneficiaryForm.bankName}
                  onChange={e => setBeneficiaryForm({ ...beneficiaryForm, bankName: e.target.value })} placeholder="Bank name" />
                <button className="primary wide" disabled={busy}>{busy ? 'Saving…' : 'Save beneficiary'}</button>
              </form>
              <div className="panel">
                <h2>Saved beneficiaries</h2>
                {beneficiaries.length ? beneficiaries.map(b => (
                  <div className="beneficiary-row" key={b.id}>
                    <div className="avatar">{b.name?.slice(0, 1)?.toUpperCase() || 'B'}</div>
                    <div><b>{b.name}</b><small>{b.bankName} · {b.accountNumber}</small></div>
                    <button className="icon-button danger" title="Remove beneficiary" onClick={() => deleteBeneficiary(b.id)}><Trash2 size={17} /></button>
                  </div>
                )) : <div className="empty">No beneficiaries saved yet.</div>}
              </div>
            </div>
          </>}

          {page === 'Settings' && <div className="panel settings-panel">
            <h2>Profile and security</h2>
            <p className="muted">Your signed-in account information.</p>
            <div className="setting-row"><span>Full name</span><b>{profile?.fullName || '—'}</b></div>
            <div className="setting-row"><span>Email address</span><b>{profile?.email || '—'}</b></div>
            <div className="setting-row"><span>Account role</span><b>{profile?.role || 'Customer'}</b></div>
            <div className="setting-row"><span>Session status</span><b className="status">Secure session active</b></div>
            <button className="primary signout-button" onClick={signout}><LogOut size={16} /> Sign out</button>
          </div>}
        </section>
      </main>

      {action.type && action.type !== 'TRANSFER' && (
        <div className="modal-bg" onClick={() => setAction({ ...action, type: '' })}>
          <form className="modal" onClick={e => e.stopPropagation()} onSubmit={submitAction}>
            <button type="button" className="close" onClick={() => setAction({ ...action, type: '' })}>×</button>
            <p className="eyebrow">NOVA BANK</p>
            <h2>{action.type === 'DEPOSIT' ? 'Deposit funds' : 'Withdraw funds'}</h2>
            <label>Select account</label>
            <select value={action.accountId} onChange={e => setAction({ ...action, accountId: e.target.value })}>
              {accounts.map(a => <option key={a.id} value={a.id}>{a.accountType} · {a.accountNumber}</option>)}
            </select>
            <label>Amount (₹)</label>
            <input required type="number" min="0.01" step="0.01" value={action.amount}
              onChange={e => setAction({ ...action, amount: e.target.value })} placeholder="Enter amount" />
            <label>Description (optional)</label>
            <input maxLength="120" value={action.description}
              onChange={e => setAction({ ...action, description: e.target.value })} placeholder="Transaction note" />
            <button className="primary wide" disabled={busy}>{busy ? 'Processing…' : 'Confirm transaction'}</button>
          </form>
        </div>
      )}
      {notice && <div className="toast">{notice}</div>}
    </div>
  )
}

function AccountCards({ accounts, hide, startAction }) {
  if (!accounts.length) return <div className="empty">No accounts found.</div>
  return <div className="accounts-grid">
    {accounts.map(a => (
      <article className="account-card" key={a.id}>
        <div className="account-top">
          <span className="account-icon"><Landmark /></span>
          <span className="status">● {a.status || 'ACTIVE'}</span>
        </div>
        <p>{a.accountType} ACCOUNT</p>
        <h3>{hide ? '••••••' : money(a.balance)}</h3>
        <div className="account-number">Account number · {a.accountNumber}</div>
        <div className="account-actions">
          <button onClick={() => startAction('DEPOSIT', a.id)}><ArrowDownLeft size={16} /> Deposit</button>
          <button onClick={() => startAction('WITHDRAW', a.id)}><ArrowUpRight size={16} /> Withdraw</button>
        </div>
      </article>
    ))}
  </div>
}

function Transactions({ rows }) {
  if (!rows.length) return <div className="empty">No transactions yet. Deposits, withdrawals and transfers will appear here.</div>
  return <div className="table-card"><div className="table-scroll">
    <table>
      <thead><tr><th>TYPE</th><th>DESCRIPTION</th><th>DATE</th><th>REFERENCE</th><th>AMOUNT</th></tr></thead>
      <tbody>{rows.map(t => (
        <tr key={t.id}>
          <td><span className="type-pill">{t.type?.replaceAll('_', ' ') || 'TRANSACTION'}</span></td>
          <td>{t.description || 'Bank transaction'}<small>{t.fromAccount ? `From ${t.fromAccount}` : ''}{t.toAccount ? ` → ${t.toAccount}` : ''}</small></td>
          <td>{t.createdAt ? new Date(t.createdAt).toLocaleString('en-IN') : '—'}</td>
          <td>{t.reference || '—'}</td>
          <td className="amount">{money(t.amount)}</td>
        </tr>
      ))}</tbody>
    </table>
  </div></div>
}
