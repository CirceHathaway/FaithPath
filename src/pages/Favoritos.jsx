import React, { useState, useMemo } from 'react';
import { useBible, PLAYLIST_COLORS } from '../context/BibleContext';
import './Favoritos.css';
import { rv1960 } from '../data/rv1960';
import { rvc } from '../data/rvc';
import { nvi } from '../data/nvi';
import { generateVerseImage } from '../utils/verseImageGenerator';
import { useBackHandler } from '../utils/backNavigation';

const bibleDataMap = { RVR1960: rv1960, RVC: rvc, NVI: nvi };
const APP_SHARE_URL = 'https://faith-path.netlify.app';

export default function Favoritos({ navigateToBibleReference }) {
  const {
    highlightedVerses,
    removeFavorite,
    playlists,
    createPlaylist,
    updatePlaylist,
    deletePlaylist,
    toggleVersesInPlaylist,
    removeVerseFromPlaylist,
    reorderPlaylistVerses,
    verseNotes,
    setVerseNote
  } = useBible();

  // Vista activa: null (Hub de playlists) | 'ALL' (Todos los resaltados) | playlistId
  const [activeCollectionId, setActiveCollectionId] = useState(null);

  // Filtros dentro de la colección abierta
  const [searchQuery, setSearchQuery] = useState('');
  const [testamentFilter, setTestamentFilter] = useState('ALL'); // 'ALL' | 'AT' | 'NT'
  const [isReorderMode, setIsReorderMode] = useState(false);

  // Modal de creación / edición de playlist
  const [playlistFormModal, setPlaylistFormModal] = useState(null); // { mode: 'create' | 'edit', playlist? }
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formColor, setFormColor] = useState(PLAYLIST_COLORS[0].hex);

  // Modal de confirmación para eliminar playlist
  const [playlistToDelete, setPlaylistToDelete] = useState(null);

  // Menú de acciones de un versículo (al tocar ⋮)
  const [actionVerse, setActionVerse] = useState(null);
  // Bottom sheet estilo Spotify para gestionar playlists de un versículo
  const [playlistPickerVerse, setPlaylistPickerVerse] = useState(null);
  const [quickNewListOpen, setQuickNewListOpen] = useState(false);
  const [quickNewListName, setQuickNewListName] = useState('');
  const [quickNewListColor, setQuickNewListColor] = useState(PLAYLIST_COLORS[0].hex);

  // Editor de nota personal
  const [noteModalVerse, setNoteModalVerse] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Modal de imagen de versículo
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [verseImageData, setVerseImageData] = useState(null);
  const [imageFeedback, setImageFeedback] = useState('');

  // Modo repaso en tarjetas deslizables
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);

  const getVerseDetails = (highlightString) => {
    const parts = highlightString.split('-');
    if (parts.length < 4) return null;

    const version = parts[0];
    const bookId = parseInt(parts[1], 10);
    const chapterId = parseInt(parts[2], 10);
    const verseNumber = parseInt(parts[3], 10);

    const bibleData = bibleDataMap[version];
    if (!bibleData) return null;

    const book = bibleData.books.find((b) => b.id === bookId);
    if (!book) return null;

    const chapter = book.chapters.find((c) => c.chapterNumber === chapterId);
    if (!chapter) return null;

    const verse = chapter.verses.find((v) => v.number === verseNumber);
    if (!verse) return null;

    return {
      id: highlightString,
      version,
      bookName: book.name,
      bookId: book.id,
      chapterId: chapter.chapterNumber,
      verseNumber: verse.number,
      text: verse.text,
      testament: book.testament
    };
  };

  const allFavoriteItems = useMemo(
    () => highlightedVerses.map(getVerseDetails).filter(Boolean),
    [highlightedVerses]
  );

  // Últimos 4 versículos guardados (más recientes primero)
  const recentItems = useMemo(
    () => [...allFavoriteItems].reverse().slice(0, 4),
    [allFavoriteItems]
  );

  const activePlaylist = useMemo(
    () =>
      activeCollectionId && activeCollectionId !== 'ALL'
        ? playlists.find((pl) => pl.id === activeCollectionId) || null
        : null,
    [activeCollectionId, playlists]
  );

  const collectionItems = useMemo(() => {
    if (!activeCollectionId) return [];
    if (activeCollectionId === 'ALL') return [...allFavoriteItems].reverse();
    if (!activePlaylist) return [];
    return activePlaylist.verseIds.map(getVerseDetails).filter(Boolean);
  }, [activeCollectionId, allFavoriteItems, activePlaylist]);

  const filteredCollectionItems = useMemo(() => {
    return collectionItems.filter((item) => {
      if (testamentFilter === 'AT' && item.testament === 'Nuevo Testamento') return false;
      if (testamentFilter === 'NT' && item.testament !== 'Nuevo Testamento') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const ref = `${item.bookName} ${item.chapterId}:${item.verseNumber}`.toLowerCase();
        const note = (verseNotes[item.id] || '').toLowerCase();
        return (
          ref.includes(q) ||
          item.text.toLowerCase().includes(q) ||
          note.includes(q)
        );
      }
      return true;
    });
  }, [collectionItems, testamentFilter, searchQuery, verseNotes]);

  // Manejo del botón/gesto Atrás
  const navDepth =
    (activeCollectionId ? 1 : 0) +
    (playlistFormModal ? 1 : 0) +
    (playlistToDelete ? 1 : 0) +
    (actionVerse ? 1 : 0) +
    (playlistPickerVerse ? 1 : 0) +
    (noteModalVerse ? 1 : 0) +
    (imageModalOpen ? 1 : 0) +
    (reviewModalOpen ? 1 : 0);

  useBackHandler(() => {
    if (reviewModalOpen) {
      setReviewModalOpen(false);
      return true;
    }
    if (imageModalOpen) {
      if (verseImageData?.previewUrl) URL.revokeObjectURL(verseImageData.previewUrl);
      setImageModalOpen(false);
      setVerseImageData(null);
      return true;
    }
    if (noteModalVerse) {
      setNoteModalVerse(null);
      return true;
    }
    if (playlistPickerVerse) {
      setPlaylistPickerVerse(null);
      setQuickNewListOpen(false);
      return true;
    }
    if (actionVerse) {
      setActionVerse(null);
      return true;
    }
    if (playlistToDelete) {
      setPlaylistToDelete(null);
      return true;
    }
    if (playlistFormModal) {
      setPlaylistFormModal(null);
      return true;
    }
    if (activeCollectionId) {
      setActiveCollectionId(null);
      setSearchQuery('');
      setTestamentFilter('ALL');
      setIsReorderMode(false);
      return true;
    }
    return false;
  }, navDepth);

  // --- FORMULARIO CREAR / EDITAR PLAYLIST ---
  const openCreatePlaylistModal = () => {
    setFormName('');
    setFormDesc('');
    setFormColor(PLAYLIST_COLORS[0].hex);
    setPlaylistFormModal({ mode: 'create' });
  };

  const openEditPlaylistModal = (pl) => {
    setFormName(pl.name);
    setFormDesc(pl.description || '');
    setFormColor(pl.color || PLAYLIST_COLORS[0].hex);
    setPlaylistFormModal({ mode: 'edit', playlist: pl });
  };

  const handleSavePlaylistForm = (e) => {
    e.preventDefault();
    if (!formName.trim()) return;

    if (playlistFormModal.mode === 'create') {
      const createdId = createPlaylist({
        name: formName,
        description: formDesc,
        color: formColor
      });
      setPlaylistFormModal(null);
      if (createdId) {
        setActiveCollectionId(createdId);
      }
    } else if (playlistFormModal.mode === 'edit' && playlistFormModal.playlist) {
      updatePlaylist(playlistFormModal.playlist.id, {
        name: formName,
        description: formDesc,
        color: formColor
      });
      setPlaylistFormModal(null);
    }
  };

  const handleConfirmDeletePlaylist = () => {
    if (!playlistToDelete) return;
    deletePlaylist(playlistToDelete.id);
    setPlaylistToDelete(null);
    setActiveCollectionId(null);
    setIsReorderMode(false);
  };

  // --- COMPARTIR ---
  const handleShareSingle = (fav) => {
    const textToShare = `${fav.bookName} ${fav.chapterId}:${fav.verseNumber} (${fav.version})\n"${fav.text}"\n\n${APP_SHARE_URL}`;
    if (navigator.share) {
      navigator
        .share({
          title: `${fav.bookName} ${fav.chapterId}:${fav.verseNumber}`,
          text: textToShare
        })
        .catch(console.error);
    } else {
      navigator.clipboard.writeText(textToShare);
      alert('Versículo copiado al portapapeles.');
    }
    setActionVerse(null);
  };

  const handleSharePlaylist = () => {
    if (filteredCollectionItems.length === 0) return;

    const title = activeCollectionId === 'ALL' ? 'Mis versículos favoritos' : activePlaylist?.name || 'Playlist';
    const body = filteredCollectionItems
      .map((item) => `• ${item.bookName} ${item.chapterId}:${item.verseNumber} (${item.version})\n"${item.text}"`)
      .join('\n\n');

    const fullText = `${title}\n\n${body}\n\n${APP_SHARE_URL}`;

    if (navigator.share) {
      navigator.share({ title, text: fullText }).catch(console.error);
    } else {
      navigator.clipboard.writeText(fullText);
      alert('Lista copiada al portapapeles.');
    }
  };

  // --- IMAGEN DE VERSÍCULO ---
  const handleGenerateImageForVerse = async (fav) => {
    setActionVerse(null);
    setImageFeedback('');
    setImageModalOpen(true);
    setGeneratingImage(true);

    const reference = `${fav.bookName} ${fav.chapterId}:${fav.verseNumber}`;
    const safeFileName = `FaithPath-${fav.bookName}-${fav.chapterId}-${fav.verseNumber}.png`.replace(
      /[^a-zA-Z0-9_.-]/g,
      '_'
    );

    try {
      const { blob, previewUrl } = await generateVerseImage({
        verseText: fav.text,
        reference,
        version: fav.version,
        isNewTestament: fav.testament === 'Nuevo Testamento'
      });

      setVerseImageData({ blob, previewUrl, reference, fileName: safeFileName });
    } catch (err) {
      console.error('Error al generar imagen:', err);
      setImageFeedback('No se pudo generar la imagen.');
    } finally {
      setGeneratingImage(false);
    }
  };

  const handleDownloadVerseImage = () => {
    if (!verseImageData?.previewUrl) return;
    const link = document.createElement('a');
    link.href = verseImageData.previewUrl;
    link.download = verseImageData.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setImageFeedback('Imagen descargada.');
  };

  const handleShareVerseImage = async () => {
    if (!verseImageData?.blob) return;
    const file = new File([verseImageData.blob], verseImageData.fileName, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: verseImageData.reference });
        return;
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    handleDownloadVerseImage();
  };

  // --- RENDER DE TARJETA DE VERSÍCULO ---
  const renderVerseCard = (fav, index = 0, showReorder = false) => {
    const isNT = fav.testament === 'Nuevo Testamento';
    const note = verseNotes[fav.id];
    const memberPlaylists = playlists.filter((pl) => pl.verseIds.includes(fav.id));

    return (
      <div
        key={fav.id}
        className="fav-card"
        onClick={() => {
          if (!isReorderMode) {
            navigateToBibleReference(fav.version, fav.bookId, fav.chapterId, fav.verseNumber);
          }
        }}
      >
        <div className="fav-card-top">
          <div className="fav-header" style={{ color: isNT ? '#4ade80' : '#cf666d' }}>
            <span>
              {fav.bookName} {fav.chapterId}:{fav.verseNumber}
            </span>
            <span className="fav-version-tag">({fav.version})</span>
          </div>

          {showReorder ? (
            <div className="fav-reorder-controls" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="fav-reorder-btn"
                disabled={index === 0}
                onClick={() => reorderPlaylistVerses(activePlaylist.id, index, index - 1)}
                aria-label="Subir versículo"
              >
                ↑
              </button>
              <button
                type="button"
                className="fav-reorder-btn"
                disabled={index === filteredCollectionItems.length - 1}
                onClick={() => reorderPlaylistVerses(activePlaylist.id, index, index + 1)}
                aria-label="Bajar versículo"
              >
                ↓
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="fav-more-btn"
              aria-label="Opciones del versículo"
              onClick={(e) => {
                e.stopPropagation();
                setActionVerse(fav);
              }}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2.2" fill="none">
                <circle cx="12" cy="5" r="1" />
                <circle cx="12" cy="12" r="1" />
                <circle cx="12" cy="19" r="1" />
              </svg>
            </button>
          )}
        </div>

        <p className="fav-text">"{fav.text}"</p>

        {note && (
          <div className="fav-note-box">
            <span className="fav-note-label">Nota:</span> {note}
          </div>
        )}

        {activeCollectionId === 'ALL' && memberPlaylists.length > 0 && (
          <div className="fav-playlist-badges">
            {memberPlaylists.map((pl) => (
              <span
                key={pl.id}
                className="fav-playlist-pill"
                style={{
                  borderColor: `${pl.color}55`,
                  backgroundColor: `${pl.color}18`,
                  color: pl.color
                }}
              >
                {pl.name}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  };

  // =========================================================
  // VISTA INTERIOR DE UNA PLAYLIST O "TODOS LOS RESALTADOS"
  // =========================================================
  if (activeCollectionId) {
    const isAllView = activeCollectionId === 'ALL';
    const headerColor = isAllView ? '#cf666d' : activePlaylist?.color || '#cf666d';
    const headerTitle = isAllView ? 'Todos los resaltados' : activePlaylist?.name || 'Playlist';
    const headerDesc = isAllView
      ? 'Todos tus versículos marcados en la Biblia'
      : activePlaylist?.description || '';

    return (
      <div className="fav-container">
        <div
          className="playlist-detail-hero"
          style={{
            background: isAllView
              ? 'linear-gradient(180deg, rgba(74,25,32,0.55) 0%, rgba(26,59,38,0.28) 55%, #050505 100%)'
              : `linear-gradient(180deg, ${headerColor}33 0%, #050505 100%)`
          }}
        >
          <div className="playlist-detail-nav">
            <button
              type="button"
              className="playlist-back-btn"
              onClick={() => {
                setActiveCollectionId(null);
                setSearchQuery('');
                setTestamentFilter('ALL');
                setIsReorderMode(false);
              }}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2.2" fill="none">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              <span>Favoritos</span>
            </button>

            {!isAllView && activePlaylist && (
              <div className="playlist-detail-manage">
                <button
                  type="button"
                  className="playlist-icon-action"
                  title="Editar playlist"
                  onClick={() => openEditPlaylistModal(activePlaylist)}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="playlist-icon-action danger"
                  title="Eliminar playlist"
                  onClick={() => setPlaylistToDelete(activePlaylist)}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                </button>
              </div>
            )}
          </div>

          <div className="playlist-detail-title-row">
            <h1 className="playlist-detail-title">{headerTitle}</h1>
            <span className="playlist-detail-count" style={{ color: headerColor }}>
              {collectionItems.length} {collectionItems.length === 1 ? 'versículo' : 'versículos'}
            </span>
          </div>

          {headerDesc && <p className="playlist-detail-desc">{headerDesc}</p>}

          {collectionItems.length > 0 && (
            <div className="playlist-detail-actions">
              <button
                type="button"
                className="playlist-primary-pill"
                style={{ backgroundColor: headerColor }}
                onClick={() => {
                  setReviewIndex(0);
                  setReviewModalOpen(true);
                }}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
                <span>Modo Repaso</span>
              </button>

              <button type="button" className="playlist-secondary-pill" onClick={handleSharePlaylist}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none">
                  <circle cx="18" cy="5" r="3" />
                  <circle cx="6" cy="12" r="3" />
                  <circle cx="18" cy="19" r="3" />
                  <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                  <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                </svg>
                <span>Compartir lista</span>
              </button>

              {!isAllView && collectionItems.length > 1 && (
                <button
                  type="button"
                  className={`playlist-secondary-pill ${isReorderMode ? 'active' : ''}`}
                  onClick={() => {
                    setIsReorderMode(!isReorderMode);
                    setSearchQuery('');
                    setTestamentFilter('ALL');
                  }}
                >
                  <span>{isReorderMode ? 'Listo' : 'Ordenar'}</span>
                </button>
              )}
            </div>
          )}

          {collectionItems.length > 1 && !isReorderMode && (
            <div className="playlist-filter-bar">
              <input
                type="text"
                className="playlist-search-input"
                placeholder="Filtrar versículos..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="playlist-testament-pills">
                <button
                  type="button"
                  className={`filter-pill ${testamentFilter === 'ALL' ? 'active' : ''}`}
                  onClick={() => setTestamentFilter('ALL')}
                >
                  Todos
                </button>
                <button
                  type="button"
                  className={`filter-pill ${testamentFilter === 'AT' ? 'active' : ''}`}
                  onClick={() => setTestamentFilter('AT')}
                >
                  AT
                </button>
                <button
                  type="button"
                  className={`filter-pill ${testamentFilter === 'NT' ? 'active' : ''}`}
                  onClick={() => setTestamentFilter('NT')}
                >
                  NT
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="fav-list">
          {filteredCollectionItems.length === 0 ? (
            <div className="fav-empty-state">
              <svg viewBox="0 0 24 24" width="44" height="44" stroke="#444" strokeWidth="1.4" fill="none">
                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
              </svg>
              <p>
                {collectionItems.length === 0
                  ? 'Esta lista todavía está vacía. Resaltá versículos en la Biblia y tocalos para agregarlos.'
                  : 'No hay versículos que coincidan con el filtro.'}
              </p>
            </div>
          ) : (
            filteredCollectionItems.map((fav, idx) =>
              renderVerseCard(fav, idx, isReorderMode && !isAllView)
            )
          )}
        </div>

        {renderSharedModals()}
      </div>
    );
  }

  // =========================================================
  // VISTA PRINCIPAL DE FAVORITOS (HUB ESTILO SPOTIFY)
  // =========================================================
  function renderSharedModals() {
    return (
      <>
        {/* Modal Crear / Editar Playlist */}
        {playlistFormModal && (
          <div className="fav-modal-backdrop" onClick={() => setPlaylistFormModal(null)}>
            <form
              className="fav-modal-box"
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleSavePlaylistForm}
            >
              <div className="fav-modal-header">
                <h3>{playlistFormModal.mode === 'create' ? 'Nueva playlist' : 'Editar playlist'}</h3>
                <button
                  type="button"
                  className="fav-close-btn"
                  onClick={() => setPlaylistFormModal(null)}
                >
                  ✕
                </button>
              </div>

              <label className="fav-field-label">Nombre</label>
              <input
                type="text"
                className="fav-text-input"
                placeholder="Ej. Promesas, Ansiedad, Estudio..."
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                maxLength={42}
                autoFocus
              />

              <label className="fav-field-label">Descripción (opcional)</label>
              <input
                type="text"
                className="fav-text-input"
                placeholder="¿Para qué es esta colección?"
                value={formDesc}
                onChange={(e) => setFormDesc(e.target.value)}
                maxLength={80}
              />

              <label className="fav-field-label">Color de acento</label>
              <div className="fav-color-picker">
                {PLAYLIST_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`fav-color-dot ${formColor === c.hex ? 'selected' : ''}`}
                    style={{ backgroundColor: c.hex }}
                    title={c.label}
                    onClick={() => setFormColor(c.hex)}
                  />
                ))}
              </div>

              <button type="submit" className="fav-primary-submit" disabled={!formName.trim()}>
                {playlistFormModal.mode === 'create' ? 'Crear playlist' : 'Guardar cambios'}
              </button>
            </form>
          </div>
        )}

        {/* Modal Confirmar Eliminación de Playlist */}
        {playlistToDelete && (
          <div className="fav-modal-backdrop" onClick={() => setPlaylistToDelete(null)}>
            <div className="fav-modal-box" onClick={(e) => e.stopPropagation()}>
              <div className="fav-modal-header">
                <h3>Eliminar playlist</h3>
                <button
                  type="button"
                  className="fav-close-btn"
                  onClick={() => setPlaylistToDelete(null)}
                  aria-label="Cerrar"
                >
                  ✕
                </button>
              </div>

              <p className="fav-confirm-text">
                ¿Estás seguro de que querés eliminar la playlist{' '}
                <strong>"{playlistToDelete.name}"</strong>? Tus versículos seguirán guardados en
                "Todos los resaltados".
              </p>

              <div className="fav-confirm-actions">
                <button
                  type="button"
                  className="fav-secondary-btn"
                  onClick={() => setPlaylistToDelete(null)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="fav-danger-submit"
                  onClick={handleConfirmDeletePlaylist}
                >
                  Eliminar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Menú de opciones de un versículo */}
        {actionVerse && (
          <div className="fav-modal-backdrop" onClick={() => setActionVerse(null)}>
            <div className="fav-action-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="fav-sheet-handle"></div>
              <div className="fav-action-sheet-ref">
                <strong>
                  {actionVerse.bookName} {actionVerse.chapterId}:{actionVerse.verseNumber} ({actionVerse.version})
                </strong>
                <p>"{actionVerse.text}"</p>
              </div>

              <div className="fav-action-list">
                <button
                  type="button"
                  className="fav-action-item"
                  onClick={() => {
                    const target = actionVerse;
                    setActionVerse(null);
                    setQuickNewListOpen(false);
                    setQuickNewListColor(
                      target.testament === 'Nuevo Testamento' ? '#4ade80' : '#cf666d'
                    );
                    setPlaylistPickerVerse(target);
                  }}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="15" y2="18" />
                    <line x1="19" y1="15" x2="19" y2="21" />
                    <line x1="16" y1="18" x2="22" y2="18" />
                  </svg>
                  <span>Guardar en playlists</span>
                </button>

                <button
                  type="button"
                  className="fav-action-item"
                  onClick={() => {
                    const target = actionVerse;
                    setActionVerse(null);
                    setNoteDraft(verseNotes[target.id] || '');
                    setNoteModalVerse(target);
                  }}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                  <span>{verseNotes[actionVerse.id] ? 'Editar nota personal' : 'Agregar nota personal'}</span>
                </button>

                <button
                  type="button"
                  className="fav-action-item"
                  onClick={() => handleGenerateImageForVerse(actionVerse)}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  <span>Crear imagen para compartir</span>
                </button>

                <button
                  type="button"
                  className="fav-action-item"
                  onClick={() => handleShareSingle(actionVerse)}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                    <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                  </svg>
                  <span>Compartir versículo</span>
                </button>

                {activePlaylist && (
                  <button
                    type="button"
                    className="fav-action-item warning"
                    onClick={() => {
                      removeVerseFromPlaylist(activePlaylist.id, actionVerse.id);
                      setActionVerse(null);
                    }}
                  >
                    <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                      <circle cx="12" cy="12" r="10" />
                      <line x1="8" y1="12" x2="16" y2="12" />
                    </svg>
                    <span>Quitar de "{activePlaylist.name}"</span>
                  </button>
                )}

                <button
                  type="button"
                  className="fav-action-item danger"
                  onClick={() => {
                    removeFavorite(actionVerse.id);
                    setActionVerse(null);
                  }}
                >
                  <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  <span>Eliminar de Favoritos</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Selector de playlists estilo Spotify para un versículo */}
        {playlistPickerVerse && (
          <div
            className="fav-modal-backdrop"
            onClick={() => {
              setPlaylistPickerVerse(null);
              setQuickNewListOpen(false);
            }}
          >
            <div className="fav-action-sheet" onClick={(e) => e.stopPropagation()}>
              <div className="fav-sheet-handle"></div>
              <div className="fav-modal-header">
                <div>
                  <h3>Guardar en playlist</h3>
                  <p className="fav-picker-sub">
                    {playlistPickerVerse.bookName} {playlistPickerVerse.chapterId}:{playlistPickerVerse.verseNumber}
                  </p>
                </div>
                <button
                  type="button"
                  className="fav-close-btn"
                  onClick={() => {
                    setPlaylistPickerVerse(null);
                    setQuickNewListOpen(false);
                  }}
                >
                  ✕
                </button>
              </div>

              {!quickNewListOpen ? (
                <button
                  type="button"
                  className="fav-quick-new-btn"
                  onClick={() => setQuickNewListOpen(true)}
                >
                  <span>+</span> Nueva playlist
                </button>
              ) : (
                <form
                  className="fav-quick-new-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!quickNewListName.trim()) return;
                    createPlaylist({
                      name: quickNewListName,
                      color: quickNewListColor,
                      initialVerseIds: [playlistPickerVerse.id]
                    });
                    setQuickNewListName('');
                    setQuickNewListOpen(false);
                  }}
                >
                  <input
                    type="text"
                    className="fav-text-input"
                    placeholder="Nombre de la playlist..."
                    value={quickNewListName}
                    onChange={(e) => setQuickNewListName(e.target.value)}
                    maxLength={42}
                    autoFocus
                  />
                  <div className="fav-color-picker">
                    {PLAYLIST_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`fav-color-dot ${quickNewListColor === c.hex ? 'selected' : ''}`}
                        style={{ backgroundColor: c.hex }}
                        onClick={() => setQuickNewListColor(c.hex)}
                      />
                    ))}
                  </div>
                  <div className="fav-quick-new-actions">
                    <button
                      type="button"
                      className="fav-secondary-btn"
                      onClick={() => setQuickNewListOpen(false)}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="fav-primary-btn"
                      disabled={!quickNewListName.trim()}
                    >
                      Crear y agregar
                    </button>
                  </div>
                </form>
              )}

              <div className="fav-picker-list">
                {playlists.length === 0 ? (
                  <p className="fav-picker-empty">Aún no creaste playlists personalizadas.</p>
                ) : (
                  playlists.map((pl) => {
                    const isIncluded = pl.verseIds.includes(playlistPickerVerse.id);
                    return (
                      <div
                        key={pl.id}
                        className="fav-picker-row"
                        onClick={() => toggleVersesInPlaylist(pl.id, [playlistPickerVerse.id])}
                      >
                        <span
                          className="fav-picker-color"
                          style={{ backgroundColor: pl.color }}
                        />
                        <div className="fav-picker-info">
                          <strong>{pl.name}</strong>
                          <span>
                            {pl.verseIds.length} {pl.verseIds.length === 1 ? 'versículo' : 'versículos'}
                          </span>
                        </div>
                        <button
                          type="button"
                          className={`fav-picker-toggle ${isIncluded ? 'added' : ''}`}
                          style={isIncluded ? { backgroundColor: pl.color, borderColor: pl.color } : undefined}
                        >
                          {isIncluded ? '✓' : '+'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                className="fav-primary-submit"
                onClick={() => {
                  setPlaylistPickerVerse(null);
                  setQuickNewListOpen(false);
                }}
              >
                Listo
              </button>
            </div>
          </div>
        )}

        {/* Modal Nota Personal */}
        {noteModalVerse && (
          <div className="fav-modal-backdrop" onClick={() => setNoteModalVerse(null)}>
            <form
              className="fav-modal-box"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                setVerseNote(noteModalVerse.id, noteDraft);
                setNoteModalVerse(null);
              }}
            >
              <div className="fav-modal-header">
                <h3>Nota personal</h3>
                <button
                  type="button"
                  className="fav-close-btn"
                  onClick={() => setNoteModalVerse(null)}
                >
                  ✕
                </button>
              </div>
              <p className="fav-picker-sub">
                {noteModalVerse.bookName} {noteModalVerse.chapterId}:{noteModalVerse.verseNumber}
              </p>
              <textarea
                className="fav-textarea"
                rows={4}
                placeholder="Escribí una reflexión o recordatorio personal..."
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                autoFocus
              />
              <div className="fav-quick-new-actions">
                {verseNotes[noteModalVerse.id] && (
                  <button
                    type="button"
                    className="fav-secondary-btn danger"
                    onClick={() => {
                      setVerseNote(noteModalVerse.id, '');
                      setNoteModalVerse(null);
                    }}
                  >
                    Borrar nota
                  </button>
                )}
                <button type="submit" className="fav-primary-btn">
                  Guardar nota
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Modal Imagen del Versículo */}
        {imageModalOpen && (
          <div className="fav-modal-backdrop">
            <div className="fav-modal-box">
              <div className="fav-modal-header">
                <h3>Imagen del versículo</h3>
                <button
                  type="button"
                  className="fav-close-btn"
                  onClick={() => {
                    if (verseImageData?.previewUrl) URL.revokeObjectURL(verseImageData.previewUrl);
                    setImageModalOpen(false);
                    setVerseImageData(null);
                  }}
                >
                  ✕
                </button>
              </div>

              <div className="fav-image-preview-wrap">
                {generatingImage ? (
                  <p className="fav-image-loading">Generando imagen...</p>
                ) : verseImageData?.previewUrl ? (
                  <img
                    src={verseImageData.previewUrl}
                    alt={verseImageData.reference}
                    className="fav-image-preview"
                  />
                ) : (
                  <p className="fav-image-loading">No se pudo cargar la vista previa.</p>
                )}
              </div>

              {imageFeedback && <p className="fav-image-feedback">{imageFeedback}</p>}

              <div className="fav-image-actions">
                <button
                  type="button"
                  className="fav-primary-btn"
                  disabled={generatingImage || !verseImageData}
                  onClick={handleShareVerseImage}
                >
                  Compartir
                </button>
                <button
                  type="button"
                  className="fav-secondary-btn"
                  disabled={generatingImage || !verseImageData}
                  onClick={handleDownloadVerseImage}
                >
                  Descargar
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Modo Repaso / Meditación en Tarjetas */}
        {reviewModalOpen && filteredCollectionItems.length > 0 && (
          <div className="fav-review-backdrop">
            <div className="fav-review-top">
              <span className="fav-review-counter">
                {reviewIndex + 1} / {filteredCollectionItems.length}
              </span>
              <button
                type="button"
                className="fav-close-btn"
                onClick={() => setReviewModalOpen(false)}
              >
                ✕
              </button>
            </div>

            {(() => {
              const currentItem = filteredCollectionItems[reviewIndex] || filteredCollectionItems[0];
              const isNT = currentItem.testament === 'Nuevo Testamento';
              const currentNote = verseNotes[currentItem.id];

              return (
                <div className={`fav-review-card ${isNT ? 'nt' : 'at'}`}>
                  <span className="fav-review-version">{currentItem.version}</span>
                  <p className="fav-review-verse">"{currentItem.text}"</p>
                  <strong className="fav-review-ref">
                    {currentItem.bookName} {currentItem.chapterId}:{currentItem.verseNumber}
                  </strong>
                  {currentNote && <p className="fav-review-note">“{currentNote}”</p>}

                  <button
                    type="button"
                    className="fav-review-share"
                    onClick={() => handleShareSingle(currentItem)}
                  >
                    Compartir versículo
                  </button>
                </div>
              );
            })()}

            <div className="fav-review-controls">
              <button
                type="button"
                className="fav-review-nav-btn"
                disabled={reviewIndex <= 0}
                onClick={() => setReviewIndex((i) => Math.max(0, i - 1))}
              >
                ← Anterior
              </button>
              <button
                type="button"
                className="fav-review-nav-btn"
                disabled={reviewIndex >= filteredCollectionItems.length - 1}
                onClick={() =>
                  setReviewIndex((i) => Math.min(filteredCollectionItems.length - 1, i + 1))
                }
              >
                Siguiente →
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="fav-container">
      <div className="fav-hub-header">
        <div>
          <h1 className="fav-title">Tus Favoritos</h1>
          <p className="fav-subtitle">Tus versículos resaltados y playlists</p>
        </div>
      </div>

      <div className="fav-scroll-body">
        {/* Grilla dinámica de Playlists estilo Spotify */}
        <section className="fav-section">
          <div className="playlists-grid">
            {/* Tarjeta fija: Todos los resaltados */}
            <div
              className="playlist-card is-all-card"
              onClick={() => setActiveCollectionId('ALL')}
            >
              <div className="playlist-card-icon all-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div className="playlist-card-body">
                <h3>Todos los resaltados</h3>
                <span>
                  {allFavoriteItems.length}{' '}
                  {allFavoriteItems.length === 1 ? 'versículo' : 'versículos'}
                </span>
              </div>
            </div>

            {/* Playlists creadas por el usuario */}
            {playlists.map((pl) => (
              <div
                key={pl.id}
                className="playlist-card"
                style={{
                  borderColor: `${pl.color}40`,
                  background: `linear-gradient(145deg, ${pl.color}22 0%, #121215 72%)`
                }}
                onClick={() => setActiveCollectionId(pl.id)}
              >
                <div
                  className="playlist-card-icon"
                  style={{ backgroundColor: `${pl.color}28`, color: pl.color }}
                >
                  <svg viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2.2" fill="none">
                    <line x1="8" y1="6" x2="21" y2="6" />
                    <line x1="8" y1="12" x2="21" y2="12" />
                    <line x1="8" y1="18" x2="21" y2="18" />
                    <circle cx="4" cy="6" r="1" fill="currentColor" />
                    <circle cx="4" cy="12" r="1" fill="currentColor" />
                    <circle cx="4" cy="18" r="1" fill="currentColor" />
                  </svg>
                </div>
                <div className="playlist-card-body">
                  <h3>{pl.name}</h3>
                  <span>
                    {pl.verseIds.length} {pl.verseIds.length === 1 ? 'versículo' : 'versículos'}
                  </span>
                </div>
              </div>
            ))}

            {/* Tarjeta rápida para crear una lista nueva */}
            <button
              type="button"
              className="playlist-card is-create-card"
              onClick={openCreatePlaylistModal}
            >
              <div className="playlist-card-icon create-icon">+</div>
              <div className="playlist-card-body">
                <h3>Crear playlist</h3>
                <span>Organizar por tema</span>
              </div>
            </button>
          </div>
        </section>

        {/* Acceso rápido a Guardados recientemente */}
        {allFavoriteItems.length === 0 ? (
          <div className="fav-empty-state">
            <svg viewBox="0 0 24 24" width="48" height="48" stroke="#444" strokeWidth="1.2" fill="none">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
            </svg>
            <p>Aún no has resaltado ningún versículo.</p>
          </div>
        ) : (
          <section className="fav-section">
            <div className="fav-section-header">
              <h2>Guardados recientemente</h2>
              {allFavoriteItems.length > 4 && (
                <button
                  type="button"
                  className="fav-see-all-btn"
                  onClick={() => setActiveCollectionId('ALL')}
                >
                  Ver todos ({allFavoriteItems.length})
                </button>
              )}
            </div>

            <div className="fav-recent-list">
              {recentItems.map((fav) => renderVerseCard(fav))}
            </div>
          </section>
        )}
      </div>

      {renderSharedModals()}
    </div>
  );
}