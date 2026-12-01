import React, { createContext, useState, useContext, useEffect } from 'react';

const BibleContext = createContext();

export const PLAYLIST_COLORS = [
  { id: 'burgundy', label: 'Borgoña', hex: '#cf666d', bg: '#4a1920' },
  { id: 'emerald', label: 'Esmeralda', hex: '#4ade80', bg: '#1a3b26' },
  { id: 'gold', label: 'Dorado', hex: '#fbbf24', bg: '#452c0c' },
  { id: 'sky', label: 'Cielo', hex: '#38bdf8', bg: '#0f2f44' },
  { id: 'violet', label: 'Amatista', hex: '#a78bfa', bg: '#2b1c4d' },
  { id: 'rose', label: 'Coral', hex: '#fb7185', bg: '#4c1424' }
];

export const BibleProvider = ({ children }) => {
  const [activeVersion, setActiveVersion] = useState('RVR1960');

  const [isListViewGlobal, setIsListViewGlobal] = useState(() => {
    const savedPreference = localStorage.getItem('preferListView');
    return savedPreference === 'true';
  });

  const [highlightedVerses, setHighlightedVerses] = useState(() => {
    const savedHighlights = localStorage.getItem('highlightedVerses');
    return savedHighlights ? JSON.parse(savedHighlights) : [];
  });

  const [playlists, setPlaylists] = useState(() => {
    try {
      const savedPlaylists = localStorage.getItem('faithpath_playlists');
      return savedPlaylists ? JSON.parse(savedPlaylists) : [];
    } catch {
      return [];
    }
  });

  const [verseNotes, setVerseNotes] = useState(() => {
    try {
      const savedNotes = localStorage.getItem('faithpath_verse_notes');
      return savedNotes ? JSON.parse(savedNotes) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    localStorage.setItem('preferListView', isListViewGlobal);
  }, [isListViewGlobal]);

  useEffect(() => {
    localStorage.setItem('highlightedVerses', JSON.stringify(highlightedVerses));
  }, [highlightedVerses]);

  useEffect(() => {
    localStorage.setItem('faithpath_playlists', JSON.stringify(playlists));
  }, [playlists]);

  useEffect(() => {
    localStorage.setItem('faithpath_verse_notes', JSON.stringify(verseNotes));
  }, [verseNotes]);

  // Elimina por completo uno o varios versículos resaltados (de guardado por defecto, playlists y notas)
  const unhighlightVerses = (verseIds) => {
    if (!verseIds || verseIds.length === 0) return;

    setHighlightedVerses((prev) => prev.filter((id) => !verseIds.includes(id)));
    setPlaylists((prev) =>
      prev.map((pl) => ({
        ...pl,
        verseIds: pl.verseIds.filter((vId) => !verseIds.includes(vId))
      }))
    );
    setVerseNotes((prev) => {
      const updated = { ...prev };
      let changed = false;
      verseIds.forEach((id) => {
        if (updated[id]) {
          delete updated[id];
          changed = true;
        }
      });
      return changed ? updated : prev;
    });
  };

  // Elimina un favorito específico desde la pantalla Favoritos
  const removeFavorite = (highlightId) => {
    unhighlightVerses([highlightId]);
  };

  // Crea una nueva playlist y quita los versículos del guardado por defecto para no repetir
  const createPlaylist = ({ name, description = '', color = '#cf666d', initialVerseIds = [] }) => {
    const trimmedName = name.trim();
    if (!trimmedName) return null;

    const newId = `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const uniqueInitial = Array.from(new Set(initialVerseIds));

    if (uniqueInitial.length > 0) {
      setHighlightedVerses((prev) => prev.filter((id) => !uniqueInitial.includes(id)));
    }

    const newPlaylist = {
      id: newId,
      name: trimmedName,
      description: description.trim(),
      color,
      createdAt: Date.now(),
      verseIds: uniqueInitial
    };

    setPlaylists((prev) => [newPlaylist, ...prev]);
    return newId;
  };

  const updatePlaylist = (playlistId, updates) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId
          ? {
              ...pl,
              ...updates,
              name: updates.name !== undefined ? updates.name.trim() || pl.name : pl.name,
              description:
                updates.description !== undefined ? updates.description.trim() : pl.description
            }
          : pl
      )
    );
  };

  // Al eliminar una playlist, los versículos que no estén en otra lista vuelven al guardado por defecto
  const deletePlaylist = (playlistId) => {
    const target = playlists.find((pl) => pl.id === playlistId);
    const remaining = playlists.filter((pl) => pl.id !== playlistId);
    setPlaylists(remaining);

    if (target && target.verseIds.length > 0) {
      const orphanedIds = target.verseIds.filter(
        (id) => !remaining.some((pl) => pl.verseIds.includes(id))
      );
      if (orphanedIds.length > 0) {
        setHighlightedVerses((prev) => Array.from(new Set([...prev, ...orphanedIds])));
      }
    }
  };

  // Agrega uno o varios versículos a una playlist y los quita del guardado por defecto
  const addVersesToPlaylist = (playlistId, verseIds) => {
    if (!verseIds || verseIds.length === 0) return;

    setHighlightedVerses((prev) => prev.filter((id) => !verseIds.includes(id)));
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        return {
          ...pl,
          verseIds: Array.from(new Set([...pl.verseIds, ...verseIds]))
        };
      })
    );
  };

  // Quita un versículo de una playlist; si ya no pertenece a ninguna, vuelve al guardado por defecto
  const removeVerseFromPlaylist = (playlistId, verseId) => {
    const updatedPlaylists = playlists.map((pl) =>
      pl.id === playlistId
        ? { ...pl, verseIds: pl.verseIds.filter((id) => id !== verseId) }
        : pl
    );
    setPlaylists(updatedPlaylists);

    const stillInAnyPlaylist = updatedPlaylists.some((pl) => pl.verseIds.includes(verseId));
    if (!stillInAnyPlaylist) {
      setHighlightedVerses((prev) => (prev.includes(verseId) ? prev : [...prev, verseId]));
    }
  };

  // Alterna un lote de versículos dentro de una playlist (botón + / ✓ estilo Spotify)
  const toggleVersesInPlaylist = (playlistId, verseIds) => {
    if (!verseIds || verseIds.length === 0) return;

    const targetPlaylist = playlists.find((pl) => pl.id === playlistId);
    if (!targetPlaylist) return;

    const allAlreadyIncluded = verseIds.every((id) => targetPlaylist.verseIds.includes(id));

    if (allAlreadyIncluded) {
      const updatedPlaylists = playlists.map((pl) =>
        pl.id === playlistId
          ? { ...pl, verseIds: pl.verseIds.filter((id) => !verseIds.includes(id)) }
          : pl
      );
      setPlaylists(updatedPlaylists);

      const orphanedIds = verseIds.filter(
        (id) => !updatedPlaylists.some((pl) => pl.verseIds.includes(id))
      );
      if (orphanedIds.length > 0) {
        setHighlightedVerses((prev) => Array.from(new Set([...prev, ...orphanedIds])));
      }
    } else {
      addVersesToPlaylist(playlistId, verseIds);
    }
  };

  // Reordena versículos dentro de una playlist
  const reorderPlaylistVerses = (playlistId, fromIndex, toIndex) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= pl.verseIds.length ||
          toIndex >= pl.verseIds.length
        ) {
          return pl;
        }
        const updated = [...pl.verseIds];
        const [moved] = updated.splice(fromIndex, 1);
        updated.splice(toIndex, 0, moved);
        return { ...pl, verseIds: updated };
      })
    );
  };

  // Guarda o elimina una nota personal en un versículo resaltado
  const setVerseNote = (verseId, noteText) => {
    const trimmed = noteText.trim();
    setVerseNotes((prev) => {
      const updated = { ...prev };
      if (!trimmed) {
        delete updated[verseId];
      } else {
        updated[verseId] = trimmed;
      }
      return updated;
    });
  };

  return (
    <BibleContext.Provider
      value={{
        activeVersion,
        setActiveVersion,
        isListViewGlobal,
        setIsListViewGlobal,
        highlightedVerses,
        setHighlightedVerses,
        unhighlightVerses,
        removeFavorite,
        playlists,
        createPlaylist,
        updatePlaylist,
        deletePlaylist,
        addVersesToPlaylist,
        removeVerseFromPlaylist,
        toggleVersesInPlaylist,
        reorderPlaylistVerses,
        verseNotes,
        setVerseNote
      }}
    >
      {children}
    </BibleContext.Provider>
  );
};

export const useBible = () => useContext(BibleContext);