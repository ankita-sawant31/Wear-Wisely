import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  Archive,
  ArrowRight,
  Check,
  ChevronDown,
  Plus,
  Search,
  Shirt,
  Sparkles,
  Trash2,
  WashingMachine,
  X,
} from 'lucide-react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/clothes'
const CATEGORIES = ['Tops', 'Bottoms', 'Outerwear', 'Shoes', 'Accessories']

function App() {
  const [clothes, setClothes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: '', category: 'Tops', description: '' })

  const loadClothes = async () => {
    try {
      const { data } = await axios.get(API_URL)
      setClothes(Array.isArray(data) ? data : [])
    } catch {
      setError('Could not load your wardrobe. Check that the backend is running.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadClothes()
  }, [])

  const filtered = useMemo(() => clothes.filter((item) => {
    const matchesQuery = item.name.toLowerCase().includes(query.trim().toLowerCase())
    return matchesQuery
      && (category === 'All' || item.category === category)
      && (status === 'All' || item.status === status)
  }), [clothes, query, category, status])

  const cleanCount = clothes.filter((item) => item.status === 'Clean').length
  const dirtyCount = clothes.length - cleanCount

  const addClothing = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    try {
      const { data } = await axios.post(API_URL, form)
      setClothes((items) => [data, ...items])
      setForm({ name: '', category: 'Tops', description: '' })
      setModalOpen(false)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not add this item.')
    } finally {
      setSubmitting(false)
    }
  }

  const updateStatus = async (item, nextStatus) => {
    try {
      const { data } = await axios.put(`${API_URL}/${item._id}/status`, { status: nextStatus })
      setClothes((items) => items.map((clothing) => clothing._id === item._id ? data : clothing))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this item.')
    }
  }

  const wearClothing = async (item) => {
    try {
      const { data } = await axios.put(`${API_URL}/${item._id}/wear`)
      setClothes((items) => items.map((clothing) => clothing._id === item._id ? data : clothing))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not record this wear.')
    }
  }

  const deleteClothing = async (item) => {
    try {
      await axios.delete(`${API_URL}/${item._id}`)
      setClothes((items) => items.filter((clothing) => clothing._id !== item._id))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not delete this item.')
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="brand-mark"><Shirt size={21} /></span>
          <span>Wear Wisely</span>
        </button>
        <button className="add-button" type="button" onClick={() => setModalOpen(true)}>
          <Plus size={18} /> Add item
        </button>
      </header>

      <main>
        {currentSection === 'dashboard' ? (
          <section className="page-hero dashboard-hero">
            <div className="hero-copy">
              <p className="hero-eyebrow"><Sparkles size={15} /> A more thoughtful way to dress</p>
              <h1>Your Wardrobe,<br />Smarter Every Day</h1>
              <p className="hero-description">Make getting dressed feel effortless. Keep your favorite pieces organized and laundry right on track.</p>
              <button type="button" className="hero-button" onClick={() => setCurrentSection('wardrobe')}>
                Explore My Wardrobe <ArrowRight size={17} />
              </button>
            </div>
            <div className="hero-side dashboard-hero-side" aria-label="Laundry overview">
              <div className="hero-orbit"><span /><span /><span /></div>
              <p className="hero-side-label">YOUR CLOSET AT A GLANCE</p>
              <strong className="hero-total">{clothes.length.toString().padStart(2, '0')}</strong>
              <span className="hero-total-caption">pieces in your wardrobe</span>
              <div className="summary">
                <div><span className="summary-icon clean"><Check size={17} /></span><strong>{cleanCount}</strong><span>Clean</span></div>
                <div><span className="summary-icon dirty"><WashingMachine size={17} /></span><strong>{dirtyCount}</strong><span>To wash</span></div>
              </div>
            </div>
          </section>
        ) : (
          <section className="page-hero wardrobe-hero">
            <div className="hero-copy">
              <p className="hero-eyebrow"><Sparkles size={15} /> Thoughtfully yours</p>
              <h1>Your Personal<br />Wardrobe</h1>
              <p className="hero-description">Every piece, all in one place. Find what you love, keep it cared for, and make every outfit count.</p>
              <button type="button" className="hero-button" onClick={() => setModalOpen(true)}>
                <Plus size={17} /> Add Clothes
              </button>
            </div>
            <div className="hero-side wardrobe-hero-side" aria-hidden="true">
              <div className="wardrobe-art-circle circle-back" />
              <div className="wardrobe-art-circle circle-front" />
              <div className="wardrobe-art-card">
                <span className="art-sparkle"><Sparkles size={17} /></span>
                <Shirt className="art-shirt" strokeWidth={1.2} />
                <span className="art-card-caption">THE PIECES<br />THAT FEEL LIKE YOU</span>
              </div>
              <span className="art-leaf leaf-one" />
              <span className="art-leaf leaf-two" />
            </div>
          </section>
        )}

        {error && <div className="alert" role="alert"><span>{error}</span><button type="button" onClick={() => setError('')}><X size={16} /></button></div>}

        <section className="wardrobe">
          <div className="section-heading">
            <div>
              <h2>My clothes</h2>
              <p>{clothes.length} {clothes.length === 1 ? 'item' : 'items'} in your wardrobe</p>
            </div>
          </div>

          <div className="filters">
            <label className="search-box">
              <Search size={18} />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clothes" />
            </label>
            <label className="select-wrap">
              <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Filter by category">
                <option>All</option>
                {CATEGORIES.map((name) => <option key={name}>{name}</option>)}
              </select>
              <ChevronDown size={15} />
            </label>
            <label className="select-wrap">
              <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by status">
                <option>All</option>
                <option>Clean</option>
                <option>Dirty</option>
              </select>
              <ChevronDown size={15} />
            </label>
          </div>

          {loading ? (
            <div className="empty-state"><span className="loader" /> Loading wardrobe...</div>
          ) : filtered.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon"><Archive size={24} /></span>
              <h3>{clothes.length ? 'No matching items' : 'Your wardrobe is empty'}</h3>
              <p>{clothes.length ? 'Try changing your filters.' : 'Add your first item to get started.'}</p>
              {!clothes.length && <button type="button" onClick={() => setModalOpen(true)}>Add your first item</button>}
            </div>
          ) : (
            <div className="clothing-grid">
              {filtered.map((item) => (
                <article className="clothing-card" key={item._id}>
                  <div className="card-top">
                    <span className={`status-badge ${item.status === 'Clean' ? 'clean' : 'dirty'}`}>
                      {item.status === 'Clean' ? <Check size={13} /> : <WashingMachine size={13} />}
                      {item.status}
                    </span>
                    <button className="icon-button" type="button" onClick={() => deleteClothing(item)} aria-label={`Delete ${item.name}`}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                  <div className="clothing-icon"><Shirt size={38} /></div>
                  <div className="card-content">
                    <span className="category">{item.category}</span>
                    <h3>{item.name}</h3>
                    {item.description && <p>{item.description}</p>}
                    <div className="card-meta">
                      <span>Worn {item.wearCount || 0} times</span>
                      {item.lastWorn && <span>Last worn {new Date(item.lastWorn).toLocaleDate()} </span>}
                    </div>
                    <div className="card-actions">
                      <button type="button" className="wear-button" onClick={() => wearClothing(item)}>I wore this</button>
                      {item.status === 'Clean'
                        ? <button type="button" className="secondary-button" onClick={() => updateStatus(item, 'Dirty')}>Mark dirty</button>
                        : <button type="button" className="secondary-button" onClick={() => updateStatus(item, 'Clean')}>Mark clean</button>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {modalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setModalOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="add-item-title">
            <div className="modal-header">
              <div><p className="eyebrow">New clothing item</p><h2 id="add-item-title">Add to wardrobe</h2></div>
              <button className="icon-button" type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button>
            </div>
            <form onSubmit={addClothing}>
              <label>Name<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Blue denim jacket" /></label>
              <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{CATEGORIES.map((name) => <option key={name}>{name}</option>)}</select></label>
              <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Optional notes" /></label>
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="add-button" disabled={submitting}>{submitting ? 'Adding...' : 'Add item'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
