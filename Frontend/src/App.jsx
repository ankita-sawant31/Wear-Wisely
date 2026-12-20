import { useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import {
  Archive,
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
const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

function App() {
  const [clothes, setClothes] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [status, setStatus] = useState('All')
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: '', category: 'Tops', description: '', wearsBeforeWash: '3' })
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState('')
  const [imageError, setImageError] = useState('')
  const imageInput = useRef(null)

  useEffect(() => () => {
    if (imagePreview) URL.revokeObjectURL(imagePreview)
  }, [imagePreview])

  useEffect(() => {
    const request = new AbortController()
    axios.get(API_URL, { signal: request.signal })
      .then(({ data }) => {
        setClothes(Array.isArray(data) ? data : [])
      })
      .catch((requestError) => {
        if (!request.signal.aborted) {
          setError(requestError.response?.data?.message || 'Could not load your wardrobe. Check that the backend is running.')
        }
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false)
      })

    return () => request.abort()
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
      const requestBody = new FormData()
      requestBody.append('name', form.name)
      requestBody.append('category', form.category)
      requestBody.append('description', form.description)
      requestBody.append('wearsBeforeWash', form.wearsBeforeWash)
      if (selectedImage) requestBody.append('image', selectedImage)

      const { data } = await axios.post(API_URL, requestBody)
      setClothes((items) => [data, ...items])
      setForm({ name: '', category: 'Tops', description: '', wearsBeforeWash: '3' })
      setSelectedImage(null)
      setImagePreview('')
      setImageError('')
      if (imageInput.current) imageInput.current.value = ''
      setModalOpen(false)
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not add this item.')
    } finally {
      setSubmitting(false)
    }
  }

  const selectImage = (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setImageError('Choose a JPG, PNG, or WEBP image.')
      event.target.value = ''
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setImageError('The image must be 5 MB or smaller.')
      event.target.value = ''
      return
    }

    setImageError('')
    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
  }

  const removeImage = () => {
    setSelectedImage(null)
    setImagePreview('')
    setImageError('')
    if (imageInput.current) imageInput.current.value = ''
  }

  const changeImage = () => {
    if (imageInput.current) {
      imageInput.current.value = ''
      imageInput.current.click()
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

  const markAsWashed = async (item) => {
    try {
      const { data } = await axios.put(`${API_URL}/${item._id}/washed`)
      setClothes((items) => items.map((clothing) => clothing._id === item._id ? data : clothing))
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not mark this item as washed.')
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
        <section className="hero-section">
          <div>
            <p className="eyebrow"><Sparkles size={15} /> Your wardrobe</p>
            <h1>Good morning.</h1>
            <p className="subtitle">Keep track of what you own and what needs washing.</p>
          </div>
          <div className="summary">
            <div><span className="summary-icon clean"><Check size={17} /></span><strong>{cleanCount}</strong><span>Clean</span></div>
            <div><span className="summary-icon dirty"><WashingMachine size={17} /></span><strong>{dirtyCount}</strong><span>To wash</span></div>
          </div>
        </section>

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
                  {item.imageUrl ? (
                    <img
                      className="clothing-photo"
                      src={new URL(item.imageUrl, new URL(API_URL, window.location.origin).origin).href}
                      alt={item.name}
                    />
                  ) : (
                    <div className="clothing-icon"><Shirt size={38} /></div>
                  )}
                  <div className="card-content">
                    <span className="category">{item.category}</span>
                    <h3>{item.name}</h3>
                    {item.description && <p>{item.description}</p>}
                    <div className="card-meta">
                      <span>Worn {item.wearCount || 0} times</span>
                      <span>
                        {Math.max((item.wearsBeforeWash || 3) - (item.wearsSinceWash || 0), 0)} wears remaining before washing
                      </span>
                      {(item.wearsSinceWash || 0) >= (item.wearsBeforeWash || 3) && (
                        <strong className="wash-warning">Time to Wash!</strong>
                      )}
                      {item.lastWorn && <span>Last worn {new Date(item.lastWorn).toLocaleDateString()}</span>}
                    </div>
                    <div className="card-actions">
                      <button type="button" className="wear-button" onClick={() => wearClothing(item)}>Mark as Worn</button>
                      {item.status === 'Clean'
                        ? <button type="button" className="secondary-button" onClick={() => updateStatus(item, 'Dirty')}>Mark dirty</button>
                        : <button type="button" className="secondary-button" onClick={() => updateStatus(item, 'Clean')}>Mark clean</button>}
                      {(item.status === 'Dirty' || (item.wearsSinceWash || 0) > 0) && (
                        <button type="button" className="secondary-button washed-button" onClick={() => markAsWashed(item)}>Mark as Washed</button>
                      )}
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
              <label>Wears before washing
                <input
                  type="number"
                  min="1"
                  max="100"
                  step="1"
                  required
                  value={form.wearsBeforeWash}
                  onChange={(event) => setForm({ ...form, wearsBeforeWash: event.target.value })}
                />
              </label>
              <label>Description<textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Optional notes" /></label>
              <div className="photo-upload">
                <span className="photo-upload-label">Photo <span>(optional)</span></span>
                <input
                  ref={imageInput}
                  className="photo-input"
                  id="clothing-photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={selectImage}
                />
                {imagePreview ? (
                  <div className="photo-preview">
                    <img src={imagePreview} alt="Selected clothing preview" />
                    <div>
                      <button type="button" className="secondary-button" onClick={changeImage}>Change photo</button>
                      <button type="button" className="secondary-button" onClick={removeImage}>Remove</button>
                    </div>
                  </div>
                ) : (
                  <label className="photo-dropzone" htmlFor="clothing-photo">Choose a JPG, PNG, or WEBP image (max 5 MB)</label>
                )}
                {imageError && <p className="photo-error" role="alert">{imageError}</p>}
              </div>
              <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="add-button" disabled={submitting}>{submitting ? 'Adding...' : 'Add item'}</button></div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
